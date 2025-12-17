import { View, FlatList, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator, Alert, Dimensions, Animated, ScrollView, GestureResponderEvent } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { Image } from 'expo-image';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import ConfettiCannon from 'react-native-confetti-cannon';
import { supabase, Duel } from '../../lib/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { subscribeToOpponentCheckIns, subscribeToDuelUpdates, subscribeToDuelInvites, unsubscribeAll } from '../../lib/realtime';
import { notifyDuelAccepted, notifyNudge, notifyBattleCheckIn, notifyBattleStarted } from '../../lib/notificationService';
import { checkDuelCheckinAchievements, checkChallengeCheckinAchievements } from '../../lib/achievements';
import Text from '../../components/Text';
import DapLogo from '../../components/DapLogo';
import AnimatedDapLogo from '../../components/AnimatedDapLogo';
import PhotoViewer from '../../components/PhotoViewer';
import BouncingDots from '../../components/BouncingDots';
import NotificationsSheet from '../../components/NotificationsSheet';
import FriendsSheet from '../../components/FriendsSheet';
import PhotoCheckInModal from '../../components/PhotoCheckInModal';
import InvitePreviewModal from '../../components/InvitePreviewModal';
import QuickStartCard from '../../components/QuickStartCard';
import HabitTemplatesBrowser from '../../components/HabitTemplatesBrowser';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { 
  SoloChallengeCard, 
  HomeDuelCard, 
  InviteCard,
  HomeEmptyState,
  CompletedDuelCard,
  TripleBattleCard,
  DuelWithCounts as HomeDuelWithCounts,
  Challenge as HomeChallenge,
  TripleBattle as HomeTripleBattle,
  CardItem as HomeCardItem,
  CARD_WIDTH,
  CARD_HEIGHT,
  getStreakColor,
  getStreakEmoji,
  getTimeUntilDeadline,
  getTimeRemaining,
  homeCardStyles,
} from '../../components/home';
import { useTheme } from '../../lib/ThemeContext';
import { useVibe } from '../../lib/VibeContext';
import { useFriends } from '../../lib/FriendsContext';
import { getRandomTemplates } from '../../lib/habitTemplates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { haptics } from '../../lib/haptics';
import { STORAGE_KEYS, TIMING } from '../../lib/constants';

const DISMISSED_DUELS_KEY = STORAGE_KEYS.DISMISSED_DUELS;
const NUDGE_COOLDOWN_KEY = STORAGE_KEYS.NUDGE_COOLDOWNS;
const NUDGE_COOLDOWN_MS = TIMING.NUDGE_COOLDOWN_MS;
const SCREEN_WIDTH = Dimensions.get('window').width;

// Use types from home components
type DuelWithCounts = HomeDuelWithCounts;
type Challenge = HomeChallenge;
type TripleBattle = HomeTripleBattle;
type CardItem = HomeCardItem;

// Types for friends-related data
interface UserProfile {
  id: string;
  username: string;
  avatar_url?: string;
}

interface PendingRequest {
  id: string;
  user_id: string;
  created_at?: string;
}

interface FriendshipWithProfile {
  friend_id: string;
  friend: UserProfile;
}

function HomeScreen() {
  const { theme } = useTheme();
  const { setAccentColor } = useVibe();
  const { 
    friends,
    pendingRequests, 
    pendingCount, 
    sentRequestIds,
    acceptFriendRequest, 
    declineFriendRequest,
    sendFriendRequest,
    removeFriend,
    refreshFriends,
    refreshPendingRequests,
  } = useFriends();
  const router = useRouter();
  const params = useLocalSearchParams<{ openFriends?: string }>();
  const insets = useSafeAreaInsets();
  
  const [userId, setUserId] = useState('');
  const [activeDuels, setActiveDuels] = useState<DuelWithCounts[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [battles, setBattles] = useState<TripleBattle[]>([]);
  const [completedBattles, setCompletedBattles] = useState<(TripleBattle & { winner_id?: string; winner_username?: string })[]>([]);
  const [carouselReady, setCarouselReady] = useState(false);
  const [completedDuels, setCompletedDuels] = useState<DuelWithCounts[]>([]);
  const [pendingInvites, setPendingInvites] = useState<Duel[]>([]);
  const [pendingBattleInvites, setPendingBattleInvites] = useState<TripleBattle[]>([]);
  const [selectedInvite, setSelectedInvite] = useState<Duel | null>(null);
  const [invitePreviewVisible, setInvitePreviewVisible] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Track when we just did a check-in to prevent fetch from overwriting optimistic update
  const recentCheckInRef = useRef<number>(0);
  
  // Friends modal state
  const [friendsModalVisible, setFriendsModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [checkInModalVisible, setCheckInModalVisible] = useState(false);
  const [selectedDuelId, setSelectedDuelId] = useState<string | null>(null);
  const [challengeCheckInModalVisible, setChallengeCheckInModalVisible] = useState(false);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);
  const [battleCheckInModalVisible, setBattleCheckInModalVisible] = useState(false);
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(true);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [notificationsModalVisible, setNotificationsModalVisible] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [quickStartTemplates] = useState(() => getRandomTemplates(3));
  const [templatesBrowserVisible, setTemplatesBrowserVisible] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [nudgeCooldowns, setNudgeCooldowns] = useState<Record<string, number>>({});
  const scrollX = useRef(new Animated.Value(0)).current;

  // Open friends modal when navigated with openFriends param
  useEffect(() => {
    if (params.openFriends === 'true') {
      // Refresh pending requests before showing modal
      refreshPendingRequests();
      setFriendsModalVisible(true);
      // Clear the param so it doesn't reopen on re-render
      router.setParams({ openFriends: undefined });
    }
  }, [params.openFriends, refreshPendingRequests]);

  const loadDismissedIds = async () => {
    try {
      const stored = await AsyncStorage.getItem(DISMISSED_DUELS_KEY);
      if (stored) {
        setDismissedIds(JSON.parse(stored));
      }
    } catch (error) {
      debugError('Error loading dismissed IDs:', error);
    }
  };

  const saveDismissedIds = async (ids: string[]) => {
    try {
      await AsyncStorage.setItem(DISMISSED_DUELS_KEY, JSON.stringify(ids));
    } catch (error) {
      debugError('Error saving dismissed IDs:', error);
    }
  };

  const loadNudgeCooldowns = async () => {
    try {
      const stored = await AsyncStorage.getItem(NUDGE_COOLDOWN_KEY);
      if (stored) {
        const cooldowns = JSON.parse(stored);
        const now = Date.now();
        const validCooldowns: Record<string, number> = {};
        Object.entries(cooldowns).forEach(([duelId, timestamp]) => {
          if (now - (timestamp as number) < NUDGE_COOLDOWN_MS) {
            validCooldowns[duelId] = timestamp as number;
          }
        });
        setNudgeCooldowns(validCooldowns);
      }
    } catch (error) {
      debugError('Error loading nudge cooldowns:', error);
    }
  };

  const saveNudgeCooldowns = async (cooldowns: Record<string, number>) => {
    try {
      await AsyncStorage.setItem(NUDGE_COOLDOWN_KEY, JSON.stringify(cooldowns));
    } catch (error) {
      debugError('Error saving nudge cooldowns:', error);
    }
  };

  const canNudge = (duelId: string) => {
    const lastNudge = nudgeCooldowns[duelId];
    if (!lastNudge) return true;
    return Date.now() - lastNudge > NUDGE_COOLDOWN_MS;
  };

  const getNextNudgeTime = (duelId: string) => {
    const lastNudge = nudgeCooldowns[duelId];
    if (!lastNudge) return null;
    const timeLeft = NUDGE_COOLDOWN_MS - (Date.now() - lastNudge);
    if (timeLeft <= 0) return null;
    const hours = Math.floor(timeLeft / (60 * 60 * 1000));
    const minutes = Math.floor((timeLeft % (60 * 60 * 1000)) / (60 * 1000));
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  const getTimeUntilDeadline = () => {
    const now = new Date();
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    
    const diff = endOfDay.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const sendNudge = async (duel: DuelWithCounts, e: GestureResponderEvent) => {
    e.stopPropagation(); // Prevent card tap
    
    if (!canNudge(duel.id)) {
      const timeLeft = getNextNudgeTime(duel.id);
      Alert.alert('Cooldown Active', `You can nudge again in ${timeLeft}`);
      return;
    }

    const isCreator = duel.creator_id === userId;
    const opponentId = isCreator ? duel.opponent_id : duel.creator_id;
    const opponent = isCreator ? duel.opponent : duel.creator;

    try {
      await notifyNudge(opponentId, userId, duel.id);

      const newCooldowns = { ...nudgeCooldowns, [duel.id]: Date.now() };
      setNudgeCooldowns(newCooldowns);
      await saveNudgeCooldowns(newCooldowns);

      haptics.success();
      Alert.alert('Nudge Sent! 👋', `${opponent?.username} will be notified`);
    } catch (error) {
      debugError('Error sending nudge:', error);
      Alert.alert('Error', 'Failed to send nudge');
    }
  };

  const fetchDuels = async (force = false) => {
    // Skip if we just did a check-in (prevents overwriting optimistic update)
    if (!force && Date.now() - recentCheckInRef.current < 3000) {
      debugLog('Skipping fetchDuels - recent check-in in progress');
      return;
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      await supabase.rpc('check_expired_duels');

      const { data: activeData } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      const { data: completedData } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .eq('status', 'completed')
        .order('updated_at', { ascending: false })
        .limit(10);

      const { data: invites } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('opponent_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      setPendingInvites(invites || []);

      // Fetch unread notifications count
      const { count: notificationCount } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('read', false);

      setUnreadCount(notificationCount || 0);

      // PERFORMANCE: Use batch function instead of N+1 queries
      const { data: allDuelStats, error: statsError } = await supabase
        .rpc('get_all_user_duel_stats', { p_user_id: user.id });

      if (statsError) {
        debugError('Error fetching batch duel stats:', statsError);
      }
      
      // Get today's check-ins with photos
      const nowLocal = new Date();
      const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
      
      const { data: todayCheckIns } = await supabase
        .from('check_ins')
        .select('duel_id, user_id, photo_url')
        .eq('check_in_date', today);
      
      // Create maps for quick lookup
      const myTodayCheckIns = new Map<string, { photo_url: string }>();
      const opponentTodayCheckIns = new Map<string, { photo_url: string }>();
      
      (todayCheckIns || []).forEach((ci: any) => {
        if (ci.user_id === user.id) {
          myTodayCheckIns.set(ci.duel_id, { photo_url: ci.photo_url });
        } else {
          opponentTodayCheckIns.set(ci.duel_id, { photo_url: ci.photo_url });
        }
      });

      // Create a map for O(1) lookup
      const statsMap = new Map(
        (allDuelStats || []).map((stat: any) => [stat.duel_id, stat])
      );

      const activeWithCounts = (activeData || []).map((duel) => {
        const stats = statsMap.get(duel.id);
        const myCheckIn = myTodayCheckIns.get(duel.id);
        const opponentCheckIn = opponentTodayCheckIns.get(duel.id);
        
        if (!stats) {
          return {
            ...duel,
            myCheckIns: 0,
            opponentCheckIns: 0,
            hasCheckedInToday: !!myCheckIn,
            opponentHasCheckedInToday: !!opponentCheckIn,
            myRecentCheckIn: myCheckIn || null,
            opponentRecentCheckIn: opponentCheckIn || null,
          };
        }

        return {
          ...duel,
          myCheckIns: stats.my_check_ins || 0,
          opponentCheckIns: stats.opponent_check_ins || 0,
          hasCheckedInToday: !!myCheckIn || stats.has_checked_in_today || false,
          opponentHasCheckedInToday: !!opponentCheckIn || stats.opponent_has_checked_in_today || false,
          // Prefer direct query result over RPC result for photos
          myRecentCheckIn: myCheckIn || stats.my_recent_check_in || null,
          opponentRecentCheckIn: opponentCheckIn || stats.opponent_recent_check_in || null,
        };
      });

      // For completed duels, we just need basic counts (no today check-in status)
      const completedWithCounts = (completedData || []).map((duel) => {
        const stats = statsMap.get(duel.id);
        return {
          ...duel,
          myCheckIns: stats?.my_check_ins || 0,
          opponentCheckIns: stats?.opponent_check_ins || 0,
          isNew: !dismissedIds.includes(duel.id),
        };
      });

      setActiveDuels(activeWithCounts);
      setCurrentCardIndex(0);
      setCompletedDuels(completedWithCounts.filter(d => !dismissedIds.includes(d.id)));
    } catch (error) {
      debugError('Error fetching duels:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchChallenges = async (force = false) => {
    // Skip if we just did a check-in (prevents overwriting optimistic update)
    if (!force && Date.now() - recentCheckInRef.current < 3000) {
      debugLog('Skipping fetchChallenges - recent check-in in progress');
      return;
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Pass local date to avoid timezone mismatch
      const nowLocal = new Date();
      const localDate = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

      const { data, error } = await supabase
        .rpc('get_user_challenges', { p_user_id: user.id, p_today: localDate });

      if (error) {
        debugError('Error fetching challenges:', error);
        return;
      }
      
      setChallenges(data || []);
    } catch (error) {
      debugError('Error fetching challenges:', error);
    }
  };

  const fetchBattles = async (force = false) => {
    // Skip if we just did a check-in (prevents overwriting optimistic update)
    if (!force && Date.now() - recentCheckInRef.current < 3000) {
      debugLog('Skipping fetchBattles - recent check-in in progress');
      return;
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // First, check and complete any ended battles
      const { data: newlyCompleted } = await supabase
        .rpc('check_and_complete_battles', { p_user_id: user.id });
      
      // Show alert for any newly completed battles
      if (newlyCompleted && newlyCompleted.length > 0) {
        for (const battle of newlyCompleted) {
          const message = battle.is_you_winner 
            ? `Congratulations! You won the "${battle.habit_name}" battle! 🎉`
            : `"${battle.habit_name}" battle ended. ${battle.winner_username} won!`;
          Alert.alert('Battle Complete! 🏆', message);
        }
      }

      // Use the RPC function to get active battles with participant data
      // Pass local date to avoid timezone mismatch with CURRENT_DATE
      const nowLocal = new Date();
      const localDate = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
      
      const { data, error } = await supabase
        .rpc('get_user_active_battles', { p_user_id: user.id, p_today: localDate });

      if (error) {
        debugError('Error fetching battles:', error);
        return;
      }

      // Transform the data to match TripleBattle type
      const transformedBattles: TripleBattle[] = (data || []).map((battle: any) => ({
        id: battle.battle_id,
        habit_name: battle.habit_name,
        wager: battle.wager,
        start_date: battle.start_date,
        end_date: battle.end_date,
        duration_days: battle.duration_days,
        status: battle.status,
        created_at: battle.created_at || new Date().toISOString(),
        participants: (battle.participants || []).map((p: any) => ({
          id: p.user_id,
          user_id: p.user_id,
          username: p.username,
          avatar_url: p.avatar_url,
          checkIns: p.check_ins || 0,
          hasCheckedInToday: p.has_checked_in_today || false,
          todayPhotoUrl: p.today_photo_url,
          isYou: p.is_you || false,
        })),
      }));

      setBattles(transformedBattles);

      // Fetch pending battle invites using RPC function
      const { data: pendingData, error: pendingError } = await supabase
        .rpc('get_user_pending_battle_invites', { p_user_id: user.id });

      if (pendingError) {
        debugError('Error fetching pending battle invites:', pendingError);
        // Don't return - continue with empty pending list
      }

      // Transform pending battle invites
      const pendingBattles: TripleBattle[] = (pendingData || []).map((battle: any) => ({
        id: battle.battle_id,
        habit_name: battle.habit_name,
        wager: battle.wager,
        start_date: '',
        end_date: '',
        duration_days: battle.duration_days,
        status: battle.status,
        created_at: battle.created_at,
        creator_id: battle.creator_id,
        participants: (battle.participants || []).map((p: any) => ({
          id: p.user_id,
          user_id: p.user_id,
          username: p.username || 'Unknown',
          avatar_url: p.avatar_url,
          checkIns: 0,
          hasCheckedInToday: false,
          todayPhotoUrl: undefined,
          isYou: p.is_you || false,
          status: p.status,
        })),
      }));

      setPendingBattleInvites(pendingBattles);

      // Fetch completed battles
      const { data: completedData, error: completedError } = await supabase
        .rpc('get_user_completed_battles', { p_user_id: user.id });

      if (!completedError && completedData) {
        const transformedCompleted = completedData.map((battle: any) => ({
          id: battle.battle_id,
          habit_name: battle.habit_name,
          wager: battle.wager,
          start_date: battle.start_date,
          end_date: battle.end_date,
          duration_days: battle.duration_days,
          status: battle.status,
          created_at: battle.created_at || new Date().toISOString(),
          winner_id: battle.winner_id,
          winner_username: battle.winner_username,
          participants: (battle.participants || []).map((p: any) => ({
            id: p.user_id,
            user_id: p.user_id,
            username: p.username,
            avatar_url: p.avatar_url,
            checkIns: p.check_ins || 0,
            hasCheckedInToday: false,
            todayPhotoUrl: undefined,
            isYou: p.is_you || false,
          })),
        }));
        setCompletedBattles(transformedCompleted);
      }
    } catch (error) {
      debugError('Error fetching battles:', error);
    }
  };

  const dismissDuel = async (duelId: string) => {
    haptics.light();
    const newDismissedIds = [...dismissedIds, duelId];
    setDismissedIds(newDismissedIds);
    setCompletedDuels(prev => prev.filter(d => d.id !== duelId));
    await saveDismissedIds(newDismissedIds);
  };

  const clearAllCompleted = async () => {
    Alert.alert(
      'Clear All',
      'Remove all completed duels from this list?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            haptics.medium();
            const allIds = [...dismissedIds, ...completedDuels.map(d => d.id)];
            setDismissedIds(allIds);
            setCompletedDuels([]);
            await saveDismissedIds(allIds);
          },
        },
      ]
    );
  };

  const acceptInvite = async (duelId: string) => {
    try {
      haptics.success();
      const invite = pendingInvites.find(i => i.id === duelId);
      
      if (!invite) {
        debugError('Invite not found:', duelId);
        return;
      }

      // Use local time, not UTC
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + invite.duration_days);
      const endDateStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;

      const { error } = await supabase
        .from('duels')
        .update({
          status: 'active',
          start_date: today,
          end_date: endDateStr,
        })
        .eq('id', duelId);

      if (error) throw error;

      await notifyDuelAccepted(duelId, invite.creator_id, userId);

      setPendingInvites(prev => prev.filter(i => i.id !== duelId));
      fetchDuels();
    } catch (error) {
      debugError('Error accepting invite:', error);
      haptics.error();
    }
  };

  const declineInvite = async (duelId: string) => {
    try {
      haptics.light();
      const { error } = await supabase.from('duels').delete().eq('id', duelId);
      if (error) throw error;
      setPendingInvites(prev => prev.filter(i => i.id !== duelId));
    } catch (error) {
      debugError('Error declining invite:', error);
      haptics.error();
    }
  };

  const acceptBattleInvite = async (battleId: string) => {
    try {
      haptics.success();
      
      // Optimistically update participant status in the pending list
      setPendingBattleInvites(prev => prev.map(b => {
        if (b.id === battleId) {
          return {
            ...b,
            participants: b.participants.map(p => 
              p.isYou ? { ...p, status: 'accepted' } : p
            ),
          };
        }
        return b;
      }));
      
      // Update participant status to accepted
      const { error } = await supabase
        .from('battle_participants')
        .update({ status: 'accepted' })
        .eq('battle_id', battleId)
        .eq('user_id', userId);

      if (error) throw error;

      // Check if battle is now active (all participants accepted)
      // Need a small delay for the trigger to run
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const { data: battleData } = await supabase
        .from('battles')
        .select('status, habit_name')
        .eq('id', battleId)
        .single();

      if (battleData?.status === 'active') {
        // Battle just became active - remove from pending and notify all participants
        setPendingBattleInvites(prev => prev.filter(b => b.id !== battleId));
        
        const { data: participants } = await supabase
          .from('battle_participants')
          .select('user_id')
          .eq('battle_id', battleId);
        
        const participantIds = participants?.map(p => p.user_id) || [];
        if (participantIds.length > 0) {
          await notifyBattleStarted(battleId, participantIds, battleData.habit_name);
        }
        
        Alert.alert('Battle Started! 🏆', 'All players accepted! The Triple Threat begins now.');
        
        // Refresh battles to show it in active section
        fetchBattles(true);
      }
      // If not active yet, keep showing in pending invites with updated status
    } catch (error) {
      debugError('Error accepting battle invite:', error);
      haptics.error();
      // Revert optimistic update
      fetchBattles(true);
      Alert.alert('Error', 'Failed to accept invite. Please try again.');
    }
  };

  const declineBattleInvite = async (battleId: string) => {
    try {
      haptics.light();
      
      // Update participant status to declined
      const { error } = await supabase
        .from('battle_participants')
        .update({ status: 'declined' })
        .eq('battle_id', battleId)
        .eq('user_id', userId);

      if (error) throw error;

      // Remove from pending list
      setPendingBattleInvites(prev => prev.filter(b => b.id !== battleId));
    } catch (error) {
      debugError('Error declining battle invite:', error);
      haptics.error();
    }
  };

  const cancelBattle = async (battleId: string, isCreator: boolean) => {
    const action = isCreator ? 'cancel' : 'leave';
    
    Alert.alert(
      isCreator ? 'Cancel Battle?' : 'Leave Battle?',
      isCreator 
        ? 'This will cancel the battle for everyone. This cannot be undone.'
        : 'Are you sure you want to leave this battle?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: async () => {
            try {
              haptics.light();
              
              if (isCreator) {
                // Creator cancels - delete the entire battle
                // First delete participants, then battle
                await supabase
                  .from('battle_participants')
                  .delete()
                  .eq('battle_id', battleId);
                  
                const { error } = await supabase
                  .from('battles')
                  .delete()
                  .eq('id', battleId)
                  .eq('creator_id', userId);

                if (error) throw error;
              } else {
                // Non-creator leaves - just update their status to declined
                const { error } = await supabase
                  .from('battle_participants')
                  .update({ status: 'declined' })
                  .eq('battle_id', battleId)
                  .eq('user_id', userId);

                if (error) throw error;
              }

              // Remove from pending list
              setPendingBattleInvites(prev => prev.filter(b => b.id !== battleId));
            } catch (error) {
              debugError(`Error ${action}ing battle:`, error);
              haptics.error();
              Alert.alert('Error', `Failed to ${action} battle. Please try again.`);
            }
          },
        },
      ]
    );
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

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    // Require minimum 3 characters for exact match search
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Exact match only (case-insensitive) - no wildcards
      const { data } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .ilike('username', query)
        .neq('id', user.id)
        .limit(5);

      const friendIds = friends.map((f) => f.id);
      const pendingIds = pendingRequests.map((r: any) => r.user_id);
      const filtered = (data || []).filter(
        (u) => !friendIds.includes(u.id) && !pendingIds.includes(u.id)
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

  useEffect(() => {
    loadDismissedIds();
    loadNudgeCooldowns();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const hasUrgent = activeDuels.some(duel => {
        const end = new Date(duel.end_date).getTime() + (24 * 60 * 60 * 1000);
        const diff = end - new Date().getTime();
        return diff > 0 && diff < 24 * 60 * 60 * 1000;
      });
      
      if (hasUrgent) {
        setActiveDuels(prev => [...prev]);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [activeDuels]);

  useEffect(() => {
    if (!userId) return;

    const channels: RealtimeChannel[] = [];

    const checkInChannel = subscribeToOpponentCheckIns(userId, (duelId) => {
      haptics.success();
      fetchDuels();
    });
    channels.push(checkInChannel);

    const duelUpdateChannel = subscribeToDuelUpdates(userId, (duelId, status) => {
      if (status === 'completed') {
        haptics.success();
      }
      fetchDuels();
    });
    channels.push(duelUpdateChannel);

    const inviteChannel = subscribeToDuelInvites(userId, (duelId) => {
      haptics.success();
      fetchDuels();
    });
    channels.push(inviteChannel);

    return () => {
      unsubscribeAll(channels);
    };
  }, [userId]);

  // Simple: Load data once on mount
  useEffect(() => {
    const loadData = async () => {
      // Fetch duels, challenges, and battles in parallel, wait for all (force=true for initial load)
      await Promise.all([fetchDuels(true), fetchChallenges(true), fetchBattles(true)]);
      setCarouselReady(true);
      
      await fetchUnreadCount();
    };
    loadData();
  }, []);

  // Refresh data when screen gains focus (e.g., returning from duel detail after check-in)
  useFocusEffect(
    useCallback(() => {
      // Only refresh if we've already loaded initial data
      if (userId) {
        debugLog('Screen focused - refreshing data');
        Promise.all([fetchDuels(), fetchChallenges(), fetchBattles()]);
      }
    }, [userId])
  );

  // Pull-to-refresh to update
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchDuels(true), 
      fetchChallenges(true),
      fetchBattles(true),
      fetchUnreadCount(),
      refreshFriends(),
      refreshPendingRequests(),
    ]);
    setRefreshing(false);
  };

  // getTimeRemaining is now imported from homeStyles

  const openCheckInModal = (duelId: string, e: GestureResponderEvent) => {
    e.stopPropagation(); // Prevent card tap navigation
    setSelectedDuelId(duelId);
    setCheckInModalVisible(true);
  };

  const openChallengeCheckInModal = (challengeId: string, e: GestureResponderEvent) => {
    e.stopPropagation(); // Prevent card tap navigation
    setSelectedChallengeId(challengeId);
    setChallengeCheckInModalVisible(true);
  };

  const openBattleCheckInModal = (battleId: string, e: GestureResponderEvent) => {
    e.stopPropagation(); // Prevent card tap navigation
    setSelectedBattleId(battleId);
    setBattleCheckInModalVisible(true);
  };

  const handleChallengeCheckInSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!selectedChallengeId || !userId) return;
    
    // Capture the ID before we null it
    const challengeId = selectedChallengeId;
    
    // Mark that we just did a check-in to prevent other fetches from overwriting
    recentCheckInRef.current = Date.now();

    try {
      // Use local time, not UTC
      const nowLocal = new Date();
      const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
      
      // Find the challenge to get its details
      const challenge = challenges.find(c => c.id === challengeId);
      const newStreak = Math.max((challenge?.current_streak || 0) + 1, 1);
      
      // Optimistically update UI immediately BEFORE closing modal
      setChallenges(prev => prev.map(c => {
        if (c.id === challengeId) {
          return {
            ...c,
            current_streak: newStreak,
            checked_in_today: true,
            today_photo: photoUrl,
          };
        }
        return c;
      }));
      
      // Close modal and show success immediately
      haptics.success();
      setChallengeCheckInModalVisible(false);
      setSelectedChallengeId(null);
      setSuccessMessage('Streak extended! 🔥');
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
      
      // Insert check-in to database
      const { data: checkInData, error } = await supabase
        .from('challenge_check_ins')
        .insert({
          challenge_id: challengeId,
          user_id: userId,
          photo_url: photoUrl,
          caption: caption || null,
          check_in_date: today,
        })
        .select()
        .single();

      if (error) {
        debugError('Error saving challenge check-in:', error);
        // Revert optimistic update on error
        recentCheckInRef.current = 0;
        fetchChallenges(true);
        const errorMessage = error?.message || error?.code || 'Unknown error';
        Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
        return;
      }

      // Create feed event for the check-in
      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'challenge_check_in',
          challenge_id: challengeId,
          challenge_check_in_id: checkInData.id,
        });

      // Check achievements (async, don't block)
      checkChallengeCheckinAchievements(userId).catch(() => {});
      
      // Keep optimistic update - clear flag after a delay to allow future fetches
      setTimeout(() => {
        recentCheckInRef.current = 0;
      }, 5000);
    } catch (error: any) {
      debugError('Error in challenge check-in:', error);
      haptics.error();
      const errorMessage = error?.message || error?.code || 'Unknown error';
      Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
      // Revert optimistic update on error
      recentCheckInRef.current = 0;
      fetchChallenges(true);
    }
  };

  const handleBattleCheckInSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!selectedBattleId || !userId) return;
    
    // Capture the ID before we null it
    const battleId = selectedBattleId;
    
    // Mark that we just did a check-in to prevent other fetches from overwriting
    recentCheckInRef.current = Date.now();

    try {
      // Use local time, not UTC
      const nowLocal = new Date();
      const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
      
      // Find the battle to get its details
      const battle = battles.find(b => b.id === battleId);
      
      // Optimistically update UI immediately BEFORE closing modal
      setBattles(prev => prev.map(b => {
        if (b.id === battleId) {
          return {
            ...b,
            participants: b.participants.map(p => {
              if (p.isYou) {
                return {
                  ...p,
                  hasCheckedInToday: true,
                  todayPhotoUrl: photoUrl,
                  checkIns: p.checkIns + 1,
                };
              }
              return p;
            }),
          };
        }
        return b;
      }));
      
      // Close modal and show success immediately
      haptics.success();
      setBattleCheckInModalVisible(false);
      setSelectedBattleId(null);
      setSuccessMessage('Check-in recorded! 🏆');
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
      
      // Insert check-in to database
      const { data: checkInData, error } = await supabase
        .from('battle_check_ins')
        .insert({
          battle_id: battleId,
          user_id: userId,
          photo_url: photoUrl,
          caption: caption || null,
          check_in_date: today,
        })
        .select()
        .single();

      if (error) {
        debugError('Error saving battle check-in:', error);
        // Revert optimistic update on error
        recentCheckInRef.current = 0;
        fetchBattles(true);
        const errorMessage = error?.message || error?.code || 'Unknown error';
        Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
        return;
      }

      // Create feed event for the check-in (optional)
      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'battle_check_in',
          battle_id: battleId,
          battle_check_in_id: checkInData.id,
        });
      
      // Notify other participants
      if (battle) {
        const otherParticipantIds = battle.participants
          .filter(p => !p.isYou)
          .map(p => p.user_id);
        if (otherParticipantIds.length > 0) {
          notifyBattleCheckIn(battleId, userId, otherParticipantIds, undefined, battle.habit_name);
        }
      }
      
      // Keep optimistic update - clear flag after a delay to allow future fetches
      setTimeout(() => {
        recentCheckInRef.current = 0;
      }, 5000);
    } catch (error: any) {
      debugError('Error in battle check-in:', error);
      haptics.error();
      const errorMessage = error?.message || error?.code || 'Unknown error';
      Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
      // Revert optimistic update on error
      recentCheckInRef.current = 0;
      fetchBattles(true);
    }
  };

  const handleDuelCheckInSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!selectedDuelId || !userId) return;
    
    // Capture the ID before we null it
    const duelId = selectedDuelId;
    
    // Mark that we just did a check-in to prevent other fetches from overwriting
    recentCheckInRef.current = Date.now();

    try {
      // Use local time, not UTC
      const nowLocal = new Date();
      const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
      const currentDuel = activeDuels.find(d => d.id === duelId);
      const newCount = (currentDuel?.myCheckIns || 0) + 1;
      
      // Optimistically update UI immediately BEFORE closing modal
      setActiveDuels(prev => prev.map(duel => {
        if (duel.id === duelId) {
          return {
            ...duel,
            myCheckIns: newCount,
            hasCheckedInToday: true,
            myRecentCheckIn: { photo_url: photoUrl },
          };
        }
        return duel;
      }));
      
      // Close modal and show success immediately
      haptics.success();
      setCheckInModalVisible(false);
      setSelectedDuelId(null);
      setSuccessMessage(`Day ${newCount} complete! 🔥`);
      setShowConfetti(true);
      setTimeout(() => {
        setShowConfetti(false);
        setSuccessMessage('');
      }, 2500);
      
      // Insert check-in to database
      const { data: checkInData, error } = await supabase
        .from('check_ins')
        .insert({
          duel_id: duelId,
          user_id: userId,
          photo_url: photoUrl,
          check_in_date: today,
          caption: caption?.trim() || null,
        })
        .select()
        .single();

      if (error) {
        debugError('Error saving duel check-in:', error);
        // Revert optimistic update on error
        recentCheckInRef.current = 0; // Clear flag
        fetchDuels(true);
        const errorMessage = error?.message || error?.code || 'Unknown error';
        Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
        return;
      }
      
      // Create feed event for the duel check-in
      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'check_in',
          duel_id: duelId,
          check_in_id: checkInData.id,
        });
      
      // Check achievements (async, don't block)
      checkDuelCheckinAchievements(userId).catch(() => {});
      
      // Keep optimistic update - clear flag after a delay to allow future fetches
      setTimeout(() => {
        recentCheckInRef.current = 0;
      }, 5000);
    } catch (error: any) {
      debugError('Error in duel check-in:', error);
      haptics.error();
      const errorMessage = error?.message || error?.code || 'Unknown error';
      Alert.alert('Error', `Failed to save check-in: ${errorMessage}`);
      // Revert optimistic update on error
      recentCheckInRef.current = 0;
      fetchDuels(true);
    }
  };

  // Combined cards for carousel
  const carouselCards: CardItem[] = [
    ...activeDuels.map(duel => ({ type: 'duel' as const, data: duel })),
    ...battles.map(battle => ({ type: 'battle' as const, data: battle })),
    ...challenges.map(challenge => ({ type: 'challenge' as const, data: challenge })),
  ];

  // Update accent color based on which card is visible
  useEffect(() => {
    if (carouselCards.length === 0) {
      setAccentColor('#F97316'); // Default orange
      return;
    }

    const listenerId = scrollX.addListener(({ value }) => {
      const cardWidth = CARD_WIDTH + 20;
      const currentIndex = Math.round(value / cardWidth);
      const clampedIndex = Math.max(0, Math.min(currentIndex, carouselCards.length - 1));
      const currentCard = carouselCards[clampedIndex];
      
      if (currentCard?.type === 'challenge') {
        setAccentColor('#8B5CF6'); // Purple
      } else {
        setAccentColor('#F97316'); // Orange (duels and battles)
      }
    });

    return () => {
      scrollX.removeListener(listenerId);
    };
  }, [carouselCards.length, scrollX, setAccentColor]);


  const renderCarouselItem = ({ item, index }: { item: CardItem; index: number }) => {
    if (item.type === 'challenge') {
      return (
        <SoloChallengeCard
          item={item.data}
          index={index}
          totalCards={carouselCards.length}
          onViewPhoto={(url) => {
            setViewingPhoto(url);
            setPhotoViewerVisible(true);
          }}
          onCheckIn={openChallengeCheckInModal}
        />
      );
    }
    if (item.type === 'battle') {
      return (
        <TripleBattleCard
          item={item.data}
          index={index}
          totalCards={carouselCards.length}
          userId={userId}
          onViewPhoto={(url) => {
            setViewingPhoto(url);
            setPhotoViewerVisible(true);
          }}
          onCheckIn={openBattleCheckInModal}
        />
      );
    }
    return (
      <HomeDuelCard
        item={item.data}
        index={index}
        totalCards={carouselCards.length}
        userId={userId}
        onViewPhoto={(url) => {
          setViewingPhoto(url);
          setPhotoViewerVisible(true);
        }}
        onCheckIn={openCheckInModal}
        onNudge={sendNudge}
        canNudge={canNudge}
      />
    );
  };

  // renderCompletedDuel removed - using CompletedDuelCard component instead

  const newCompletedCount = completedDuels.filter(d => d.isNew).length;

  return (
    <View style={styles.container}>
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
        <AnimatedDapLogo 
          size="medium" 
          scrollX={scrollX}
          cardTypes={carouselCards.map(card => card.type)}
          cardWidth={CARD_WIDTH + 20}
        />
        <View style={styles.headerSide}>
          <TouchableOpacity 
            onPress={() => setNotificationsModalVisible(true)} 
            style={styles.iconButton}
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

      {/* Always render content - no loading dots on return */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F97316"
            colors={['#F97316']}
          />
        }
      >
        <View>
              {pendingInvites.length > 0 && (
                <View style={styles.section}>
                  <Text variant="heading" weight="semibold" style={styles.sectionTitle}>
                    Duel Invites ({pendingInvites.length})
                  </Text>
                  {pendingInvites.map((invite) => (
                    <TouchableOpacity 
                      key={invite.id} 
                      style={styles.inviteCard}
                      onPress={() => {
                        haptics.light();
                        setSelectedInvite(invite);
                        setInvitePreviewVisible(true);
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={styles.inviteHeader}>
                        <Ionicons name="shield" size={20} color="#F97316" />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text variant="body" weight="semibold">{invite.habit_name}</Text>
                          <Text variant="caption" color="secondary">
                            from @{invite.creator?.username} • {invite.duration_days} days
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#666" />
                      </View>
                      {(invite.wager || invite.require_live_photo) && (
                        <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                          {invite.wager && (
                            <Text variant="caption" style={{ color: '#F97316' }}>
                              🏆 {invite.wager}
                            </Text>
                          )}
                          {invite.require_live_photo && (
                            <Text variant="caption" style={{ color: '#F97316' }}>
                              📷 Live photos
                            </Text>
                          )}
                        </View>
                      )}
                      <Text variant="caption" color="secondary" style={{ marginTop: 8 }}>
                        Tap to view details
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Triple Threat Battle Invites */}
              {pendingBattleInvites.length > 0 && (
                <View style={styles.section}>
                  <Text variant="heading" weight="semibold" style={styles.sectionTitle}>
                    Triple Threat ({pendingBattleInvites.length})
                  </Text>
                  {pendingBattleInvites.map((battle) => {
                    // Check if current user is the creator
                    const isCreator = battle.creator_id === userId;
                    const otherParticipants = battle.participants.filter((p: any) => !p.isYou);
                    const you = battle.participants.find((p: any) => p.isYou);
                    const hasAccepted = you?.status === 'accepted';
                    const pendingCount = battle.participants.filter((p: any) => p.status === 'pending').length;
                    
                    return (
                      <View 
                        key={battle.id} 
                        style={styles.inviteCard}
                      >
                        <View style={styles.inviteHeader}>
                          <Ionicons name="podium" size={20} color="#F97316" />
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text variant="body" weight="semibold">{battle.habit_name}</Text>
                            <Text variant="caption" color="secondary">
                              {isCreator 
                                ? `vs @${otherParticipants[0]?.username} & @${otherParticipants[1]?.username}`
                                : `from @${otherParticipants.find(p => p.status === 'accepted')?.username || 'friend'}`
                              } • {battle.duration_days} days
                            </Text>
                          </View>
                          {isCreator && (
                            <View style={{ backgroundColor: 'rgba(249, 115, 22, 0.2)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                              <Text variant="caption" weight="semibold" style={{ color: '#F97316', fontSize: 10 }}>CREATOR</Text>
                            </View>
                          )}
                        </View>
                        
                        {/* Show other participants */}
                        <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
                          {battle.participants.map((p: any) => (
                            <View key={p.user_id} style={{ alignItems: 'center' }}>
                              <View style={{
                                width: 36,
                                height: 36,
                                borderRadius: 18,
                                backgroundColor: '#2A2A2A',
                                justifyContent: 'center',
                                alignItems: 'center',
                                borderWidth: 2,
                                borderColor: p.status === 'accepted' ? '#22C55E' : p.isYou ? '#F97316' : '#666',
                              }}>
                                <Ionicons name="person" size={18} color={p.status === 'accepted' ? '#22C55E' : '#666'} />
                              </View>
                              <Text variant="caption" color="secondary" style={{ marginTop: 4, fontSize: 10 }}>
                                {p.isYou ? 'You' : p.username?.slice(0, 8)}
                              </Text>
                              <Text variant="caption" style={{ 
                                fontSize: 9, 
                                color: p.status === 'accepted' ? '#22C55E' : '#F97316' 
                              }}>
                                {p.status === 'accepted' ? '✓' : '...'}
                              </Text>
                            </View>
                          ))}
                        </View>

                        {battle.wager && (
                          <Text variant="caption" style={{ color: '#F97316', marginTop: 8 }}>
                            🏆 {battle.wager}
                          </Text>
                        )}

                        {/* Accept/Decline buttons OR Waiting state */}
                        {(hasAccepted || isCreator) ? (
                          <View style={{ marginTop: 16, gap: 10 }}>
                            <View style={{ 
                              flexDirection: 'row', 
                              alignItems: 'center', 
                              justifyContent: 'center',
                              backgroundColor: 'rgba(34, 197, 94, 0.1)',
                              paddingVertical: 12,
                              borderRadius: 12,
                              gap: 8,
                            }}>
                              <Ionicons name="hourglass-outline" size={18} color="#22C55E" />
                              <Text variant="body" weight="semibold" style={{ color: '#22C55E' }}>
                                Waiting for {pendingCount} {pendingCount === 1 ? 'player' : 'players'}...
                              </Text>
                            </View>
                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingVertical: 10,
                                gap: 6,
                              }}
                              onPress={() => cancelBattle(battle.id, isCreator)}
                            >
                              <Ionicons name="close-circle-outline" size={16} color="#666" />
                              <Text variant="caption" style={{ color: '#666' }}>
                                {isCreator ? 'Cancel Battle' : 'Leave Battle'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                            <TouchableOpacity
                              style={{
                                flex: 1,
                                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                                paddingVertical: 12,
                                borderRadius: 12,
                                alignItems: 'center',
                              }}
                              onPress={() => declineBattleInvite(battle.id)}
                            >
                              <Text variant="body" weight="semibold" style={{ color: '#EF4444' }}>
                                Decline
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={{
                                flex: 1,
                                backgroundColor: '#F97316',
                                paddingVertical: 12,
                                borderRadius: 12,
                                alignItems: 'center',
                              }}
                              onPress={() => acceptBattleInvite(battle.id)}
                            >
                              <Text variant="body" weight="bold" style={{ color: 'white' }}>
                                Accept
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Skeleton loader while carousel loads */}
              {!carouselReady && (
                <View style={styles.carouselSection}>
                  <View style={[homeCardStyles.cardContainer, { marginLeft: 20 }]}>
                    <View style={[homeCardStyles.duelCardLarge, { backgroundColor: '#1E1E1E', justifyContent: 'center', alignItems: 'center', height: CARD_HEIGHT }]}>
                      <ActivityIndicator size="large" color="#F97316" />
                    </View>
                  </View>
                </View>
              )}

              {carouselReady && carouselCards.length > 0 && (
                <View style={styles.carouselSection}>
                  <FlatList
                    data={carouselCards}
                    renderItem={renderCarouselItem}
                    keyExtractor={item => item.type === 'duel' ? `duel-${item.data.id}` : `challenge-${item.data.id}`}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={CARD_WIDTH + 20}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    disableIntervalMomentum={true}
                    pagingEnabled={false}
                    bounces={false}
                    // Performance optimizations
                    removeClippedSubviews={true}
                    initialNumToRender={2}
                    maxToRenderPerBatch={3}
                    windowSize={3}
                    contentContainerStyle={{ 
                      paddingLeft: 20,
                      paddingRight: carouselCards.length === 1 ? 20 : 0
                    }}
                    onScroll={Animated.event(
                      [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                      { useNativeDriver: false }
                    )}
                    scrollEventThrottle={16}
                    onMomentumScrollEnd={(event) => {
                      const index = Math.round(event.nativeEvent.contentOffset.x / (CARD_WIDTH + 20));
                      setCurrentCardIndex(index);
                    }}
                  />
                  
                  {/* Pagination dots - attached to carousel */}
                  {carouselCards.length > 1 && (
                    <View style={styles.paginationContainer}>
                      <View style={styles.paginationDots}>
                        {carouselCards.map((card, idx) => (
                          <View 
                            key={idx} 
                            style={[
                              styles.paginationDot,
                              card.type === 'challenge' 
                                ? { backgroundColor: 'rgba(139, 92, 246, 0.3)' }
                                : { backgroundColor: 'rgba(249, 115, 22, 0.3)' }
                            ]} 
                          />
                        ))}
                        <Animated.View
                          style={[
                            styles.paginationDotActive,
                            {
                              transform: [{
                                translateX: scrollX.interpolate({
                                  inputRange: carouselCards.map((_, i) => i * (CARD_WIDTH + 20)),
                                  outputRange: carouselCards.map((_, i) => i * 18),
                                  extrapolate: 'clamp',
                                })
                              }],
                              backgroundColor: scrollX.interpolate({
                                inputRange: carouselCards.map((_, i) => i * (CARD_WIDTH + 20)),
                                outputRange: carouselCards.map((card) => 
                                  card.type === 'challenge' ? '#8B5CF6' : '#F97316'
                                ),
                                extrapolate: 'clamp',
                              })
                            }
                          ]}
                        />
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* Empty state - show when no duels AND no challenges */}
              {carouselReady && carouselCards.length === 0 && (
                <View style={styles.emptyState}>
                  <View style={styles.emptyIconContainer}>
                    <Ionicons name="shield" size={48} color="#666" />
                  </View>
                  <Text variant="title" weight="bold" center style={{ marginTop: 20 }}>
                    No Active Duels
                  </Text>
                  <Text variant="body" color="secondary" center style={{ marginTop: 8, paddingHorizontal: 20 }}>
                    Challenge a friend or start a solo streak!
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push('/create-duel')}
                    style={styles.emptyButton}
                  >
                    <Ionicons name="add" size={20} color="white" />
                    <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
                      Start a Challenge
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Quick Start Templates - Always show */}
              <View style={styles.quickStartSection}>
                <View style={styles.sectionHeaderRow}>
                  <View>
                    <Text variant="heading" weight="semibold">
                      Quick Start
                    </Text>
                    <Text variant="caption" color="secondary" style={{ marginTop: 4 }}>
                      Pick a habit, challenge a friend
                    </Text>
                  </View>
                </View>
                
                {quickStartTemplates.map((template) => (
                  <QuickStartCard key={template.id} template={template} />
                ))}
                
                <TouchableOpacity 
                  style={styles.browseAllButton}
                  activeOpacity={0.7}
                  onPress={() => {
                    haptics.light();
                    setTemplatesBrowserVisible(true);
                  }}
                >
                  <Ionicons name="apps" size={18} color="#F97316" />
                  <Text variant="body" weight="semibold" style={{ color: '#F97316', marginLeft: 8 }}>
                    Browse All Templates
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color="#F97316" />
                </TouchableOpacity>
              </View>

              {completedDuels.length > 0 && (
                <View style={styles.completedSection}>
                  <View style={styles.completedSectionHeader}>
                    <View style={styles.completedTitleContainer}>
                      <Text variant="heading" weight="semibold">Completed</Text>
                      {newCompletedCount > 0 && (
                        <View style={styles.newCountBadge}>
                          <Text style={styles.newCountText}>{newCompletedCount} new</Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity onPress={clearAllCompleted}>
                      <Text variant="caption" style={{ color: '#666' }}>Clear All</Text>
                    </TouchableOpacity>
                  </View>
                  {completedDuels.map((duel) => (
                    <CompletedDuelCard
                      key={duel.id}
                      item={duel}
                      userId={userId}
                      onDismiss={dismissDuel}
                    />
                  ))}
                </View>
              )}

              {/* Completed Battles Section */}
              {completedBattles.length > 0 && (
                <View style={styles.completedSection}>
                  <View style={styles.completedSectionHeader}>
                    <View style={styles.completedTitleContainer}>
                      <Text variant="heading" weight="semibold">Completed Battles</Text>
                    </View>
                  </View>
                  {completedBattles.map((battle) => {
                    const youWon = battle.winner_id === userId;
                    const sorted = [...battle.participants].sort((a, b) => b.checkIns - a.checkIns);
                    return (
                      <TouchableOpacity
                        key={battle.id}
                        style={[styles.inviteCard, { borderColor: youWon ? '#22C55E' : '#F97316' }]}
                        onPress={() => router.push(`/battle/${battle.id}`)}
                      >
                        <View style={styles.inviteHeader}>
                          <Ionicons name="trophy" size={20} color={youWon ? '#22C55E' : '#FFD700'} />
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text variant="body" weight="semibold">{battle.habit_name}</Text>
                            <Text variant="caption" color="secondary">
                              {youWon ? '🎉 You won!' : `Winner: @${battle.winner_username}`}
                            </Text>
                          </View>
                          {youWon && (
                            <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                              <Text variant="caption" weight="bold" style={{ color: '#22C55E' }}>WINNER</Text>
                            </View>
                          )}
                        </View>
                        
                        {/* Final standings */}
                        <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
                          {sorted.map((p, index) => (
                            <View key={p.user_id} style={{ alignItems: 'center', flex: 1 }}>
                              <Text variant="caption" weight="bold" style={{ 
                                color: index === 0 ? '#FFD700' : index === 1 ? '#C0C0C0' : '#CD7F32' 
                              }}>
                                {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                              </Text>
                              <Text variant="caption" color="secondary" style={{ marginTop: 2, fontSize: 10 }}>
                                {p.isYou ? 'You' : p.username?.slice(0, 8)}
                              </Text>
                              <Text variant="caption" style={{ color: '#F97316', fontSize: 10 }}>
                                {p.checkIns} check-ins
                              </Text>
                            </View>
                          ))}
                        </View>

                        {battle.wager && (
                          <Text variant="caption" style={{ color: '#F97316', marginTop: 8 }}>
                            🏆 {battle.wager}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
      </ScrollView>

      {/* Duel Check-In Modal */}
      <PhotoCheckInModal
        visible={checkInModalVisible}
        onClose={() => {
          setCheckInModalVisible(false);
          setSelectedDuelId(null);
        }}
        onSuccess={handleDuelCheckInSuccess}
        habitName={activeDuels.find(d => d.id === selectedDuelId)?.habit_name || 'Duel'}
        variant="duel"
        requireLivePhoto={activeDuels.find(d => d.id === selectedDuelId)?.require_live_photo || false}
      />

      {/* Solo Challenge Check-In Modal */}
      <PhotoCheckInModal
        visible={challengeCheckInModalVisible}
        onClose={() => {
          setChallengeCheckInModalVisible(false);
          setSelectedChallengeId(null);
        }}
        onSuccess={handleChallengeCheckInSuccess}
        habitName={challenges.find(c => c.id === selectedChallengeId)?.habit_name || 'Challenge'}
        variant="solo"
      />

      {/* Triple Threat Battle Check-In Modal */}
      <PhotoCheckInModal
        visible={battleCheckInModalVisible}
        onClose={() => {
          setBattleCheckInModalVisible(false);
          setSelectedBattleId(null);
        }}
        onSuccess={handleBattleCheckInSuccess}
        habitName={battles.find(b => b.id === selectedBattleId)?.habit_name || 'Triple Threat'}
        variant="duel"
      />

      {/* Invite Preview Modal */}
      <InvitePreviewModal
        visible={invitePreviewVisible}
        duel={selectedInvite}
        onClose={() => {
          setInvitePreviewVisible(false);
          setSelectedInvite(null);
        }}
        onAccept={() => {
          if (selectedInvite) {
            acceptInvite(selectedInvite.id);
            setInvitePreviewVisible(false);
            setSelectedInvite(null);
          }
        }}
        onDecline={() => {
          if (selectedInvite) {
            declineInvite(selectedInvite.id);
            setInvitePreviewVisible(false);
            setSelectedInvite(null);
          }
        }}
      />

      {showConfetti && (
        <>
          <ConfettiCannon
            count={80}
            origin={{ x: SCREEN_WIDTH / 2, y: -10 }}
            autoStart={true}
            fadeOut={true}
            fallSpeed={2500}
            colors={['#F97316', '#22C55E', '#FFD700', '#FF6B6B', '#4ECDC4']}
          />
          <View style={styles.successToast}>
            <View style={styles.successToastContent}>
              <Ionicons name="checkmark-circle" size={32} color="#22C55E" />
              <Text variant="title" weight="bold" style={{ color: 'white', marginLeft: 12 }}>
                {successMessage}
              </Text>
            </View>
          </View>
        </>
      )}

      <PhotoViewer
        visible={photoViewerVisible}
        photoUrl={viewingPhoto || ''}
        onClose={() => setPhotoViewerVisible(false)}
      />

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
        initialView={pendingRequests.length > 0 ? 'requests' : 'friends'}
      />

      <NotificationsSheet
        visible={notificationsModalVisible}
        onClose={() => setNotificationsModalVisible(false)}
        onUpdate={async () => {
          await fetchUnreadCount();
          await refreshPendingRequests();
        }}
        onOpenFriends={() => {
          setNotificationsModalVisible(false);
          setTimeout(() => setFriendsModalVisible(true), 300);
        }}
      />

      <HabitTemplatesBrowser
        visible={templatesBrowserVisible}
        onClose={() => setTemplatesBrowserVisible(false)}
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
    position: 'relative',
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingBottom: 140,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  carouselSection: {
    marginBottom: 0,  // Pagination is at bottom now, cards can use full height
  },
  // cardContainer removed - use homeCardStyles.cardContainer
  // duelCardLarge removed - use homeCardStyles.duelCardLarge
  // Card-specific styles moved to homeCardStyles.ts
  paginationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  paginationDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    position: 'relative',
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',  // Slightly more transparent
  },
  paginationDotActive: {
    position: 'absolute',
    width: 14,
    height: 8,
    borderRadius: 4,
    // backgroundColor is set dynamically based on card type
    left: -3,
    top: 0,
  },
  inviteCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  inviteActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#262626',
    borderRadius: 10,
  },
  acceptButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F97316',
    borderRadius: 10,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 24,
  },
  completedSection: {
    marginTop: 32,
    paddingHorizontal: 20,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  completedSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  completedTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  newCountBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  newCountText: {
    color: '#22C55E',
    fontSize: 11,
    fontWeight: '600',
  },
  // Completed card styles moved to CompletedDuelCard component
  modalContainer: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  modalContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 40,
  },
  modalInstructions: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalButtons: {
    paddingHorizontal: 20,
    gap: 12,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
  },
  cameraButton: {
    backgroundColor: '#F97316',
  },
  libraryButton: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderWidth: 1,
    borderColor: '#F97316',
  },
  successToast: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    zIndex: 1000,
  },
  successToastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#22C55E',
  },
  photoPreviewContainer: {
    marginHorizontal: 20,
    aspectRatio: 4/3,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1E1E1E',
    position: 'relative',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  retakePhotoButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  captionSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  captionInput: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 12,
    color: 'white',
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  uploadProgressContainer: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.2)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#F97316',
    borderRadius: 4,
  },
  modalButtonDisabled: {
    opacity: 0.6,
  },
  quickStartSection: {
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 120,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  browseAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.3)',
    marginTop: 4,
  },
});

export default function HomeScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <HomeScreen />
    </ScreenErrorBoundary>
  );
}