import { View, FlatList, TextInput, TouchableOpacity, StyleSheet, RefreshControl, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase, Profile, Friendship, FeedEvent } from '../lib/supabase';
import { subscribeToFriendRequests, unsubscribeAll } from '../lib/realtime';
import { notifyFriendRequest, notifyFriendAccepted } from '../lib/notificationService';
import Text from '../components/Text';
import Avatar from '../components/Avatar';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { format, startOfMonth, endOfMonth } from 'date-fns';

type Tab = 'friends' | 'activity' | 'leaderboard';

type LeaderboardEntry = {
  id: string;
  username: string;
  avatar_url?: string;
  check_ins: number;
  active_duels: number;
  wins: number;
  total_duels: number;
  win_rate: number;
  current_streak: number;
};

function SocialScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [activeTab, setActiveTab] = useState<Tab>('friends');
  const [userId, setUserId] = useState('');
  
  // Friends tab state
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Friendship[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  
  // Activity tab state
  const [activityFeed, setActivityFeed] = useState<FeedEvent[]>([]);
  
  // Leaderboard tab state
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardType, setLeaderboardType] = useState<'check_ins' | 'win_rate' | 'streak'>('check_ins');
  
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  /* ===============================================
   * DATA FETCHING
   * =============================================== */

  const fetchFriendsData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Fetch accepted friends
      const { data: friendsData } = await supabase
        .from('friendships')
        .select(`
          *,
          friend:profiles!friendships_friend_id_fkey(id, username, avatar_url)
        `)
        .eq('user_id', user.id)
        .eq('status', 'accepted');

      setFriends(friendsData || []);

      // Fetch pending incoming friend requests
      const { data: pendingData } = await supabase
        .from('friendships')
        .select(`
          *,
          friend:profiles!friendships_user_id_fkey(id, username, avatar_url)
        `)
        .eq('friend_id', user.id)
        .eq('status', 'pending');

      setPendingRequests(pendingData || []);
    } catch (error) {
      debugError('Error fetching friends data:', error);
    }
  };

  const fetchActivityFeed = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get friend IDs
      const friendIds = friends.map(f => f.friend_id);
      if (friendIds.length === 0) {
        setActivityFeed([]);
        return;
      }

      // Fetch recent activity from friends (duels and challenges)
      const { data: feedData } = await supabase
        .from('feed_events')
        .select(`
          *,
          actor:profiles!feed_events_actor_id_fkey(id, username, avatar_url),
          duel:duels(id, habit_name, status, creator_id, opponent_id),
          challenge:challenges(id, habit_name, user_id),
          check_in:check_ins(id, photo_url)
        `)
        .in('actor_id', friendIds)
        .in('event_type', ['check_in', 'duel_completed', 'challenge_check_in'])
        .order('created_at', { ascending: false })
        .limit(50);

      setActivityFeed(feedData || []);
    } catch (error) {
      debugError('Error fetching activity feed:', error);
    }
  };

  const fetchLeaderboard = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get all friends including self
      const friendIds = friends.map(f => f.friend_id);
      const allUserIds = [user.id, ...friendIds];

      if (allUserIds.length === 0) {
        setLeaderboard([]);
        return;
      }

      // Get current month date range
      const monthStart = startOfMonth(new Date());
      const monthEnd = endOfMonth(new Date());

      // Fetch stats for this month
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', allUserIds);

      if (!profiles) return;

      // Build leaderboard data
      const leaderboardData = await Promise.all(
        profiles.map(async (profile) => {
          // Count check-ins this month
          const { count: checkInsCount } = await supabase
            .from('check_ins')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', profile.id)
            .gte('created_at', monthStart.toISOString())
            .lte('created_at', monthEnd.toISOString());

          // Count active duels
          const { count: activeDuelsCount } = await supabase
            .from('duels')
            .select('*', { count: 'exact', head: true })
            .or(`creator_id.eq.${profile.id},opponent_id.eq.${profile.id}`)
            .eq('status', 'active');

          // Count total completed duels
          const { data: completedDuels } = await supabase
            .from('duels')
            .select('id, winner_id')
            .or(`creator_id.eq.${profile.id},opponent_id.eq.${profile.id}`)
            .eq('status', 'completed');

          const totalDuels = completedDuels?.length || 0;
          const wins = completedDuels?.filter(d => d.winner_id === profile.id).length || 0;
          const winRate = totalDuels > 0 ? (wins / totalDuels) * 100 : 0;

          // Calculate current streak (simplified - just count consecutive days with check-ins)
          // You can enhance this with your actual streak logic
          const currentStreak = 0; // TODO: Implement proper streak calculation

          return {
            id: profile.id,
            username: profile.username,
            avatar_url: profile.avatar_url,
            check_ins: checkInsCount || 0,
            active_duels: activeDuelsCount || 0,
            wins,
            total_duels: totalDuels,
            win_rate: winRate,
            current_streak: currentStreak,
          };
        })
      );

      // Sort based on selected type
      const sorted = leaderboardData.sort((a, b) => {
        switch (leaderboardType) {
          case 'check_ins':
            return b.check_ins - a.check_ins;
          case 'win_rate':
            return b.win_rate - a.win_rate;
          case 'streak':
            return b.current_streak - a.current_streak;
          default:
            return 0;
        }
      });

      setLeaderboard(sorted);
    } catch (error) {
      debugError('Error fetching leaderboard:', error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    await fetchFriendsData();
    
    if (activeTab === 'activity') {
      await fetchActivityFeed();
    } else if (activeTab === 'leaderboard') {
      await fetchLeaderboard();
    }
    
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Refresh data when screen comes into focus (e.g., after removing friend on profile page)
  useFocusEffect(() => {
    fetchData();
  });

  useEffect(() => {
    if (activeTab === 'activity' && activityFeed.length === 0) {
      fetchActivityFeed();
    } else if (activeTab === 'leaderboard' && leaderboard.length === 0) {
      fetchLeaderboard();
    }
  }, [activeTab, friends]);

  useEffect(() => {
    if (activeTab === 'leaderboard') {
      fetchLeaderboard();
    }
  }, [leaderboardType]);

  // Real-time subscriptions for friend requests
  useEffect(() => {
    if (!userId) return;

    const channels = [];
    const friendRequestChannel = subscribeToFriendRequests(userId, () => {
      haptics.warning();
      fetchData();
    });
    channels.push(friendRequestChannel);

    return () => {
      unsubscribeAll(channels);
    };
  }, [userId]);

  /* ===============================================
   * FRIENDS TAB FUNCTIONS
   * =============================================== */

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

      const friendIds = friends.map(f => f.friend_id);
      const filtered = (data || []).filter(u => !friendIds.includes(u.id));
      setSearchResults(filtered);
    } catch (error) {
      debugError('Error searching:', error);
    } finally {
      setSearching(false);
    }
  };

  const addFriend = async (friendId: string) => {
    try {
      haptics.medium();
      
      // Check if friendship already exists (either direction)
      const { data: existing } = await supabase
        .from('friendships')
        .select('id, status')
        .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`)
        .maybeSingle();

      if (existing) {
        if (existing.status === 'pending') {
          Alert.alert('Already Sent', 'You already have a pending friend request with this user');
        } else if (existing.status === 'accepted') {
          Alert.alert('Already Friends', 'You are already friends with this user');
        }
        return;
      }

      // Create friend request
      await supabase.from('friendships').insert([
        { user_id: userId, friend_id: friendId, status: 'pending' },
      ]);

      await notifyFriendRequest(friendId, userId);

      Alert.alert('Success', 'Friend request sent!');
      setSearchQuery('');
      setSearchResults([]);
      fetchData();
    } catch (error) {
      debugError('Error sending friend request:', error);
      Alert.alert('Error', 'Failed to send friend request');
    }
  };

  const acceptFriendRequest = async (requestId: string, friendId: string) => {
    try {
      haptics.medium();

      // Update the original request to accepted
      await supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', requestId);

      // Create reciprocal friendship so both users see each other as friends
      // Original: friendId -> userId (status: accepted)
      // Reciprocal: userId -> friendId (status: accepted)
      const { error: insertError } = await supabase.from('friendships').insert([
        { user_id: userId, friend_id: friendId, status: 'accepted' },
      ]);

      // Ignore duplicate key error
      if (insertError && !insertError.message.includes('duplicate')) {
        throw insertError;
      }

      // Notify the person who sent the request (friendId = sender, userId = accepter)
      await notifyFriendAccepted(friendId, userId);

      Alert.alert('Success! 🎉', 'You are now friends!');
      fetchData();
    } catch (error) {
      debugError('Error accepting friend request:', error);
      Alert.alert('Error', 'Failed to accept request');
    }
  };

  const declineFriendRequest = async (requestId: string) => {
    try {
      haptics.light();
      await supabase.from('friendships').delete().eq('id', requestId);
      fetchData();
    } catch (error) {
      debugError('Error declining friend request:', error);
      Alert.alert('Error', 'Failed to decline request');
    }
  };

  const removeFriend = async (friendId: string) => {
    Alert.alert(
      'Remove Friend',
      'Are you sure you want to remove this friend?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              haptics.medium();

              // Delete both directions of the friendship
              await supabase
                .from('friendships')
                .delete()
                .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`);

              Alert.alert('Removed', 'Friend removed successfully');
              fetchData();
            } catch (error) {
              debugError('Error removing friend:', error);
              Alert.alert('Error', 'Failed to remove friend');
            }
          },
        },
      ]
    );
  };

  /* ===============================================
   * RENDER FUNCTIONS
   * =============================================== */

  const renderFriend = ({ item }: { item: Friendship }) => (
    <View style={styles.friendCard}>
      <TouchableOpacity 
        style={styles.friendMainInfo}
        onPress={() => router.push(`/user/${item.friend?.username}`)}
      >
        <Avatar
          uri={item.friend?.avatar_url}
          username={item.friend?.username}
          size={48}
          backgroundColor={theme.primary}
        />
        <View style={styles.friendInfo}>
          <Text variant="body" weight="semibold">@{item.friend?.username}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => router.push(`/create-duel?friendId=${item.friend_id}`)}
        style={[styles.challengeButton, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="flash" size={18} color="white" />
        <Text variant="caption" weight="semibold" style={{ color: 'white' }}>
          Duel
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderPendingRequest = ({ item }: { item: Friendship }) => (
    <View style={styles.requestCard}>
      <Avatar
        uri={item.friend?.avatar_url}
        username={item.friend?.username}
        size={48}
        backgroundColor={theme.primary}
      />
      <View style={styles.requestInfo}>
        <Text variant="body" weight="semibold">@{item.friend?.username}</Text>
        <Text variant="caption" color="secondary">Wants to be friends</Text>
      </View>
      <View style={styles.requestActions}>
        <TouchableOpacity
          onPress={() => declineFriendRequest(item.id)}
          style={styles.declineButton}
        >
          <Ionicons name="close" size={20} color="#EF4444" />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => acceptFriendRequest(item.id, item.user_id)}
          style={[styles.acceptButton, { backgroundColor: theme.primary }]}
        >
          <Ionicons name="checkmark" size={20} color="white" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSearchResult = ({ item }: { item: Profile }) => (
    <View style={styles.searchResultCard}>
      <Avatar
        uri={item.avatar_url}
        username={item.username}
        size={40}
        backgroundColor={theme.primary}
      />
      <Text variant="body" weight="medium" style={{ flex: 1 }}>@{item.username}</Text>
      <TouchableOpacity
        onPress={() => addFriend(item.id)}
        style={[styles.addButton, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={18} color="white" />
      </TouchableOpacity>
    </View>
  );

  const renderActivityItem = ({ item }: { item: FeedEvent }) => {
    let icon = 'flash';
    let iconColor = theme.primary;
    let description = '';

    switch (item.event_type) {
      case 'duel_started':
        icon = 'flash';
        iconColor = theme.primary;
        description = `started a duel: ${item.duel?.habit_name}`;
        break;
      case 'check_in':
        icon = 'checkmark-circle';
        iconColor = '#22C55E';
        description = `checked in for ${item.duel?.habit_name}`;
        break;
      case 'duel_completed':
        icon = 'trophy';
        iconColor = '#FFD700';
        description = `completed ${item.duel?.habit_name}`;
        break;
    }

    return (
      <View style={styles.activityCard}>
        <Avatar
          uri={item.actor?.avatar_url}
          username={item.actor?.username}
          size={40}
          backgroundColor={theme.primary}
        />
        <View style={styles.activityContent}>
          <View style={styles.activityHeader}>
            <Text variant="body" weight="semibold">@{item.actor?.username}</Text>
            <Text variant="caption" color="secondary">
              {format(new Date(item.created_at), 'MMM d, h:mm a')}
            </Text>
          </View>
          <View style={styles.activityDescription}>
            <Ionicons name={icon} size={16} color={iconColor} />
            <Text variant="body" color="secondary">{description}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderLeaderboardItem = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isCurrentUser = item.id === userId;
    const medalColors = ['#FFD700', '#C0C0C0', '#CD7F32'];
    const medal = index < 3 ? medalColors[index] : null;

    let primaryStat = item.check_ins;
    let statLabel = 'check-ins';

    if (leaderboardType === 'win_rate') {
      primaryStat = Math.round(item.win_rate);
      statLabel = 'win rate';
    } else if (leaderboardType === 'streak') {
      primaryStat = item.current_streak;
      statLabel = 'day streak';
    }

    return (
      <View style={[
        styles.leaderboardCard,
        isCurrentUser && { borderColor: theme.primary, borderWidth: 2 }
      ]}>
        <View style={styles.leaderboardRank}>
          {medal ? (
            <Ionicons name="medal" size={24} color={medal} />
          ) : (
            <Text variant="body" weight="bold" color="secondary">#{index + 1}</Text>
          )}
        </View>
        <Avatar
          uri={item.avatar_url}
          username={item.username}
          size={44}
          backgroundColor={theme.primary}
        />
        <View style={styles.leaderboardInfo}>
          <Text variant="body" weight="semibold">
            @{item.username}
            {isCurrentUser && <Text variant="caption" color="secondary"> (You)</Text>}
          </Text>
          <Text variant="caption" color="secondary">
            {item.active_duels} active {item.active_duels === 1 ? 'duel' : 'duels'}
          </Text>
        </View>
        <View style={styles.leaderboardStats}>
          <Text variant="title" weight="bold" style={{ color: theme.primary }}>
            {primaryStat}
          </Text>
          <Text variant="caption" color="secondary">{statLabel}</Text>
        </View>
      </View>
    );
  };

  /* ===============================================
   * TAB CONTENT
   * =============================================== */

  const renderFriendsTab = () => (
    <>
      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#666" />
          <TextInput
            value={searchQuery}
            onChangeText={handleSearch}
            placeholder="Search by username..."
            placeholderTextColor="#666"
            style={styles.searchInput}
            autoCapitalize="none"
          />
          {searching && <ActivityIndicator size="small" color={theme.primary} />}
        </View>
      </View>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <View style={styles.searchResults}>
          <FlatList
            data={searchResults}
            renderItem={renderSearchResult}
            keyExtractor={item => item.id}
            scrollEnabled={false}
          />
        </View>
      )}

      {/* Pending Friend Requests */}
      {!loading && pendingRequests.length > 0 && (
        <View style={styles.pendingSection}>
          <Text variant="body" weight="semibold" style={{ paddingHorizontal: 20, marginBottom: 12 }}>
            Friend Requests ({pendingRequests.length})
          </Text>
          <FlatList
            data={pendingRequests}
            renderItem={renderPendingRequest}
            keyExtractor={item => item.id}
            scrollEnabled={false}
            contentContainerStyle={{ paddingHorizontal: 20 }}
          />
        </View>
      )}

      {/* Friends List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={friends}
          renderItem={renderFriend}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="people" size={40} color="#666" />
              </View>
              <Text variant="title" weight="bold" center style={{ marginTop: 16 }}>
                No Friends Yet
              </Text>
              <Text variant="body" color="secondary" center style={{ marginTop: 8 }}>
                Search for friends by username above to start dueling!
              </Text>
            </View>
          }
        />
      )}
    </>
  );

  const renderActivityTab = () => (
    <FlatList
      data={activityFeed}
      renderItem={renderActivityItem}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      // Performance optimizations
      removeClippedSubviews={true}
      maxToRenderPerBatch={10}
      windowSize={10}
      initialNumToRender={10}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
      }
      ListEmptyComponent={
        <View style={styles.emptyState}>
          <View style={styles.emptyIconContainer}>
            <Ionicons name="notifications-outline" size={40} color="#666" />
          </View>
          <Text variant="title" weight="bold" center style={{ marginTop: 16 }}>
            No Activity Yet
          </Text>
          <Text variant="body" color="secondary" center style={{ marginTop: 8 }}>
            Add friends to see their duel activity here!
          </Text>
        </View>
      }
    />
  );

  const renderLeaderboardTab = () => (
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
            size={18} 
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
            size={18} 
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
            size={18} 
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
        <Ionicons name="calendar" size={20} color={theme.primary} />
        <Text variant="body" weight="semibold" style={{ color: theme.primary }}>
          {format(new Date(), 'MMMM yyyy')} Rankings
        </Text>
      </View>

      <FlatList
        data={leaderboard}
        renderItem={renderLeaderboardItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={15}
        windowSize={10}
        initialNumToRender={15}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="podium" size={40} color="#666" />
            </View>
            <Text variant="title" weight="bold" center style={{ marginTop: 16 }}>
              No Leaderboard Data
            </Text>
            <Text variant="body" color="secondary" center style={{ marginTop: 8 }}>
              Add friends and start dueling to see rankings!
            </Text>
          </View>
        }
      />
    </>
  );

  /* ===============================================
   * MAIN RENDER
   * =============================================== */

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.dragIndicator} />
        <View style={styles.headerRow}>
          <Text variant="display" weight="bold">Social</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'friends' && { borderBottomColor: theme.primary }]}
          onPress={() => {
            haptics.light();
            setActiveTab('friends');
          }}
        >
          <Ionicons 
            name="people" 
            size={20} 
            color={activeTab === 'friends' ? theme.primary : '#666'} 
          />
          <Text 
            variant="body" 
            weight={activeTab === 'friends' ? 'semibold' : 'regular'}
            style={{ color: activeTab === 'friends' ? theme.primary : '#666', marginTop: 4 }}
          >
            Friends
          </Text>
          {pendingRequests.length > 0 && activeTab !== 'friends' && (
            <View style={styles.badge}>
              <Text variant="caption" weight="bold" style={{ color: 'white', fontSize: 10 }}>
                {pendingRequests.length}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'activity' && { borderBottomColor: theme.primary }]}
          onPress={() => {
            haptics.light();
            setActiveTab('activity');
          }}
        >
          <Ionicons 
            name="notifications" 
            size={20} 
            color={activeTab === 'activity' ? theme.primary : '#666'} 
          />
          <Text 
            variant="body" 
            weight={activeTab === 'activity' ? 'semibold' : 'regular'}
            style={{ color: activeTab === 'activity' ? theme.primary : '#666', marginTop: 4 }}
          >
            Activity
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'leaderboard' && { borderBottomColor: theme.primary }]}
          onPress={() => {
            haptics.light();
            setActiveTab('leaderboard');
          }}
        >
          <Ionicons 
            name="podium" 
            size={20} 
            color={activeTab === 'leaderboard' ? theme.primary : '#666'} 
          />
          <Text 
            variant="body" 
            weight={activeTab === 'leaderboard' ? 'semibold' : 'regular'}
            style={{ color: activeTab === 'leaderboard' ? theme.primary : '#666', marginTop: 4 }}
          >
            Rankings
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      {activeTab === 'friends' && renderFriendsTab()}
      {activeTab === 'activity' && renderActivityTab()}
      {activeTab === 'leaderboard' && renderLeaderboardTab()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  dragIndicator: {
    width: 36,
    height: 5,
    backgroundColor: '#3A3A3C',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  closeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: '30%',
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
  },
  searchResults: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: 20,
    paddingBottom: 40,
  },
  pendingSection: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  requestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.3)',
  },
  requestInfo: {
    flex: 1,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  declineButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3A3A3C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  friendMainInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  friendInfo: {
    flex: 1,
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  // Activity Tab Styles
  activityCard: {
    flexDirection: 'row',
    backgroundColor: '#2C2C2E',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  activityDescription: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // Leaderboard Tab Styles
  leaderboardTypes: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2C2C2E',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    marginBottom: 8,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  leaderboardRank: {
    width: 40,
    alignItems: 'center',
  },
  leaderboardInfo: {
    flex: 1,
  },
  leaderboardStats: {
    alignItems: 'flex-end',
  },
});

export default function SocialScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <SocialScreen />
    </ScreenErrorBoundary>
  );
}