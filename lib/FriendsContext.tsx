import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { debugLog, debugError } from './debug';
import { haptics } from './haptics';
import { notifyFriendRequest, notifyFriendAccepted } from './notificationService';

// ============================================
// TYPES
// ============================================

type Profile = {
  id: string;
  username: string;
  avatar_url: string | null;
};

type Friend = Profile & {
  active_duels_count?: number;
  wins_count?: number;
  current_streak?: number;
};

type PendingRequest = {
  id: string;
  user_id: string;
  friend_id: string;
  status: string;
  created_at: string;
  friend: Profile;
};

type ToastMessage = {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
};

type FriendsContextType = {
  // Friends
  friends: Friend[];
  friendsLoading: boolean;
  refreshFriends: () => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  
  // Pending requests
  pendingRequests: PendingRequest[];
  pendingCount: number;
  requestsLoading: boolean;
  refreshPendingRequests: () => Promise<void>;
  acceptFriendRequest: (requestId: string, friendId: string) => Promise<void>;
  declineFriendRequest: (requestId: string) => Promise<void>;
  sendFriendRequest: (friendId: string) => Promise<boolean>;
  
  // Outgoing requests (to prevent duplicate sends)
  sentRequestIds: Set<string>;
  
  // Toasts
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  addToast: (message: string, type?: 'info' | 'success' | 'error') => void;
};

// ============================================
// CONTEXT
// ============================================

const FriendsContext = createContext<FriendsContextType | undefined>(undefined);

export function FriendsProvider({ children }: { children: React.ReactNode }) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [sentRequestIds, setSentRequestIds] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  
  const previousRequestIdsRef = useRef<Set<string>>(new Set());
  const isInitialLoadRef = useRef(true);
  const skipNextRefreshRef = useRef(false); // Skip next realtime refresh after optimistic update

  // ============================================
  // TOAST MANAGEMENT
  // ============================================

  const addToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto-dismiss after 3 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ============================================
  // FETCH FUNCTIONS
  // ============================================

  const fetchFriends = useCallback(async (currentUserId: string) => {
    try {
      debugLog('fetchFriends called for user:', currentUserId);
      const { data: friendships, error } = await supabase
        .from('friendships')
        .select(`
          friend_id,
          friend:profiles!friendships_friend_id_fkey(id, username, avatar_url)
        `)
        .eq('user_id', currentUserId)
        .eq('status', 'accepted');

      if (error) {
        debugError('fetchFriends error:', error);
        throw error;
      }

      debugLog('fetchFriends result:', friendships?.length, 'friends');
      const friendsList = friendships?.map((f: any) => f.friend).filter(Boolean) || [];
      setFriends(friendsList);
      
    } catch (error) {
      debugError('Error fetching friends:', error);
    } finally {
      setFriendsLoading(false);
    }
  }, []);

  const fetchPendingRequests = useCallback(async (currentUserId: string) => {
    try {
      debugLog('fetchPendingRequests called for user:', currentUserId);
      // Incoming requests
      const { data, error } = await supabase
        .from('friendships')
        .select(`
          *,
          friend:profiles!friendships_user_id_fkey(id, username, avatar_url)
        `)
        .eq('friend_id', currentUserId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) {
        debugError('fetchPendingRequests error:', error);
        throw error;
      }

      debugLog('fetchPendingRequests result:', data?.length, 'pending requests');
      const newRequests = data || [];
      const newRequestIds = new Set(newRequests.map(r => r.id));
      
      // Check for new requests (only after initial load)
      if (!isInitialLoadRef.current) {
        const previousIds = previousRequestIdsRef.current;
        newRequests.forEach(request => {
          if (!previousIds.has(request.id)) {
            const username = request.friend?.username || 'Someone';
            addToast(`${username} sent you a friend request! 👋`, 'info');
            haptics.success();
          }
        });
      }
      
      isInitialLoadRef.current = false;
      previousRequestIdsRef.current = newRequestIds;
      setPendingRequests(newRequests);

      // Also fetch outgoing requests to track sent status
      const { data: outgoing } = await supabase
        .from('friendships')
        .select('friend_id')
        .eq('user_id', currentUserId)
        .eq('status', 'pending');
      
      setSentRequestIds(new Set(outgoing?.map(r => r.friend_id) || []));
      
    } catch (error) {
      debugError('Error fetching pending requests:', error);
    } finally {
      setRequestsLoading(false);
    }
  }, [addToast]);

  const refreshFriends = useCallback(async () => {
    if (userId) {
      await fetchFriends(userId);
    }
  }, [userId, fetchFriends]);

  const refreshPendingRequests = useCallback(async () => {
    if (userId) {
      await fetchPendingRequests(userId);
    }
  }, [userId, fetchPendingRequests]);

  // ============================================
  // FRIEND ACTIONS (with optimistic updates)
  // ============================================

  const sendFriendRequest = useCallback(async (friendId: string): Promise<boolean> => {
    if (!userId) return false;

    // Skip next realtime refresh
    skipNextRefreshRef.current = true;
    
    // Optimistic update
    setSentRequestIds(prev => new Set([...prev, friendId]));
    haptics.light();

    try {
      const { error } = await supabase
        .from('friendships')
        .insert([{ user_id: userId, friend_id: friendId, status: 'pending' }]);

      if (error) throw error;
      
      // Send push notification
      await notifyFriendRequest(friendId, userId);
      
      addToast('Friend request sent! 🤝', 'success');
      return true;
      
    } catch (error) {
      debugError('Error sending friend request:', error);
      // Revert optimistic update
      setSentRequestIds(prev => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
      skipNextRefreshRef.current = false;
      addToast('Failed to send request', 'error');
      return false;
    }
  }, [userId, addToast]);

  const acceptFriendRequest = useCallback(async (requestId: string, friendId: string) => {
    if (!userId) {
      debugError('acceptFriendRequest: No userId');
      return;
    }

    debugLog('acceptFriendRequest called:', { requestId, friendId, userId });

    // Find the request to get friend info for optimistic update
    const request = pendingRequests.find(r => r.id === requestId);
    if (!request) {
      debugError('acceptFriendRequest: Request not found in pendingRequests');
      return; // Already processed
    }
    
    debugLog('Found request:', request);
    const newFriend = request.friend;

    // Skip next realtime refresh since we're doing optimistic update
    skipNextRefreshRef.current = true;

    // Optimistic updates - remove from pending immediately
    setPendingRequests(prev => prev.filter(r => r.id !== requestId));
    previousRequestIdsRef.current.delete(requestId);
    
    // Add to friends list immediately
    if (newFriend) {
      setFriends(prev => {
        // Don't add if already in list
        if (prev.some(f => f.id === newFriend.id)) return prev;
        return [newFriend, ...prev];
      });
    }
    
    haptics.success();
    addToast('Friend added! 🎉', 'success');

    try {
      // Update request to accepted
      debugLog('Updating friendship status to accepted for id:', requestId);
      const { data: updateData, error: updateError } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', requestId)
        .select();

      debugLog('Update result:', { updateData, updateError });
      if (updateError) throw updateError;

      // Create reciprocal friendship
      debugLog('Creating reciprocal friendship:', { user_id: userId, friend_id: friendId });
      const { data: insertData, error: insertError } = await supabase
        .from('friendships')
        .insert([{ user_id: userId, friend_id: friendId, status: 'accepted' }])
        .select();

      debugLog('Insert result:', { insertData, insertError });
      
      // Ignore duplicate key error (friendship might already exist)
      if (insertError && !insertError.message.includes('duplicate')) {
        throw insertError;
      }

      // Notify the original requester that their request was accepted
      await notifyFriendAccepted(friendId, userId);
      debugLog('Notification sent to:', friendId);
      
      // Check for social achievements for BOTH users (dynamic import to avoid circular deps)
      import('./achievements').then(async ({ checkSocialAchievements }) => {
        // Check for the user who accepted
        const awarded = await checkSocialAchievements(userId);
        if (awarded.length > 0) {
          addToast(`🏆 ${awarded[0]} unlocked!`, 'success');
        }
        // Also check for the user who sent the request
        checkSocialAchievements(friendId).catch(() => {});
      }).catch(() => {});
      
    } catch (error) {
      debugError('Error accepting friend request:', error);
      addToast('Failed to accept request', 'error');
      // Revert on error - refetch both
      await refreshPendingRequests();
      await refreshFriends();
    }
  }, [userId, pendingRequests, addToast, refreshPendingRequests, refreshFriends]);

  const declineFriendRequest = useCallback(async (requestId: string) => {
    // Skip next realtime refresh since we're doing optimistic update
    skipNextRefreshRef.current = true;
    
    // Optimistic update
    setPendingRequests(prev => prev.filter(r => r.id !== requestId));
    previousRequestIdsRef.current.delete(requestId);
    
    haptics.light();

    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', requestId);

      if (error) throw error;
      
      addToast('Request declined', 'info');
      
    } catch (error) {
      debugError('Error declining friend request:', error);
      addToast('Failed to decline request', 'error');
      skipNextRefreshRef.current = false;
      await refreshPendingRequests();
    }
  }, [addToast, refreshPendingRequests]);

  const removeFriend = useCallback(async (friendId: string) => {
    if (!userId) return;

    debugLog('removeFriend called:', { userId, friendId });

    // Optimistic update - remove immediately
    setFriends(prev => prev.filter(f => f.id !== friendId));
    
    haptics.medium();

    try {
      // Delete both directions of friendship
      debugLog('Deleting friendship (user->friend):', { user_id: userId, friend_id: friendId });
      const { data: data1, error: error1 } = await supabase
        .from('friendships')
        .delete()
        .eq('user_id', userId)
        .eq('friend_id', friendId)
        .select();

      debugLog('Delete result 1:', { data1, error1 });

      debugLog('Deleting friendship (friend->user):', { user_id: friendId, friend_id: userId });
      const { data: data2, error: error2 } = await supabase
        .from('friendships')
        .delete()
        .eq('user_id', friendId)
        .eq('friend_id', userId)
        .select();

      debugLog('Delete result 2:', { data2, error2 });

      if (error1) throw error1;
      if (error2) throw error2;

      addToast('Friend removed', 'info');
      
    } catch (error) {
      debugError('Error removing friend:', error);
      addToast('Failed to remove friend', 'error');
      // Revert on error
      await refreshFriends();
    }
  }, [userId, addToast, refreshFriends]);

  // ============================================
  // INITIALIZATION & REAL-TIME
  // ============================================

  useEffect(() => {
    let friendshipChannel: RealtimeChannel | null = null;

    const initialize = async () => {
      debugLog('FriendsContext: initializing...');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        debugLog('FriendsContext: no user found');
        return;
      }

      debugLog('FriendsContext: user found:', user.id);
      setUserId(user.id);
      
      // Fetch initial data in parallel
      debugLog('FriendsContext: fetching initial data...');
      await Promise.all([
        fetchFriends(user.id),
        fetchPendingRequests(user.id),
      ]);
      debugLog('FriendsContext: initial data fetched');

      // Subscribe to ALL friendship changes for this user
      friendshipChannel = supabase
        .channel('friendships-realtime')
        .on(
          'postgres_changes',
          {
            event: '*', // INSERT, UPDATE, DELETE
            schema: 'public',
            table: 'friendships',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            debugLog('Friendship change (user_id):', payload.eventType, payload);
            // Skip if we just did an optimistic update
            if (skipNextRefreshRef.current) {
              skipNextRefreshRef.current = false;
              return;
            }
            // Debounce: wait a bit before refreshing
            setTimeout(() => {
              fetchFriends(user.id);
              fetchPendingRequests(user.id);
            }, 500);
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'friendships',
            filter: `friend_id=eq.${user.id}`,
          },
          (payload) => {
            debugLog('Friendship change (friend_id):', payload.eventType, payload);
            // Skip if we just did an optimistic update
            if (skipNextRefreshRef.current) {
              skipNextRefreshRef.current = false;
              return;
            }
            // Debounce: wait a bit before refreshing
            setTimeout(() => {
              fetchFriends(user.id);
              fetchPendingRequests(user.id);
            }, 500);
          }
        )
        .subscribe((status, err) => {
          debugLog('Friendships realtime subscription status:', status);
          if (err) {
            debugError('Friendships realtime subscription error:', err);
          }
          if (status === 'SUBSCRIBED') {
            debugLog('✓ Friendships realtime connected');
          }
        });
    };

    initialize();

    return () => {
      if (friendshipChannel) {
        supabase.removeChannel(friendshipChannel);
      }
    };
  }, [fetchFriends, fetchPendingRequests]);

  // ============================================
  // RENDER
  // ============================================

  return (
    <FriendsContext.Provider
      value={{
        friends,
        friendsLoading,
        refreshFriends,
        removeFriend,
        
        pendingRequests,
        pendingCount: pendingRequests.length,
        requestsLoading,
        refreshPendingRequests,
        acceptFriendRequest,
        declineFriendRequest,
        sendFriendRequest,
        
        sentRequestIds,
        
        toasts,
        dismissToast,
        addToast,
      }}
    >
      {children}
    </FriendsContext.Provider>
  );
}

// ============================================
// HOOK
// ============================================

export function useFriends() {
  const context = useContext(FriendsContext);
  if (context === undefined) {
    throw new Error('useFriends must be used within a FriendsProvider');
  }
  return context;
}

// Alias for backward compatibility
export const useFriendRequests = useFriends;
export const FriendRequestProvider = FriendsProvider;