import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabase';
import { subscribeToFriendRequests } from './realtime';
import { debugLog, debugError } from './debug';
import { haptics } from './haptics';

type Profile = {
  id: string;
  username: string;
  avatar_url: string | null;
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

type FriendRequestContextType = {
  pendingRequests: PendingRequest[];
  pendingCount: number;
  toasts: ToastMessage[];
  loading: boolean;
  refreshPendingRequests: () => Promise<void>;
  acceptFriendRequest: (requestId: string, friendId: string) => Promise<void>;
  declineFriendRequest: (requestId: string) => Promise<void>;
  dismissToast: (id: string) => void;
};

const FriendRequestContext = createContext<FriendRequestContextType | undefined>(undefined);

export function FriendRequestProvider({ children }: { children: React.ReactNode }) {
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const previousRequestIdsRef = useRef<Set<string>>(new Set());
  const isInitialLoadRef = useRef(true);

  const addToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto-dismiss after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const fetchPendingRequests = useCallback(async (currentUserId: string) => {
    try {
      const { data, error } = await supabase
        .from('friendships')
        .select(`
          *,
          friend:profiles!friendships_user_id_fkey(id, username, avatar_url)
        `)
        .eq('friend_id', currentUserId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const newRequests = data || [];
      const newRequestIds = new Set(newRequests.map(r => r.id));
      
      // Check for new requests (only after initial load)
      if (!isInitialLoadRef.current) {
        const previousIds = previousRequestIdsRef.current;
        newRequests.forEach(request => {
          if (!previousIds.has(request.id)) {
            // New friend request!
            const username = request.friend?.username || 'Someone';
            addToast(`${username} sent you a friend request! 👋`, 'info');
            haptics.success();
          }
        });
      }
      
      isInitialLoadRef.current = false;
      previousRequestIdsRef.current = newRequestIds;
      setPendingRequests(newRequests);
      
    } catch (error) {
      debugError('Error fetching pending requests:', error);
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const refreshPendingRequests = useCallback(async () => {
    if (userId) {
      await fetchPendingRequests(userId);
    }
  }, [userId, fetchPendingRequests]);

  const acceptFriendRequest = useCallback(async (requestId: string, friendId: string) => {
    if (!userId) return;

    // Optimistic update - remove immediately
    setPendingRequests(prev => prev.filter(r => r.id !== requestId));
    previousRequestIdsRef.current.delete(requestId);
    
    haptics.success();

    try {
      // Update the existing request to accepted
      const { error: updateError } = await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', requestId);

      if (updateError) throw updateError;

      // Create reciprocal friendship
      const { error: insertError } = await supabase
        .from('friendships')
        .insert([
          { user_id: userId, friend_id: friendId, status: 'accepted' },
        ]);

      if (insertError) throw insertError;

      addToast('Friend request accepted! 🎉', 'success');
      
    } catch (error) {
      debugError('Error accepting friend request:', error);
      addToast('Failed to accept request', 'error');
      // Revert on error
      await refreshPendingRequests();
    }
  }, [userId, addToast, refreshPendingRequests]);

  const declineFriendRequest = useCallback(async (requestId: string) => {
    // Optimistic update - remove immediately
    setPendingRequests(prev => prev.filter(r => r.id !== requestId));
    previousRequestIdsRef.current.delete(requestId);
    
    haptics.light();

    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', requestId);

      if (error) throw error;
      
    } catch (error) {
      debugError('Error declining friend request:', error);
      addToast('Failed to decline request', 'error');
      // Revert on error
      await refreshPendingRequests();
    }
  }, [addToast, refreshPendingRequests]);

  // Initialize and set up real-time subscription
  useEffect(() => {
    let channel: ReturnType<typeof subscribeToFriendRequests> | null = null;

    const initialize = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);
      await fetchPendingRequests(user.id);

      // Subscribe to real-time friend request updates
      channel = subscribeToFriendRequests(user.id, () => {
        debugLog('Friend request update received');
        fetchPendingRequests(user.id);
      });
    };

    initialize();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [fetchPendingRequests]);

  return (
    <FriendRequestContext.Provider
      value={{
        pendingRequests,
        pendingCount: pendingRequests.length,
        toasts,
        loading,
        refreshPendingRequests,
        acceptFriendRequest,
        declineFriendRequest,
        dismissToast,
      }}
    >
      {children}
    </FriendRequestContext.Provider>
  );
}

export function useFriendRequests() {
  const context = useContext(FriendRequestContext);
  if (context === undefined) {
    throw new Error('useFriendRequests must be used within a FriendRequestProvider');
  }
  return context;
}