import { View, FlatList, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity, TextInput, Modal, Animated } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { Image } from 'expo-image';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { supabase, FeedEvent, Profile } from '../../lib/supabase';
import { calculateUserStreak } from '../../lib/streaks';
import { subscribeToReactions, subscribeToComments, unsubscribeAll } from '../../lib/realtime';
import { notifyReaction } from '../../lib/notificationService';
import { checkReactionAchievements } from '../../lib/achievements';
import TabBar from '../../components/TabBar';
import Text from '../../components/Text';
import FeedItem from '../../components/FeedItem';
import DapLogo from '../../components/DapLogo';
import PhotoViewer from '../../components/PhotoViewer';
import BouncingDots from '../../components/BouncingDots';
import CommentsModal from '../../components/CommentsSheet';
import FriendsSheet from '../../components/FriendsSheet';
import NotificationsSheet from '../../components/NotificationsSheet';
import Avatar from '../../components/Avatar';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useTheme } from '../../lib/ThemeContext';
import { useFriends } from '../../lib/FriendsContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { haptics } from '../../lib/haptics';
import { format, startOfMonth, endOfMonth } from 'date-fns';

type TabType = 'friends' | 'activity' | 'leaderboard';
type LeaderboardType = 'check_ins' | 'win_rate' | 'streak';

interface Friend {
  id: string;
  username: string;
  avatar_url?: string;
  active_duels_count?: number;
  wins_count?: number;
  current_streak?: number;
}

interface LeaderboardEntry {
  id: string;
  username: string;
  avatar_url?: string;
  check_ins: number;
  wins: number;
  total_duels: number;
  win_rate: number;
  streak: number;
}

interface FriendRequest {
  id: string;
  user_id: string;
  friend?: Profile;
}

function FeedScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  // Use shared friends context for all friend-related state
  const { 
    friends,
    pendingRequests, 
    sentRequestIds,
    acceptFriendRequest, 
    declineFriendRequest,
    sendFriendRequest,
    removeFriend,
    refreshFriends,
    refreshPendingRequests,
  } = useFriends();
  
  const [activeTab, setActiveTab] = useState<TabType>('activity');
  const [leaderboardType, setLeaderboardType] = useState<LeaderboardType>('check_ins');
  const [userId, setUserId] = useState<string>('');
  const [feedEvents, setFeedEvents] = useState<FeedEvent[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState('');
  const [commentsModalVisible, setCommentsModalVisible] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Friends modal state
  const [friendsModalVisible, setFriendsModalVisible] = useState(false);
  const [notificationsModalVisible, setNotificationsModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchData();
  }, [activeTab, leaderboardType]);

  // Real-time subscriptions for feed activity
  useEffect(() => {
    if (!userId || activeTab !== 'activity') return;

    const channels = [];

    const reactionChannel = subscribeToReactions(userId, () => {
      haptics.light();
      fetchData();
    });
    channels.push(reactionChannel);

    const commentChannel = subscribeToComments(userId, () => {
      haptics.light();
      fetchData();
    });
    channels.push(commentChannel);

    return () => {
      unsubscribeAll(channels);
    };
  }, [userId, activeTab]);

  useFocusEffect(
    useCallback(() => {
      fetchUnreadCount();
    }, [])
  );

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      setUserId(user.id);

      // Fetch content based on active tab
      if (activeTab === 'activity') {
        await fetchActivity(user.id);
      } else if (activeTab === 'leaderboard') {
        await fetchLeaderboard(user.id);
      }

      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('read', false);

      setUnreadCount(count || 0);
      setLoading(false);
    } catch (error) {
      debugError('Error fetching data:', error);
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('read', false);

      setUnreadCount(count || 0);
    } catch (error) {
      debugError('Error fetching unread count:', error);
    }
  };

  const fetchActivity = async (currentUserId: string) => {
    const { data: friendships } = await supabase
      .from('friendships')
      .select('friend_id')
      .eq('user_id', currentUserId)
      .eq('status', 'accepted');

    const friendIds = friendships?.map(f => f.friend_id) || [];
    const actorIds = [currentUserId, ...friendIds];
    
    if (actorIds.length === 0) {
      setFeedEvents([]);
      return;
    }

    const { data: events, error } = await supabase
      .from('feed_events')
      .select(`
        *,
        actor:profiles!feed_events_actor_id_fkey(id, username, avatar_url),
        duel:duels(
          id,
          habit_name,
          duration_days,
          winner_id,
          creator_id,
          opponent_id,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        ),
        challenge:challenges(
          id,
          habit_name,
          user_id
        ),
        check_in:check_ins!feed_events_check_in_id_fkey(id, photo_url, caption),
        challenge_check_in:challenge_check_ins!feed_events_challenge_check_in_id_fkey(id, photo_url, caption)
      `)
      .in('actor_id', actorIds)
      .in('event_type', ['check_in', 'challenge_check_in', 'duel_completed'])
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    // Filter: check-ins require photos, completion events always show
    const filteredEvents = (events || []).filter(event => {
      // Duel completion events always show
      if (event.event_type === 'duel_completed') {
        return true;
      }
      // Check-in events require photos
      if (event.event_type === 'check_in') {
        return event.check_in?.photo_url;
      }
      if (event.event_type === 'challenge_check_in') {
        return event.challenge_check_in?.photo_url;
      }
      return false;
    });

    const eventsWithCounts = await Promise.all(
      filteredEvents.map(async (event) => {
        const { count: reactionCount } = await supabase
          .from('reactions')
          .select('*', { count: 'exact', head: true })
          .eq('feed_event_id', event.id);

        const { count: commentCount } = await supabase
          .from('comments')
          .select('*', { count: 'exact', head: true })
          .eq('feed_event_id', event.id);

        const { data: userReaction } = await supabase
          .from('reactions')
          .select('reaction_type')
          .eq('feed_event_id', event.id)
          .eq('user_id', currentUserId)
          .single();

        return {
          ...event,
          reaction_count: reactionCount || 0,
          comment_count: commentCount || 0,
          user_reacted: !!userReaction,
        };
      })
    );

    setFeedEvents(eventsWithCounts);
  };

  const fetchLeaderboard = async (currentUserId: string) => {
    const { data: friendships } = await supabase
      .from('friendships')
      .select('friend_id')
      .eq('user_id', currentUserId)
      .eq('status', 'accepted');

    const friendIds = friendships?.map(f => f.friend_id) || [];
    const allUserIds = [currentUserId, ...friendIds];

    if (allUserIds.length === 0) {
      setLeaderboard([]);
      return;
    }

    // Get current month range
    const monthStart = startOfMonth(new Date());
    const monthEnd = endOfMonth(new Date());

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, avatar_url')
      .in('id', allUserIds);

    if (!profiles) return;

    const leaderboardData = await Promise.all(
      profiles.map(async (profile) => {
        // Monthly check-ins
        const { count: checkInsCount } = await supabase
          .from('check_ins')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', profile.id)
          .gte('created_at', monthStart.toISOString())
          .lte('created_at', monthEnd.toISOString());

        // Total wins
        const { count: wins } = await supabase
          .from('duels')
          .select('*', { count: 'exact', head: true })
          .eq('winner_id', profile.id)
          .eq('status', 'completed');

        // Total completed duels
        const { data: completedDuels } = await supabase
          .from('duels')
          .select('id')
          .or(`creator_id.eq.${profile.id},opponent_id.eq.${profile.id}`)
          .eq('status', 'completed');

        const totalDuels = completedDuels?.length || 0;
        const winRate = totalDuels > 0 ? ((wins || 0) / totalDuels) * 100 : 0;

        // Current streak
        const streak = await calculateUserStreak(profile.id);

        return {
          id: profile.id,
          username: profile.username,
          avatar_url: profile.avatar_url,
          check_ins: checkInsCount || 0,
          wins: wins || 0,
          total_duels: totalDuels,
          win_rate: winRate,
          streak,
        };
      })
    );

    // Sort based on leaderboard type
    const sorted = leaderboardData.sort((a, b) => {
      switch (leaderboardType) {
        case 'check_ins':
          return b.check_ins - a.check_ins;
        case 'win_rate':
          return b.win_rate - a.win_rate;
        case 'streak':
          return b.streak - a.streak;
        default:
          return 0;
      }
    });

    setLeaderboard(sorted);
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .ilike('username', `%${query}%`)
        .neq('id', userId)
        .limit(10);

      // Filter out existing friends
      const friendIds = friends.map(f => f.id);
      const pendingIds = pendingRequests.map(r => r.user_id);
      const filtered = (data || []).filter(
        u => !friendIds.includes(u.id) && !pendingIds.includes(u.id)
      );
      
      setSearchResults(filtered);
    } catch (error) {
      debugError('Error searching:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleSendFriendRequest = async (friendId: string) => {
    const success = await sendFriendRequest(friendId);
    if (success) {
      setSearchQuery('');
      setSearchResults([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchData(), refreshFriends(), refreshPendingRequests()]);
    setRefreshing(false);
  };

  const handleReaction = async (eventId: string) => {
    try {
      const event = feedEvents.find(e => e.id === eventId);
      if (!event) return;

      if (event.user_reacted) {
        await supabase
          .from('reactions')
          .delete()
          .eq('feed_event_id', eventId)
          .eq('user_id', userId);

        setFeedEvents(prev => prev.map(e => 
          e.id === eventId 
            ? { 
                ...e, 
                user_reacted: false, 
                reaction_count: Math.max(0, (e.reaction_count || 0) - 1)
              }
            : e
        ));
      } else {
        await supabase
          .from('reactions')
          .insert({
            feed_event_id: eventId,
            user_id: userId,
            reaction_type: 'fire'
          });

        await notifyReaction(eventId, userId);

        setFeedEvents(prev => prev.map(e => 
          e.id === eventId 
            ? { 
                ...e, 
                user_reacted: true,
                reaction_count: (e.reaction_count || 0) + 1
              }
            : e
        ));

        // Check for reaction achievements (async)
        checkReactionAchievements(userId).catch(() => {});
      }
    } catch (error) {
      debugError('Error toggling reaction:', error);
    }
  };

  /* ===============================================
   * RENDER FUNCTIONS
   * =============================================== */

  const renderActivity = () => (
    <FlatList
      data={feedEvents}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.activityList}
      // Performance optimizations
      removeClippedSubviews={true}
      maxToRenderPerBatch={5}
      windowSize={7}
      initialNumToRender={5}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
      }
      renderItem={({ item }) => (
        <FeedItem
          event={item}
          onPressComment={(eventId) => {
            debugLog('onPressComment called in feed.tsx, eventId:', eventId);
            setSelectedEventId(eventId);
            setCommentsModalVisible(true);
            debugLog('State set - selectedEventId:', eventId, 'commentsModalVisible: true');
          }}
          onPressReact={handleReaction}
          onPressPhoto={(photoUrl) => {
            setSelectedPhoto(photoUrl);
            setPhotoViewerVisible(true);
          }}
        />
      )}
      ListEmptyComponent={
        <View style={styles.emptyState}>
          <Ionicons name="flame-outline" size={64} color="#666" />
          <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
            No Activity Yet
          </Text>
          <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
            Start a duel or add friends to see activity!
          </Text>
        </View>
      }
    />
  );

  const renderLeaderboard = () => (
    <>
      {/* Leaderboard Type Selector */}
      <View style={styles.leaderboardTypes}>
        <TouchableOpacity
          style={[
            styles.typeButton,
            leaderboardType === 'check_ins' && { backgroundColor: theme.primary }
          ]}
          onPress={() => {
            haptics.light();
            setLeaderboardType('check_ins');
          }}
        >
          <Ionicons 
            name="checkmark-circle" 
            size={16} 
            color={leaderboardType === 'check_ins' ? 'white' : '#666'} 
          />
          <Text 
            variant="caption" 
            weight="semibold" 
            style={{ color: leaderboardType === 'check_ins' ? 'white' : '#666' }}
          >
            Check-ins
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.typeButton,
            leaderboardType === 'win_rate' && { backgroundColor: theme.primary }
          ]}
          onPress={() => {
            haptics.light();
            setLeaderboardType('win_rate');
          }}
        >
          <Ionicons 
            name="trophy" 
            size={16} 
            color={leaderboardType === 'win_rate' ? 'white' : '#666'} 
          />
          <Text 
            variant="caption" 
            weight="semibold" 
            style={{ color: leaderboardType === 'win_rate' ? 'white' : '#666' }}
          >
            Win Rate
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.typeButton,
            leaderboardType === 'streak' && { backgroundColor: theme.primary }
          ]}
          onPress={() => {
            haptics.light();
            setLeaderboardType('streak');
          }}
        >
          <Ionicons 
            name="flame" 
            size={16} 
            color={leaderboardType === 'streak' ? 'white' : '#666'} 
          />
          <Text 
            variant="caption" 
            weight="semibold" 
            style={{ color: leaderboardType === 'streak' ? 'white' : '#666' }}
          >
            Streak
          </Text>
        </TouchableOpacity>
      </View>

      {/* Month Header */}
      <View style={styles.monthHeader}>
        <Ionicons name="calendar" size={18} color={theme.primary} />
        <Text variant="body" weight="semibold" style={{ color: theme.primary }}>
          {format(new Date(), 'MMMM yyyy')} Rankings
        </Text>
      </View>

      <FlatList
        data={leaderboard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.leaderboardList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
        }
        renderItem={({ item, index }) => {
          const isCurrentUser = item.id === userId;
          const medals = ['🥇', '🥈', '🥉'];
          const medal = index < 3 ? medals[index] : null;
          
          let primaryStat = item.check_ins;
          let statLabel = 'check-ins';

          if (leaderboardType === 'win_rate') {
            primaryStat = Math.round(item.win_rate);
            statLabel = '% win rate';
          } else if (leaderboardType === 'streak') {
            primaryStat = item.streak;
            statLabel = 'day streak';
          }

          return (
            <TouchableOpacity
              style={[styles.leaderboardItem, isCurrentUser && styles.currentUserItem]}
              onPress={() => router.push(`/user/${item.username}`)}
            >
              <View style={styles.rankBadge}>
                {medal ? (
                  <Text style={{ fontSize: 24 }}>{medal}</Text>
                ) : (
                  <Text variant="body" weight="bold" color="secondary">#{index + 1}</Text>
                )}
              </View>
              <View style={styles.leaderboardAvatar}>
                {item.avatar_url ? (
                  <Image 
                    source={{ uri: item.avatar_url }} 
                    style={styles.avatarImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <Ionicons name="person" size={24} color="#666" />
                )}
              </View>
              <View style={styles.leaderboardInfo}>
                <Text variant="body" weight="semibold">
                  @{item.username} {isCurrentUser && '(You)'}
                </Text>
                <Text variant="caption" color="secondary">
                  {item.wins} wins • {item.total_duels} duels
                </Text>
              </View>
              <View style={styles.leaderboardStats}>
                <Text variant="title" weight="bold" style={{ color: theme.primary }}>
                  {primaryStat}
                </Text>
                <Text variant="caption" color="secondary">{statLabel}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={64} color="#666" />
            <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
              No Rankings Yet
            </Text>
            <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
              Complete duels to appear on the leaderboard!
            </Text>
          </View>
        }
      />
    </>
  );

  return (
    <View style={styles.container}>
      {loading && feedEvents.length === 0 && friends.length === 0 && <BouncingDots />}
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerSide}>
          {/* Friends Button */}
          <TouchableOpacity 
            style={styles.iconButton}
            onPress={() => setFriendsModalVisible(true)}
          >
            <Ionicons name="people" size={24} color="white" />
            {pendingRequests.length > 0 && (
              <View style={[styles.badge, { backgroundColor: '#F97316' }]}>
                <Text style={styles.badgeText}>{pendingRequests.length > 9 ? '9+' : pendingRequests.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <DapLogo size="medium" />
        <View style={styles.headerSide}>
          <TouchableOpacity 
            style={styles.iconButton}
            onPress={() => setNotificationsModalVisible(true)}
          >
            <Ionicons name="notifications-outline" size={24} color="white" />
            {unreadCount > 0 && (
              <View style={[styles.badge, { backgroundColor: '#F97316' }]}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Sub Tabs */}
      <View style={styles.subTabs}>
        <TouchableOpacity
          style={[styles.subTab, activeTab === 'activity' && styles.subTabActive]}
          onPress={() => {
            haptics.light();
            setActiveTab('activity');
            setLoading(true);
          }}
        >
          <Ionicons 
            name="flame" 
            size={18} 
            color={activeTab === 'activity' ? '#8B5CF6' : '#666'} 
          />
          <Text 
            variant="caption" 
            weight={activeTab === 'activity' ? 'bold' : 'medium'}
            style={{ color: activeTab === 'activity' ? '#8B5CF6' : '#666', marginLeft: 6 }}
          >
            Activity
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTab, activeTab === 'leaderboard' && styles.subTabActiveOrange]}
          onPress={() => {
            haptics.light();
            setActiveTab('leaderboard');
            setLoading(true);
          }}
        >
          <Ionicons 
            name="podium" 
            size={18} 
            color={activeTab === 'leaderboard' ? '#F97316' : '#666'} 
          />
          <Text 
            variant="caption" 
            weight={activeTab === 'leaderboard' ? 'bold' : 'medium'}
            style={{ color: activeTab === 'leaderboard' ? '#F97316' : '#666', marginLeft: 6 }}
          >
            Rankings
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={{ flex: 1, position: 'relative' }}>
        {activeTab === 'activity' && renderActivity()}
        {activeTab === 'leaderboard' && renderLeaderboard()}
      </View>

      <TabBar />

      {/* Modals */}
      <FriendsSheet
        visible={friendsModalVisible}
        onClose={() => setFriendsModalVisible(false)}
        friends={friends}
        pendingRequests={pendingRequests}
        searchResults={searchResults}
        searchQuery={searchQuery}
        searching={searching}
        onSearch={handleSearch}
        onSendFriendRequest={handleSendFriendRequest}
        onAcceptRequest={acceptFriendRequest}
        onDeclineRequest={declineFriendRequest}
        onRemoveFriend={removeFriend}
        sentRequestIds={sentRequestIds}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />

      <NotificationsSheet
        visible={notificationsModalVisible}
        onClose={() => setNotificationsModalVisible(false)}
        onUpdate={fetchUnreadCount}
      />

      <PhotoViewer
        visible={photoViewerVisible}
        photoUrl={selectedPhoto}
        onClose={() => setPhotoViewerVisible(false)}
      />

      <CommentsModal
        visible={commentsModalVisible}
        eventId={selectedEventId}
        onClose={() => {
          setCommentsModalVisible(false);
          if (activeTab === 'activity') {
            fetchData();
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  headerSide: {
    width: 48,
    alignItems: 'center',
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  subTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    position: 'relative',
  },
  subTabActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },
  subTabActiveOrange: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
  },
  tabBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingSection: {
    paddingVertical: 16,
    backgroundColor: '#0F0F0F',
  },
  requestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    marginHorizontal: 20,
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  requestInfo: {
    flex: 1,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  declineButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendsList: {
    padding: 20,
    paddingBottom: 160,
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  friendAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  friendInfo: {
    flex: 1,
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  activityList: {
    paddingBottom: 160,
    paddingHorizontal: 16,  // Add horizontal padding
    paddingTop: 16,         // Add space below tabs
  },
  leaderboardTypes: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E1E',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 6,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    marginBottom: 8,
  },
  leaderboardList: {
    padding: 20,
    paddingTop: 16,    // Add space below tabs
    paddingBottom: 160,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  currentUserItem: {
    borderWidth: 2,
    borderColor: '#F97316',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  rankBadge: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderboardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  leaderboardInfo: {
    flex: 1,
  },
  leaderboardStats: {
    alignItems: 'flex-end',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#0F0F0F',
  },
  badgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  // Search Modal Styles
  searchModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  searchModalContainer: {
    backgroundColor: '#0F0F0F',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    paddingTop: 20,
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
  },
  searchResultsList: {
    padding: 20,
  },
  searchResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchEmpty: {
    alignItems: 'center',
    paddingTop: 60,
  },
});

export default function FeedScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <FeedScreen />
    </ScreenErrorBoundary>
  );
}