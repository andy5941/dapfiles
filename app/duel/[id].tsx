import { View, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl, Modal, Dimensions, ActivityIndicator } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { Image } from 'expo-image';
import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase, Duel, CheckIn } from '../../lib/supabase';
import { performOptimisticCheckIn } from '../../lib/optimisticCheckIn';
import { checkWinAchievements, checkDuelCompletionAchievements } from '../../lib/achievements';
import { notifyDuelCompleted, notifyTruceRequest } from '../../lib/notificationService';
import { useTheme } from '../../lib/ThemeContext';
import Text from '../../components/Text';
import Avatar from '../../components/Avatar';
import PhotoCheckInModal from '../../components/PhotoCheckInModal';
import PhotoViewer from '../../components/PhotoViewer';
import CheckInButton from '../../components/CheckInButton';
import CheckInSuccess from '../../components/CheckInSuccess';
import { Skeleton } from '../../components/Skeleton';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { haptics } from '../../lib/haptics';

const SCREEN_WIDTH = Dimensions.get('window').width;

function DuelDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [duel, setDuel] = useState<Duel | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [userId, setUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [truceLoading, setTruceLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [pendingTruce, setPendingTruce] = useState<any>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState('');

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data: duelData } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('id', id)
        .single();

      if (duelData) setDuel(duelData);

      const { data: checkInsData } = await supabase
        .from('check_ins')
        .select('*')
        .eq('duel_id', id)
        .order('check_in_date', { ascending: true });

      if (checkInsData) setCheckIns(checkInsData);

      const { data: truceData } = await supabase
        .from('truce_requests')
        .select('*')
        .eq('duel_id', id)
        .eq('status', 'pending')
        .neq('requester_id', user.id)
        .single();
      
      setPendingTruce(truceData);
    } catch (error) {
      debugError('Error fetching duel:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handlePhotoSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!duel) return;

    // Use local time for check-in date
    const checkInNow = new Date();
    const checkInDate = `${checkInNow.getFullYear()}-${String(checkInNow.getMonth() + 1).padStart(2, '0')}-${String(checkInNow.getDate()).padStart(2, '0')}`;

    const tempCheckIn: CheckIn = {
      id: `temp-${Date.now()}`,
      user_id: userId,
      duel_id: duel.id,
      check_in_date: checkInDate,
      photo_url: photoUrl,
      caption: caption,
      created_at: new Date().toISOString(),
      optimistic: true,
    };

    setCheckIns(prev => [...prev, tempCheckIn]);
    
    const newStreak = calculateStreak([...checkIns.filter(ci => ci.user_id === userId), tempCheckIn]);
    setCurrentStreak(newStreak);
    setShowSuccess(true);

    await performOptimisticCheckIn(
      userId,
      duel.id,
      'duel',
      (realCheckIn) => {
        setCheckIns(prev => prev.map(ci => 
          ci.id === tempCheckIn.id ? realCheckIn : ci
        ));
      },
      (error) => {
        setCheckIns(prev => prev.filter(ci => ci.id !== tempCheckIn.id));
        Alert.alert('Error', 'Failed to save check-in');
      },
      () => {},
      photoUrl,
      caption
    );
  };

  const calculateStreak = (userCheckIns: CheckIn[]) => {
    if (userCheckIns.length === 0) return 0;
    
    const sortedDates = userCheckIns
      .map(ci => ci.check_in_date?.split('T')[0] || ci.check_in_date)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    
    let streak = 1;
    // Use local time, not UTC
    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    
    const mostRecent = sortedDates[0];
    if (!mostRecent) return 0;
    
    // Parse dates as local to avoid timezone issues
    const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
    const [recentYear, recentMonth, recentDay] = mostRecent.split('-').map(Number);
    const todayDate = new Date(todayYear, todayMonth - 1, todayDay);
    const recentDate = new Date(recentYear, recentMonth - 1, recentDay);
    const daysDiff = Math.floor((todayDate.getTime() - recentDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysDiff > 1) return 0;
    
    for (let i = 1; i < sortedDates.length; i++) {
      const [prevY, prevM, prevD] = sortedDates[i - 1].split('-').map(Number);
      const [currY, currM, currD] = sortedDates[i].split('-').map(Number);
      const prevDate = new Date(prevY, prevM - 1, prevD);
      const currDate = new Date(currY, currM - 1, currD);
      const diff = Math.floor((prevDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diff === 1) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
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

  const getDaysList = () => {
    if (!duel) return [];
    
    const days = [];
    
    // Helper to parse date string or timestamp to local YYYY-MM-DD
    const parseToLocalDateStr = (dateValue: string | null | undefined): string | null => {
      if (!dateValue) return null;
      // Handle both "YYYY-MM-DD" and "YYYY-MM-DDTHH:mm:ss" formats
      const dateOnly = dateValue.split('T')[0];
      const [y, m, d] = dateOnly.split('-').map(Number);
      if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    };
    
    // Use start_date if available, otherwise calculate from end_date
    let startDateStr = parseToLocalDateStr(duel.start_date);
    if (!startDateStr && duel.end_date) {
      // Calculate start_date from end_date - duration_days
      const endDateStr = parseToLocalDateStr(duel.end_date);
      if (endDateStr) {
        const [endYear, endMonth, endDay] = endDateStr.split('-').map(Number);
        const endDate = new Date(endYear, endMonth - 1, endDay);
        const calcStartDate = new Date(endDate);
        calcStartDate.setDate(calcStartDate.getDate() - duel.duration_days + 1);
        startDateStr = `${calcStartDate.getFullYear()}-${String(calcStartDate.getMonth() + 1).padStart(2, '0')}-${String(calcStartDate.getDate()).padStart(2, '0')}`;
      }
    }
    
    if (!startDateStr) return [];
    
    // Parse start_date as local time
    const [startYear, startMonth, startDay] = startDateStr.split('-').map(Number);
    const startDate = new Date(startYear, startMonth - 1, startDay);
    
    // Get today in local time
    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const todayDate = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
    
    for (let i = 0; i < duel.duration_days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      
      // Compare check_in_date (handle both YYYY-MM-DD and timestamp formats)
      const myCheckIn = checkIns.find(ci => {
        if (ci.user_id !== userId) return false;
        const ciDate = ci.check_in_date?.split('T')[0];
        return ciDate === dateStr;
      });
      const opponentCheckIn = checkIns.find(ci => {
        if (ci.user_id === userId) return false;
        const ciDate = ci.check_in_date?.split('T')[0];
        return ciDate === dateStr;
      });
      
      days.push({
        day: i + 1,
        date: dateStr,
        myCheckIn,
        opponentCheckIn,
        isToday: dateStr === todayStr,
        isPast: date < todayDate,
        isFuture: date > todayDate,
      });
    }
    
    return days;
  };

  const formatCheckInTime = (createdAt: string) => {
    const date = new Date(createdAt);
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const handleForfeit = async () => {
    if (!duel) return;
    setShowMenu(false);
    
    Alert.alert(
      'Forfeit Duel',
      'Are you sure? This will count as a loss and your opponent wins.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Forfeit',
          style: 'destructive',
          onPress: async () => {
            try {
              const opponentId = duel.creator_id === userId ? duel.opponent_id : duel.creator_id;
              
              const { error: updateError } = await supabase
                .from('duels')
                .update({ 
                  status: 'completed', 
                  winner_id: opponentId,
                  completion_reason: 'forfeit'
                })
                .eq('id', duel.id);

              if (updateError) throw updateError;

              const myUsername = duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username;
              await notifyDuelCompleted(
                opponentId,
                duel.id,
                'You Won! 🏆',
                `${myUsername} forfeited "${duel.habit_name}"`,
                userId
              );

              await supabase
                .from('feed_events')
                .insert({
                  actor_id: userId,
                  event_type: 'duel_completed',
                  duel_id: duel.id,
                  metadata: { completion_reason: 'forfeit', winner_id: opponentId },
                });

              // Check achievements for opponent who won (async)
              checkWinAchievements(opponentId).catch(() => {});
              checkDuelCompletionAchievements(opponentId).catch(() => {});

              haptics.warning();
              Alert.alert('Duel Forfeited', 'Your opponent wins.', [
                { text: 'OK', onPress: () => router.back() }
              ]);
            } catch (error) {
              debugError('Error forfeiting:', error);
              Alert.alert('Error', 'Failed to forfeit duel');
            }
          },
        },
      ]
    );
  };

  const handleRequestTruce = async () => {
    if (!duel || truceLoading) return;
    setShowMenu(false);
    setTruceLoading(true);
    
    try {
      const opponentId = duel.creator_id === userId ? duel.opponent_id : duel.creator_id;

      const { data: existingRequest } = await supabase
        .from('truce_requests')
        .select('id')
        .eq('duel_id', duel.id)
        .eq('requester_id', userId)
        .single();

      if (existingRequest) {
        Alert.alert('Already Requested', 'You already sent a truce request for this duel.');
        return;
      }

      const { data: opponentRequest } = await supabase
        .from('truce_requests')
        .select('id')
        .eq('duel_id', duel.id)
        .eq('requester_id', opponentId)
        .eq('status', 'pending')
        .single();

      if (opponentRequest) {
        await supabase
          .from('truce_requests')
          .update({ status: 'accepted' })
          .eq('id', opponentRequest.id);

        await supabase
          .from('duels')
          .update({ status: 'completed', winner_id: null, completion_reason: 'truce' })
          .eq('id', duel.id);

        await notifyDuelCompleted(
          opponentId,
          duel.id,
          'Truce Accepted 🤝',
          `Both agreed to end "${duel.habit_name}" in a draw`,
          userId
        );

        await supabase
          .from('feed_events')
          .insert({
            actor_id: userId,
            event_type: 'duel_completed',
            duel_id: duel.id,
            metadata: { completion_reason: 'truce', winner_id: null },
          });

        // Check duel completion achievements for both users (async)
        checkDuelCompletionAchievements(userId).catch(() => {});
        checkDuelCompletionAchievements(opponentId).catch(() => {});

        haptics.success();
        Alert.alert('Truce Accepted! 🤝', 'The duel has ended in a draw.', [
          { text: 'OK', onPress: () => router.back() }
        ]);
        return;
      }

      await supabase
        .from('truce_requests')
        .insert({
          duel_id: duel.id,
          requester_id: userId,
        });

      const myUsername = duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username;
      await notifyTruceRequest(opponentId, userId, duel.id, duel.habit_name, myUsername || undefined);

      haptics.success();
      Alert.alert('Truce Requested', 'Your opponent will be notified.');
    } catch (error) {
      debugError('Error requesting truce:', error);
      Alert.alert('Error', 'Failed to request truce');
    } finally {
      setTruceLoading(false);
    }
  };

  const handleAcceptTruce = async () => {
    if (!pendingTruce || !duel) return;
    
    try {
      await supabase
        .from('truce_requests')
        .update({ status: 'accepted' })
        .eq('id', pendingTruce.id);

      await supabase
        .from('duels')
        .update({ status: 'completed', winner_id: null, completion_reason: 'truce' })
        .eq('id', duel.id);

      const myUsername = duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username;
      await notifyDuelCompleted(
        pendingTruce.requester_id,
        duel.id,
        'Truce Accepted 🤝',
        `${myUsername} accepted your truce for "${duel.habit_name}"`,
        userId
      );

      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'duel_completed',
          duel_id: duel.id,
          metadata: { completion_reason: 'truce', winner_id: null },
        });

      // Check duel completion achievements for both users (async)
      checkDuelCompletionAchievements(userId).catch(() => {});
      checkDuelCompletionAchievements(pendingTruce.requester_id).catch(() => {});

      haptics.success();
      Alert.alert('Truce Accepted! 🤝', 'The duel has ended in a draw.');
      router.back();
    } catch (error) {
      debugError('Error accepting truce:', error);
      Alert.alert('Error', 'Failed to accept truce');
    }
  };

  const handleDeclineTruce = async () => {
    if (!pendingTruce) return;
    
    try {
      await supabase
        .from('truce_requests')
        .update({ status: 'declined' })
        .eq('id', pendingTruce.id);

      setPendingTruce(null);
      haptics.light();
    } catch (error) {
      debugError('Error declining truce:', error);
    }
  };

  if (!duel) return null;

  // Show skeleton while loading
  if (loading) {
    return (
      <View style={styles.container}>
        {/* Header Skeleton */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={styles.backButton}>
            <Skeleton width={28} height={28} borderRadius={14} />
          </View>
          <Skeleton width={100} height={18} borderRadius={6} />
          <View style={styles.menuButton}>
            <Skeleton width={24} height={24} borderRadius={12} />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Main Card Skeleton */}
          <View style={styles.duelCard}>
            {/* Header Gradient Skeleton */}
            <View style={[styles.cardHeaderGradient, { backgroundColor: 'rgba(249, 115, 22, 0.08)' }]}>
              <View style={styles.headerRow}>
                <Skeleton width="60%" height={28} borderRadius={8} />
                <Skeleton width={80} height={28} borderRadius={8} />
              </View>
              <View style={styles.metaRow}>
                <Skeleton width={100} height={16} borderRadius={6} />
              </View>
            </View>

            {/* Battle Area Skeleton */}
            <View style={styles.battleArea}>
              {/* Your Section */}
              <View style={[styles.playerRowV5, { backgroundColor: 'rgba(249, 115, 22, 0.03)' }]}>
                <View style={styles.photoContainerV5}>
                  <Skeleton width={140} height={140} borderRadius={20} />
                </View>
                <View style={styles.playerInfoV5}>
                  <Skeleton width={40} height={14} borderRadius={4} style={{ marginBottom: 8 }} />
                  <Skeleton width="80%" height={16} borderRadius={6} style={{ marginBottom: 10 }} />
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <Skeleton key={i} width={30} height={14} borderRadius={4} />
                    ))}
                  </View>
                </View>
              </View>

              {/* VS Badge Skeleton */}
              <View style={[styles.vsDivider, { backgroundColor: 'rgba(249, 115, 22, 0.5)' }]}>
                <Text weight="bold" style={{ color: 'white', fontSize: 14 }}>VS</Text>
              </View>

              {/* Opponent Section */}
              <View style={[styles.playerRowV5, styles.playerRowV5Opponent]}>
                <View style={styles.photoContainerV5}>
                  <Skeleton width={140} height={140} borderRadius={20} />
                </View>
                <View style={styles.playerInfoV5}>
                  <Skeleton width={60} height={14} borderRadius={4} style={{ marginBottom: 8 }} />
                  <Skeleton width="70%" height={16} borderRadius={6} style={{ marginBottom: 10 }} />
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <Skeleton key={i} width={30} height={14} borderRadius={4} />
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Timeline Card Skeleton */}
          <View style={styles.timelineCard}>
            <Skeleton width={100} height={20} borderRadius={6} style={{ marginBottom: 16 }} />
            {[1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={[styles.timelineRow, { borderBottomWidth: 0 }]}>
                <View style={styles.dayInfo}>
                  <Skeleton width={50} height={16} borderRadius={4} />
                </View>
                <View style={styles.timelinePhotos}>
                  <Skeleton width={56} height={56} borderRadius={10} />
                  <Skeleton width={56} height={56} borderRadius={10} />
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  const myCheckIns = checkIns.filter(ci => ci.user_id === userId);
  const opponentId = duel.creator_id === userId ? duel.opponent_id : duel.creator_id;
  const opponentCheckIns = checkIns.filter(ci => ci.user_id === opponentId);
  const opponentProfile = duel.creator_id === userId ? duel.opponent : duel.creator;
  const myProfile = duel.creator_id === userId ? duel.creator : duel.opponent;

  const isWinning = myCheckIns.length > opponentCheckIns.length;
  const isTied = myCheckIns.length === opponentCheckIns.length;
  const myColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';
  
  const diff = myCheckIns.length - opponentCheckIns.length;
  const statusText = isTied ? 'TIED' : isWinning ? `AHEAD +${diff}` : `BEHIND ${diff}`;
  const statusColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';

  // Use local time, not UTC
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hasCheckedInToday = myCheckIns.some(ci => ci.check_in_date?.split('T')[0] === today);
  const opponentCheckedInToday = opponentCheckIns.some(ci => ci.check_in_date?.split('T')[0] === today);
  const myTodayCheckIn = myCheckIns.find(ci => ci.check_in_date?.split('T')[0] === today);
  const opponentTodayCheckIn = opponentCheckIns.find(ci => ci.check_in_date?.split('T')[0] === today);

  const daysLeft = Math.floor(
    (new Date(duel.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  );

  const getTimeRemaining = () => {
    const now = new Date().getTime();
    // end_date is the last day - duel ends at end of that day (midnight)
    const endDate = new Date(duel.end_date);
    endDate.setHours(23, 59, 59, 999);
    const end = endDate.getTime();
    const diffMs = end - now;
    
    if (diffMs <= 0) return { text: 'Ended', urgent: true };
    
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours < 1) {
      return { text: `${minutes}m left`, urgent: true };
    } else if (hours < 24) {
      return { text: `${hours}h ${minutes}m left`, urgent: true };
    } else {
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      return { text: `${days}d left`, urgent: false };
    }
  };

  const timeRemaining = getTimeRemaining();
  const daysList = getDaysList();

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header - minimal for swipe back */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="white" />
        </TouchableOpacity>
        <Text variant="body" weight="semibold">Duel Details</Text>
        <TouchableOpacity onPress={() => setShowMenu(true)} style={styles.menuButton}>
          <Ionicons name="ellipsis-horizontal" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Menu Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity 
          style={styles.menuOverlay} 
          activeOpacity={1} 
          onPress={() => setShowMenu(false)}
        >
          <View style={[styles.menuContainer, { top: insets.top + 60 }]}>
            <TouchableOpacity 
              onPress={handleRequestTruce} 
              style={styles.menuItem}
              disabled={truceLoading}
            >
              {truceLoading ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Ionicons name="flag-outline" size={20} color="white" />
              )}
              <Text variant="body" style={{ opacity: truceLoading ? 0.5 : 1 }}>
                {truceLoading ? 'Requesting...' : 'Request Truce'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleForfeit} style={styles.menuItem}>
              <Ionicons name="close-circle-outline" size={20} color="#FF453A" />
              <Text variant="body" style={{ color: '#FF453A' }}>Forfeit Duel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
        }
      >
        {/* Pending Truce Request */}
        {pendingTruce && (
          <View style={styles.truceCard}>
            <View style={styles.truceHeader}>
              <Ionicons name="flag" size={24} color="#F97316" />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text variant="body" weight="bold">Truce Requested</Text>
                <Text variant="caption" color="secondary">
                  Accept to end the duel in a draw
                </Text>
              </View>
            </View>
            <View style={styles.truceActions}>
              <TouchableOpacity onPress={handleDeclineTruce} style={styles.declineBtn}>
                <Text variant="body" color="secondary">Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAcceptTruce} style={styles.acceptBtn}>
                <Text variant="body" weight="bold" style={{ color: 'white' }}>Accept 🤝</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Main Duel Card - Matches Home Screen V5 Style */}
        <View style={styles.duelCard}>
          <LinearGradient
            colors={['rgba(249, 115, 22, 0.2)', 'rgba(234, 88, 12, 0.08)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.cardHeaderGradient, { borderBottomColor: 'rgba(249, 115, 22, 0.4)' }]}
          >
            <View style={styles.headerRow}>
              <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32, flex: 1 }}>
                {duel.habit_name}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: `${statusColor}25`, borderColor: statusColor }]}>
                <Text weight="bold" style={{ color: statusColor, fontSize: 12 }}>
                  {statusText}
                </Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={16} color={timeRemaining.urgent ? '#EF4444' : '#F97316'} />
                <Text 
                  variant="caption" 
                  weight="medium" 
                  style={{ color: timeRemaining.urgent ? '#EF4444' : '#FB923C', marginLeft: 6 }}
                >
                  {timeRemaining.text}
                </Text>
              </View>
              {duel.wager && (
                <View style={styles.metaItem}>
                  <Ionicons name="trophy" size={16} color="#FFD700" />
                  <Text variant="caption" weight="medium" style={{ color: '#FFD700', marginLeft: 6 }}>
                    {duel.wager}
                  </Text>
                </View>
              )}
            </View>
          </LinearGradient>

          {/* Battle Area with VS Badge */}
          <View style={styles.battleArea}>
            {/* Your Section */}
            <View style={[styles.playerRowV5, { backgroundColor: 'rgba(249, 115, 22, 0.03)' }]}>
              {/* Photo with Score Badge */}
              <View style={styles.photoContainerV5}>
                {hasCheckedInToday && myTodayCheckIn?.photo_url ? (
                  <TouchableOpacity 
                    style={styles.photoBoxV5}
                    onPress={() => {
                      setSelectedPhoto(myTodayCheckIn.photo_url!);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image 
                      source={{ uri: myTodayCheckIn.photo_url }}
                      style={styles.photoImageV5}
                      contentFit="cover"
                      transition={200}
                      cachePolicy="memory-disk"
                    />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity 
                    style={styles.photoBoxV5Empty}
                    onPress={() => setShowPhotoModal(true)}
                  >
                    <Ionicons name="camera" size={28} color="#F97316" />
                    <Text variant="caption" weight="bold" style={{ color: '#F97316', marginTop: 4 }}>
                      Check In
                    </Text>
                    <Text variant="caption" weight="semibold" style={{ color: '#F97316', fontSize: 13, marginTop: 4 }}>
                      {getTimeUntilDeadline()} left
                    </Text>
                  </TouchableOpacity>
                )}
                <View style={[styles.scoreBadge, { backgroundColor: myColor }]}>
                  <Text weight="bold" style={{ color: 'white', fontSize: 18 }}>
                    {myCheckIns.length}
                  </Text>
                </View>
              </View>

              {/* Player Info */}
              <View style={styles.playerInfoV5}>
                <Text variant="caption" weight="semibold" style={{ color: '#F97316', marginBottom: 8, letterSpacing: 1 }}>
                  YOU
                </Text>
                <Text variant="body" weight="medium" style={{ color: 'white', marginBottom: 10 }}>
                  {hasCheckedInToday ? '✓ Done today' : `Check in by midnight`}
                </Text>
                {/* Smart progress bar - segments for short duels, percentage for long */}
                {duel.duration_days <= 14 ? (
                  <View style={styles.segmentedBar}>
                    {Array.from({ length: duel.duration_days }).map((_, idx) => {
                      const isCheckedIn = idx < myCheckIns.length;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.segment,
                            { backgroundColor: isCheckedIn ? myColor : 'rgba(249, 115, 22, 0.15)' }
                          ]}
                        />
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.percentageBarContainer}>
                    <View style={styles.percentageBarBg}>
                      <View 
                        style={[
                          styles.percentageBarFill, 
                          { 
                            width: `${Math.min((myCheckIns.length / duel.duration_days) * 100, 100)}%`,
                            backgroundColor: myColor 
                          }
                        ]} 
                      />
                    </View>
                    <Text variant="caption" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 8 }}>
                      {myCheckIns.length}/{duel.duration_days}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* VS Badge */}
            <View style={styles.vsDivider}>
              <Text weight="bold" style={{ color: 'white', fontSize: 14 }}>VS</Text>
            </View>

            {/* Opponent Section */}
            <View style={[styles.playerRowV5, styles.playerRowV5Opponent]}>
              {/* Photo with Score Badge */}
              <View style={styles.photoContainerV5}>
                {opponentCheckedInToday && opponentTodayCheckIn?.photo_url ? (
                  <TouchableOpacity 
                    style={styles.photoBoxV5}
                    onPress={() => {
                      setSelectedPhoto(opponentTodayCheckIn.photo_url!);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image 
                      source={{ uri: opponentTodayCheckIn.photo_url }}
                      style={styles.photoImageV5}
                      contentFit="cover"
                      transition={200}
                      cachePolicy="memory-disk"
                    />
                  </TouchableOpacity>
                ) : (
                  <View 
                    style={[styles.photoBoxV5Empty, { borderColor: 'rgba(255, 255, 255, 1)' }]}
                  >
                    <Ionicons name="time-outline" size={28} color="rgba(255, 255, 255, 1)" />
                    <Text variant="caption" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginTop: 4 }}>
                      {opponentCheckedInToday ? 'Done' : 'Waiting'}
                    </Text>
                  </View>
                )}
                <View style={[styles.scoreBadge, styles.scoreBadgeOpponent]}>
                  <Text weight="bold" style={{ color: 'white', fontSize: 18 }}>
                    {opponentCheckIns.length}
                  </Text>
                </View>
              </View>

              {/* Player Info */}
              <View style={styles.playerInfoV5}>
                <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 8, letterSpacing: 1 }}>
                  {opponentProfile?.username?.toUpperCase().substring(0, 12) || 'OPPONENT'}
                </Text>
                <Text variant="body" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 10 }}>
                  {opponentCheckedInToday ? '✓ Done today' : 'Waiting for check-in'}
                </Text>
                {/* Smart progress bar */}
                {duel.duration_days <= 14 ? (
                  <View style={styles.segmentedBar}>
                    {Array.from({ length: duel.duration_days }).map((_, idx) => {
                      const isCheckedIn = idx < opponentCheckIns.length;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.segment,
                            { backgroundColor: isCheckedIn ? 'rgba(255, 255, 255, 1)' : 'rgba(255,255,255,0.08)' }
                          ]}
                        />
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.percentageBarContainer}>
                    <View style={styles.percentageBarBg}>
                      <View 
                        style={[
                          styles.percentageBarFill, 
                          { 
                            width: `${Math.min((opponentCheckIns.length / duel.duration_days) * 100, 100)}%`,
                            backgroundColor: 'rgba(255, 255, 255, 1)' 
                          }
                        ]} 
                      />
                    </View>
                    <Text variant="caption" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 8 }}>
                      {opponentCheckIns.length}/{duel.duration_days}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Footer */}
          <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(249, 115, 22, 0.15)', backgroundColor: 'rgba(0,0,0,0.1)', paddingTop: 16 }}>
            {hasCheckedInToday ? (
              <View style={styles.duelCheckedInBox}>
                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
                <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 8 }}>
                  Checked in today
                </Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.checkInButtonInCard}
                onPress={() => setShowPhotoModal(true)}
              >
                <Ionicons name="camera" size={22} color="white" />
                <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 10 }}>
                  Check In Now
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Day-by-Day Timeline */}
        <View style={styles.timelineCard}>
          <Text variant="heading" weight="bold" style={{ marginBottom: 16 }}>
            Day by Day
          </Text>
          
          {daysList.map((day) => (
            <View 
              key={day.day} 
              style={[
                styles.timelineRow,
                day.isToday && styles.timelineRowToday,
              ]}
            >
              {/* Day info */}
              <View style={styles.dayInfo}>
                <Text 
                  variant="body" 
                  weight={day.isToday ? 'bold' : 'medium'}
                  style={{ color: day.isToday ? '#F97316' : day.isFuture ? '#666' : '#fff' }}
                >
                  Day {day.day}
                </Text>
                <Text variant="caption" color="secondary">
                  {(() => {
                    const [y, m, d] = day.date.split('-').map(Number);
                    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  })()}
                </Text>
                {day.isToday && (
                  <View style={styles.todayBadge}>
                    <Text style={styles.todayBadgeText}>TODAY</Text>
                  </View>
                )}
              </View>

              {/* Your check-in */}
              <View style={styles.timelinePhotos}>
                {day.myCheckIn ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedPhoto(day.myCheckIn!.photo_url);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image source={{ uri: day.myCheckIn.photo_url }} style={styles.timelinePhoto} />
                    {day.myCheckIn.created_at && (
                      <Text variant="caption" style={styles.photoTime}>
                        {formatCheckInTime(day.myCheckIn.created_at)}
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <View style={[
                    styles.timelinePhotoEmpty,
                    day.isPast && !day.isToday && styles.missedDay,
                  ]}>
                    {day.isPast && !day.isToday ? (
                      <Ionicons name="close" size={20} color="#EF4444" />
                    ) : day.isToday ? (
                      <Ionicons name="camera" size={20} color="#F97316" />
                    ) : (
                      <Ionicons name="time-outline" size={20} color="#666" />
                    )}
                  </View>
                )}

                {/* Opponent check-in */}
                {day.opponentCheckIn ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedPhoto(day.opponentCheckIn!.photo_url);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image source={{ uri: day.opponentCheckIn.photo_url }} style={styles.timelinePhoto} />
                    {day.opponentCheckIn.created_at && (
                      <Text variant="caption" style={styles.photoTime}>
                        {formatCheckInTime(day.opponentCheckIn.created_at)}
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <View style={[
                    styles.timelinePhotoEmpty,
                    day.isPast && !day.isToday && styles.missedDay,
                  ]}>
                    {day.isPast && !day.isToday ? (
                      <Ionicons name="close" size={20} color="#EF4444" />
                    ) : day.isToday ? (
                      <Ionicons name="time-outline" size={20} color="#666" />
                    ) : (
                      <Ionicons name="time-outline" size={20} color="#666" />
                    )}
                  </View>
                )}
              </View>
            </View>
          ))}

          {/* Legend */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#22C55E' }]} />
              <Text variant="caption" color="secondary">You</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#666' }]} />
              <Text variant="caption" color="secondary">@{opponentProfile?.username}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <PhotoCheckInModal
        visible={showPhotoModal}
        habitName={duel.habit_name}
        onClose={() => setShowPhotoModal(false)}
        onSuccess={handlePhotoSuccess}
        variant="duel"
        requireLivePhoto={duel.require_live_photo || false}
      />

      <CheckInSuccess
        visible={showSuccess}
        streak={currentStreak}
        dayNumber={myCheckIns.length}
        totalDays={duel.duration_days}
        onComplete={() => setShowSuccess(false)}
      />

      <PhotoViewer
        visible={photoViewerVisible}
        photoUrl={selectedPhoto}
        onClose={() => setPhotoViewerVisible(false)}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  truceCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#F97316',
  },
  truceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  truceActions: {
    flexDirection: 'row',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#262626',
    borderRadius: 10,
  },
  acceptBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F97316',
    borderRadius: 10,
  },
  duelCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#F97316',
    marginBottom: 16,
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  cardHeaderGradient: {
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(249, 115, 22, 0.4)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // V5 Battle Area Styles (matching home screen)
  battleArea: {
    position: 'relative',
  },
  playerRowV5: {
    flexDirection: 'row',
    padding: 24,
    gap: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.03)',
  },
  playerRowV5Opponent: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  photoContainerV5: {
    position: 'relative',
    flexShrink: 0,
  },
  photoBoxV5: {
    width: 152,
    height: 152,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 1)',
  },
  photoBoxV5Empty: {
    width: 152,
    height: 152,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  photoImageV5: {
    width: '100%',
    height: '100%',
  },
  scoreBadge: {
    position: 'absolute',
    bottom: -8,
    right: -8,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#1E1E1E',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  scoreBadgeOpponent: {
    backgroundColor: '#666',
    top: -8,
    bottom: 'auto',
    left: -8,
    right: 'auto',
  },
  playerInfoV5: {
    flex: 1,
  },
  vsDivider: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: [{ translateX: -22 }, { translateY: -22 }],
    width: 44,
    height: 44,
    backgroundColor: '#F97316',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#1E1E1E',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  segmentedBar: {
    flexDirection: 'row',
    gap: 3,
    height: 14,
  },
  segment: {
    flex: 1,
    borderRadius: 4,
  },
  percentageBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  percentageBarBg: {
    flex: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 5,
    overflow: 'hidden',
  },
  percentageBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  // Legacy styles kept for compatibility
  playerSection: {
    padding: 20,
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.03)',
  },
  opponentSection: {
    borderTopWidth: 2,
    borderTopColor: 'rgba(249, 115, 22, 0.15)',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  progressArea: {
    flex: 1,
  },
  photoPlaceholder: {
    width: 140,
    height: 140,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(249, 115, 22, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.05)',
  },
  photoBox: {
    width: 140,
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(249, 115, 22, 0.25)',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  checkedInBadge: {
    width: 140,
    height: 140,
    borderRadius: 16,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  waitingBadge: {
    width: 140,
    height: 140,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  deadlineBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    paddingVertical: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 10,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 16,
    borderRadius: 14,
    marginBottom: 20,
  },
  checkInButtonInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 0,
    borderRadius: 12,
  },
  duelCheckedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  timelineCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  timelineRowToday: {
    backgroundColor: 'rgba(139, 92, 246, 0.08)',
    marginHorizontal: -20,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderBottomWidth: 0,
  },
  dayInfo: {
    width: 70,
  },
  todayBadge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  todayBadgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: 'bold',
  },
  timelinePhotos: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  timelinePhoto: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#262626',
  },
  timelinePhotoEmpty: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  missedDay: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  photoTime: {
    color: '#999',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  menuContainer: {
    position: 'absolute',
    right: 20,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 8,
    minWidth: 180,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});

export default function DuelDetailScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <DuelDetailScreen />
    </ScreenErrorBoundary>
  );
}