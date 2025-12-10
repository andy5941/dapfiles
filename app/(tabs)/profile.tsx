import { View, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator, Animated, Share } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { useState, useCallback, useRef, useEffect } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase, Profile } from '../../lib/supabase';
import Text from '../../components/Text';
import TabBar from '../../components/TabBar';
import Avatar from '../../components/Avatar';
import DapLogo from '../../components/DapLogo';
import BouncingDots from '../../components/BouncingDots';
import FriendsSheet from '../../components/FriendsSheet';
import DuelHistoryCard from '../../components/DuelHistoryCard';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useTheme } from '../../lib/ThemeContext';
import { useFriends } from '../../lib/FriendsContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';

// Theme colors
const COLORS = {
  orange: '#F97316',
  orangeLight: '#FB923C',
  orangeDark: '#EA580C',
  purple: '#8B5CF6',
  purpleLight: '#A78BFA',
  purpleDark: '#7C3AED',
};

type Achievement = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  threshold: number;
  sort_order: number;
};

// Category max counts for percentage calculation
const CATEGORY_MAX: Record<string, number> = {
  wins: 9,
  streaks: 8,
  checkins: 10,
  duels: 9,
  social: 6,
  reactions: 6,
  comments: 5,
  perfect: 5,
  duration: 5,
  opponents: 5,
};

// Tier colors based on percentage through category
const getTierColors = (sortOrder: number, category: string): { bg: string[]; icon: string } => {
  const maxInCategory = CATEGORY_MAX[category] || 5;
  const percentage = sortOrder / maxInCategory;
  
  if (percentage <= 0.2) {
    return { bg: ['#CD7F32', '#8B4513'], icon: '#FFF8DC' };
  } else if (percentage <= 0.4) {
    return { bg: ['#C0C0C0', '#808080'], icon: '#FFFFFF' };
  } else if (percentage <= 0.6) {
    return { bg: ['#FFD700', '#B8860B'], icon: '#FFFFFF' };
  } else if (percentage <= 0.75) {
    return { bg: ['#E5E4E2', '#A9A9A9'], icon: '#1C1C1E' };
  } else if (percentage <= 0.9) {
    return { bg: ['#B9F2FF', '#4169E1'], icon: '#FFFFFF' };
  } else {
    return { bg: ['#FF4500', '#FF0000', '#8B0000'], icon: '#FFFFFF' };
  }
};

function ProfileScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { 
    friends, 
    pendingRequests, 
    refreshFriends, 
    refreshPendingRequests,
    sendFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    sentRequestIds,
  } = useFriends();
  
  const [profile, setProfile] = useState<Profile | null>(null);
  const [duelStats, setDuelStats] = useState({ wins: 0, losses: 0 });
  const [soloStats, setSoloStats] = useState({ active: 0, longestStreak: 0, totalCheckins: 0 });
  const [duelHistory, setDuelHistory] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [earnedAchievements, setEarnedAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [friendsModalVisible, setFriendsModalVisible] = useState(false);
  
  // Friend search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ id: string; username: string; avatar_url?: string }>>([]);
  const [searching, setSearching] = useState(false);

  // Friend search handler
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }
    
    setSearching(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Exact match search only
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .eq('username', query.toLowerCase())
        .neq('id', user.id)
        .limit(10);
      
      if (error) throw error;
      
      // Filter out existing friends and pending requests
      const friendIds = new Set(friends.map(f => f.id));
      const pendingIds = pendingRequests.map((r: any) => r.user_id);
      const filtered = (data || []).filter(
        u => !friendIds.has(u.id) && !pendingIds.includes(u.id)
      );
      
      setSearchResults(filtered);
    } catch (error) {
      debugError('Error searching:', error);
    } finally {
      setSearching(false);
    }
  };

  // Friend request handler
  const handleSendFriendRequest = async (friendId: string) => {
    const success = await sendFriendRequest(friendId);
    if (success) {
      // Remove from search results
      setSearchResults(prev => prev.filter(u => u.id !== friendId));
    }
  };

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
        setDuelStats({
          wins: profileData.total_wins || 0,
          losses: profileData.total_losses || 0,
        });
      }

      // Fetch solo challenge stats
      const { data: soloData } = await supabase
        .from('challenges')
        .select('id, is_active, current_streak, best_streak')
        .eq('user_id', user.id);

      if (soloData) {
        const active = soloData.filter(c => c.is_active === true).length;
        const longestStreak = Math.max(0, ...soloData.map(c => c.best_streak || c.current_streak || 0));
        
        // Get total solo check-ins
        const { count: totalCheckins } = await supabase
          .from('challenge_check_ins')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id);

        setSoloStats({ 
          active, 
          longestStreak,
          totalCheckins: totalCheckins || 0 
        });
      }

      // Fetch all achievements
      const { data: allAchievements } = await supabase
        .from('achievements')
        .select('*')
        .order('category')
        .order('sort_order');

      setAchievements(allAchievements || []);

      // Fetch user's earned achievements with full details
      const { data: userAchievements } = await supabase
        .from('user_achievements')
        .select('achievement_id, achievements(*)')
        .eq('user_id', user.id);

      const earned = (userAchievements || [])
        .map(ua => ua.achievements as unknown as Achievement)
        .filter(Boolean)
        .sort((a, b) => b.sort_order - a.sort_order);
      
      setEarnedAchievements(earned);

      // Fetch recent completed duels for history
      const { data: completedDuels } = await supabase
        .from('duels')
        .select(`
          id,
          habit_name,
          creator_id,
          opponent_id,
          winner_id,
          duration_days,
          end_date,
          wager,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('status', 'completed')
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .order('end_date', { ascending: false })
        .limit(5);

      if (completedDuels) {
        // Get check-in counts for each duel
        const duelsWithCounts = await Promise.all(
          completedDuels.map(async (duel) => {
            const { count: myCount } = await supabase
              .from('check_ins')
              .select('*', { count: 'exact', head: true })
              .eq('duel_id', duel.id)
              .eq('user_id', user.id);

            const opponentId = duel.creator_id === user.id ? duel.opponent_id : duel.creator_id;
            const { count: opponentCount } = await supabase
              .from('check_ins')
              .select('*', { count: 'exact', head: true })
              .eq('duel_id', duel.id)
              .eq('user_id', opponentId);

            return {
              ...duel,
              myCheckIns: myCount || 0,
              opponentCheckIns: opponentCount || 0,
            };
          })
        );
        setDuelHistory(duelsWithCounts);
      }
    } catch (error) {
      debugError('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
  };

  // Duel win rate
  const duelWinRate = duelStats.wins + duelStats.losses > 0 
    ? Math.round((duelStats.wins / (duelStats.wins + duelStats.losses)) * 100) 
    : 0;

  // Tiered rate colors
  const getRateColor = (rate: number, type: 'duel' | 'solo') => {
    const baseColor = type === 'duel' ? COLORS.orange : COLORS.purple;
    if (rate >= 95) return '#FFD700'; // Gold - legendary
    if (rate >= 75) return '#22C55E'; // Green - excellent
    if (rate >= 60) return baseColor; // Theme color - great
    if (rate >= 50) return '#EAB308'; // Yellow - good
    if (rate >= 35) return '#F97316'; // Orange - needs work
    return '#EF4444'; // Red - struggling
  };

  const getAchievementIcon = (icon: string) => {
    const iconMap: Record<string, string> = {
      'trophy': 'trophy',
      'flame': 'flame',
      'camera': 'camera',
      'shield': 'shield',
      'people': 'people',
      'heart': 'heart',
      'chatbubble': 'chatbubble',
      'star': 'star',
      'calendar': 'calendar',
      'person-add': 'person-add',
    };
    return iconMap[icon] || 'ribbon';
  };

  const earnedCount = earnedAchievements.length;
  const totalCount = achievements.length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerSide}>
          <TouchableOpacity 
            style={styles.iconButton}
            onPress={() => { haptics.light(); setFriendsModalVisible(true); }}
          >
            <Ionicons name="people" size={24} color="white" />
            {pendingRequests.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendingRequests.length > 9 ? '9+' : pendingRequests.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        
        <DapLogo size="medium" />
        
        <View style={styles.headerSide}>
          <TouchableOpacity onPress={() => { haptics.light(); router.push('/settings'); }} style={styles.iconButton}>
            <Ionicons name="settings-outline" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      {loading && !profile ? (
        <BouncingDots />
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh} 
              tintColor={COLORS.purple} 
              colors={[COLORS.orange, COLORS.purple]} 
            />
          }
        >
          {/* Profile Card - Orange to Purple gradient */}
          <View style={styles.profileCard}>
            <LinearGradient
              colors={['rgba(255, 133, 0, 0.15)', 'rgba(139, 92, 246, 0.15)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.profileCardGradient}
            >
              {/* Subtle border gradient effect */}
              <View style={styles.avatarContainer}>
                <LinearGradient
                  colors={[COLORS.orange, COLORS.purple]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatarBorder}
                >
                  <View style={styles.avatarInner}>
                    <Avatar
                      uri={profile?.avatar_url}
                      username={profile?.username}
                      size={96}
                      backgroundColor={theme.primary}
                    />
                  </View>
                </LinearGradient>
              </View>
              <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
                @{profile?.username}
              </Text>
              <Text variant="body" color="secondary" style={{ marginTop: 4 }}>
                {profile?.email}
              </Text>
              
              {/* Share Profile Button */}
              <TouchableOpacity 
                style={styles.shareButton}
                onPress={async () => {
                  haptics.light();
                  try {
                    await Share.share({
                      message: `Add me on Dap! 🔥\n\ndap://user/${profile?.username}`,
                    });
                  } catch (error) {
                    debugError('Share error:', error);
                  }
                }}
              >
                <Ionicons name="share-outline" size={18} color="#fff" />
                <Text variant="caption" weight="semibold" style={{ color: '#fff', marginLeft: 6 }}>
                  Share Profile
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>

          {/* Duels Section */}
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={18} color={COLORS.orange} />
            <Text variant="body" weight="semibold" style={{ marginLeft: 6, color: COLORS.orange }}>
              Duels
            </Text>
          </View>
          
          <View style={styles.statsRow}>
            <View style={[styles.mainStat, styles.winStat]}>
              <Text style={styles.mainStatNumber}>{duelStats.wins}</Text>
              <Text style={styles.mainStatLabel}>Wins</Text>
            </View>
            <View style={[styles.mainStat, styles.lossStat]}>
              <Text style={styles.mainStatNumber}>{duelStats.losses}</Text>
              <Text style={styles.mainStatLabel}>Losses</Text>
            </View>
          </View>

          {/* Duel Win Rate Bar */}
          <View style={styles.rateBar}>
            <Text style={styles.rateLabel}>Win Rate</Text>
            <View style={styles.rateRight}>
              <View style={styles.rateProgress}>
                <LinearGradient
                  colors={[COLORS.orange, COLORS.orangeLight]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.rateFill, { width: `${duelWinRate}%` }]}
                />
              </View>
              <Text style={[styles.rateValue, { color: getRateColor(duelWinRate, 'duel') }]}>
                {duelWinRate >= 95 && '👑 '}{duelWinRate}%
              </Text>
            </View>
          </View>

          {/* Solo Challenges Section */}
          <View style={[styles.sectionHeader, { marginTop: 24 }]}>
            <Ionicons name="person" size={18} color={COLORS.purple} />
            <Text variant="body" weight="semibold" style={{ marginLeft: 6, color: COLORS.purple }}>
              Solo Challenges
            </Text>
          </View>

          <View style={styles.soloStatsRow}>
            <View style={[styles.soloStat, styles.activeStat]}>
              <Text style={styles.soloStatNumber}>{soloStats.active}</Text>
              <Text style={styles.soloStatLabel}>Active</Text>
            </View>
            <View style={[styles.soloStat, styles.streakStat]}>
              <Text style={styles.soloStatNumber}>{soloStats.longestStreak}</Text>
              <Text style={styles.soloStatLabel}>Best Streak</Text>
            </View>
            <View style={[styles.soloStat, styles.checkinsStat]}>
              <Text style={styles.soloStatNumber}>{soloStats.totalCheckins}</Text>
              <Text style={styles.soloStatLabel}>Check-ins</Text>
            </View>
          </View>

          {/* Achievements Section */}
          <TouchableOpacity 
            style={[styles.achievementHeader, { marginTop: 28 }]}
            onPress={() => { haptics.light(); router.push('/achievements'); }}
            activeOpacity={0.7}
          >
            <View>
              <Text variant="heading" weight="semibold">Achievements</Text>
              <Text variant="caption" color="secondary" style={{ marginTop: 2 }}>
                {earnedCount} of {totalCount} unlocked
              </Text>
            </View>
            <View style={styles.viewAllRow}>
              <Text variant="caption" style={{ color: COLORS.orange }}>View All</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.orange} />
            </View>
          </TouchableOpacity>
          
          {earnedAchievements.length === 0 ? (
            <View style={styles.emptyAchievements}>
              <LinearGradient
                colors={[COLORS.orange, COLORS.purple]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emptyIconGradient}
              >
                <Ionicons name="ribbon-outline" size={32} color="white" />
              </LinearGradient>
              <Text variant="body" color="secondary" style={{ marginTop: 16, textAlign: 'center' }}>
                Complete duels and solo challenges{'\n'}to earn achievements!
              </Text>
            </View>
          ) : (
            <View style={styles.achievementGrid}>
              {earnedAchievements.slice(0, 8).map((achievement) => {
                const tier = getTierColors(achievement.sort_order, achievement.category);
                return (
                  <View key={achievement.id} style={styles.achievementBadge}>
                    <LinearGradient
                      colors={tier.bg as any}
                      style={styles.achievementGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <Ionicons 
                        name={getAchievementIcon(achievement.icon) as any} 
                        size={22} 
                        color={tier.icon} 
                      />
                    </LinearGradient>
                    <Text 
                      variant="caption" 
                      weight="medium" 
                      center
                      style={{ marginTop: 8 }}
                      numberOfLines={1}
                    >
                      {achievement.name}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Duel History Section */}
          <TouchableOpacity 
            style={[styles.achievementHeader, { marginTop: 28 }]}
            onPress={() => { haptics.light(); router.push('/duel-history'); }}
            activeOpacity={0.7}
          >
            <View>
              <Text variant="heading" weight="semibold">Duel History</Text>
              <Text variant="caption" color="secondary" style={{ marginTop: 2 }}>
                {duelStats.wins + duelStats.losses} completed
              </Text>
            </View>
            <View style={styles.viewAllRow}>
              <Text variant="caption" style={{ color: COLORS.orange }}>View All</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.orange} />
            </View>
          </TouchableOpacity>

          {duelHistory.length === 0 ? (
            <View style={styles.emptyAchievements}>
              <LinearGradient
                colors={[COLORS.orange, COLORS.orangeDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emptyIconGradient}
              >
                <Ionicons name="people-outline" size={32} color="white" />
              </LinearGradient>
              <Text variant="body" color="secondary" style={{ marginTop: 16, textAlign: 'center' }}>
                No completed duels yet.{'\n'}Challenge a friend to get started!
              </Text>
            </View>
          ) : (
            <View style={{ marginTop: 8 }}>
              {duelHistory.map((duel) => (
                <DuelHistoryCard 
                  key={duel.id} 
                  item={duel} 
                  userId={profile?.id || ''} 
                  compact 
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}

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
        onRefresh={async () => {
          await refreshFriends();
          await refreshPendingRequests();
        }}
      />

      <TabBar />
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
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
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
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  profileCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  profileCardGradient: {
    padding: 24,
    alignItems: 'center',
  },
  avatarContainer: {
    borderRadius: 54,
    padding: 3,
  },
  avatarBorder: {
    borderRadius: 54,
    padding: 3,
  },
  avatarInner: {
    borderRadius: 51,
    overflow: 'hidden',
    backgroundColor: '#0F0F0F',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  mainStat: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  winStat: {
    backgroundColor: COLORS.orange,
    borderColor: COLORS.orangeDark,
  },
  lossStat: {
    backgroundColor: '#6B7280',
    borderColor: '#4B5563',
  },
  completedStat: {
    backgroundColor: COLORS.purple,
    borderColor: COLORS.purpleDark,
  },
  failedStat: {
    backgroundColor: '#6B7280',
    borderColor: '#4B5563',
  },
  soloStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  soloStat: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  activeStat: {
    backgroundColor: COLORS.purple,
    borderColor: COLORS.purpleDark,
  },
  streakStat: {
    backgroundColor: '#6B7280',
    borderColor: '#4B5563',
  },
  checkinsStat: {
    backgroundColor: COLORS.purpleDark,
    borderColor: '#6D28D9',
  },
  soloStatNumber: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
  },
  soloStatLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    textAlign: 'center',
  },
  mainStatNumber: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
  },
  mainStatLabel: {
    fontSize: 14,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    textAlign: 'center',
  },
  rateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  rateLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#999',
  },
  rateRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rateProgress: {
    width: 100,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  rateFill: {
    height: '100%',
    borderRadius: 3,
  },
  rateValue: {
    fontSize: 17,
    fontWeight: 'bold',
    width: 45,
    textAlign: 'right',
  },
  achievementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  emptyAchievements: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  emptyIconGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  achievementBadge: {
    width: '22%',
    alignItems: 'center',
  },
  achievementGradient: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

// Wrap with error boundary for crash protection
export default function ProfileScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <ProfileScreen />
    </ScreenErrorBoundary>
  );
}2