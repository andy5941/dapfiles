import { View, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl, Modal, Dimensions, ActivityIndicator } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { Image } from 'expo-image';
import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase, Duel, CheckIn } from '../../lib/supabase';
import { performOptimisticCheckIn } from '../../lib/optimisticCheckIn';
import { checkWinAchievements } from '../../lib/achievements';
import { useTheme } from '../../lib/ThemeContext';
import Text from '../../components/Text';
import PhotoCheckInModal from '../../components/PhotoCheckInModal';
import PhotoViewer from '../../components/PhotoViewer';
import CheckInSuccess from '../../components/CheckInSuccess';
import { Skeleton } from '../../components/Skeleton';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { haptics } from '../../lib/haptics';

const SCREEN_WIDTH = Dimensions.get('window').width;

// Retro arcade color palette - Orange theme for Duels
const COLORS = {
  primary: '#F97316',
  primaryDark: '#EA580C',
  border: '#C2410C',
  success: '#22C55E',
  warning: '#EAB308',
  danger: '#EF4444',
  display: '#000000',
  displayBorder: '#333333',
  background: '#111111',
  cardBg: '#1a1a1a',
};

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
    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    
    const mostRecent = sortedDates[0];
    if (!mostRecent) return 0;
    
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
    
    const parseToLocalDateStr = (dateValue: string | null | undefined): string | null => {
      if (!dateValue) return null;
      const dateOnly = dateValue.split('T')[0];
      const [y, m, d] = dateOnly.split('-').map(Number);
      if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    };
    
    let startDateStr = parseToLocalDateStr(duel.start_date);
    if (!startDateStr && duel.end_date) {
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
    
    const [startYear, startMonth, startDay] = startDateStr.split('-').map(Number);
    const startDate = new Date(startYear, startMonth - 1, startDay);
    
    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const todayDate = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
    
    for (let i = 0; i < duel.duration_days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      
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

  const formatCheckInTime = (createdAt: string | undefined) => {
    if (!createdAt) return null;
    const date = new Date(createdAt);
    if (isNaN(date.getTime())) return null;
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

              await supabase
                .from('notifications')
                .insert({
                  recipient_id: opponentId,
                  sender_id: userId,
                  type: 'duel_completed',
                  title: 'You Won! 🏆',
                  body: `${duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username} forfeited "${duel.habit_name}"`,
                  data: { duel_id: duel.id },
                });

              await supabase
                .from('feed_events')
                .insert({
                  actor_id: userId,
                  event_type: 'duel_completed',
                  duel_id: duel.id,
                  metadata: { completion_reason: 'forfeit', winner_id: opponentId },
                });

              checkWinAchievements(opponentId).catch(() => {});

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

        await supabase
          .from('notifications')
          .insert({
            recipient_id: opponentId,
            sender_id: userId,
            type: 'duel_completed',
            title: 'Truce Accepted 🤝',
            body: `Both agreed to end "${duel.habit_name}" in a draw`,
            data: { duel_id: duel.id },
          });

        await supabase
          .from('feed_events')
          .insert({
            actor_id: userId,
            event_type: 'duel_completed',
            duel_id: duel.id,
            metadata: { completion_reason: 'truce', winner_id: null },
          });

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

      await supabase
        .from('notifications')
        .insert({
          recipient_id: opponentId,
          sender_id: userId,
          type: 'truce_request',
          title: 'Truce Requested 🤝',
          body: `${duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username} wants to end "${duel.habit_name}" in a draw`,
          data: { duel_id: duel.id },
        });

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

      await supabase
        .from('notifications')
        .insert({
          recipient_id: pendingTruce.requester_id,
          sender_id: userId,
          type: 'duel_completed',
          title: 'Truce Accepted 🤝',
          body: `${duel.creator_id === userId ? duel.creator?.username : duel.opponent?.username} accepted your truce for "${duel.habit_name}"`,
          data: { duel_id: duel.id },
        });

      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'duel_completed',
          duel_id: duel.id,
          metadata: { completion_reason: 'truce', winner_id: null },
        });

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
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>⚔️ DUEL</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={{ padding: 20 }}>
          <Skeleton width="100%" height={400} borderRadius={16} />
          <View style={{ height: 20 }} />
          <Skeleton width="100%" height={200} borderRadius={16} />
        </View>
      </View>
    );
  }

  const isCreator = duel.creator_id === userId;
  const opponent = isCreator ? duel.opponent : duel.creator;
  const opponentProfile = opponent;

  const myCheckIns = checkIns.filter(ci => ci.user_id === userId);
  const opponentCheckIns = checkIns.filter(ci => ci.user_id !== userId);

  const isWinning = myCheckIns.length > opponentCheckIns.length;
  const isTied = myCheckIns.length === opponentCheckIns.length;
  const isLosing = myCheckIns.length < opponentCheckIns.length;

  const statusText = isTied ? 'TIED' : isWinning ? 'WINNING' : 'LOSING';
  const statusColor = isWinning ? COLORS.success : isTied ? COLORS.warning : COLORS.danger;

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hasCheckedInToday = myCheckIns.some(ci => ci.check_in_date?.split('T')[0] === today);
  const opponentCheckedInToday = opponentCheckIns.some(ci => ci.check_in_date?.split('T')[0] === today);
  const myTodayCheckIn = myCheckIns.find(ci => ci.check_in_date?.split('T')[0] === today);
  const opponentTodayCheckIn = opponentCheckIns.find(ci => ci.check_in_date?.split('T')[0] === today);

  const getTimeRemaining = () => {
    const now = new Date().getTime();
    const endDate = new Date(duel.end_date);
    endDate.setHours(23, 59, 59, 999);
    const end = endDate.getTime();
    const diffMs = end - now;
    
    if (diffMs <= 0) return { text: 'ENDED', urgent: true };
    
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours < 1) {
      return { text: `${minutes}M LEFT`, urgent: true };
    } else if (hours < 24) {
      return { text: `${hours}H ${minutes}M LEFT`, urgent: true };
    } else {
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      return { text: `${days}D LEFT`, urgent: false };
    }
  };

  const timeRemaining = getTimeRemaining();
  const daysList = getDaysList();

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>⚔️ DUEL</Text>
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
              <Text style={styles.menuItemText}>
                {truceLoading ? 'REQUESTING...' : 'REQUEST TRUCE'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleForfeit} style={styles.menuItem}>
              <Ionicons name="close-circle-outline" size={20} color={COLORS.danger} />
              <Text style={[styles.menuItemText, { color: COLORS.danger }]}>FORFEIT DUEL</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} colors={[COLORS.primary]} />
        }
      >
        {/* Pending Truce Request */}
        {pendingTruce && (
          <View style={styles.truceCard}>
            <View style={styles.truceHeader}>
              <Ionicons name="flag" size={24} color={COLORS.primary} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.truceTitle}>TRUCE REQUESTED</Text>
                <Text style={styles.truceSubtitle}>Accept to end the duel in a draw</Text>
              </View>
            </View>
            <View style={styles.truceActions}>
              <TouchableOpacity onPress={handleDeclineTruce} style={styles.declineBtn}>
                <Text style={styles.declineBtnText}>DECLINE</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAcceptTruce} style={styles.acceptBtn}>
                <Text style={styles.acceptBtnText}>ACCEPT 🤝</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Main Duel Card - Retro Style */}
        <View style={styles.duelCard}>
          {/* Card Header */}
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryDark]}
            style={styles.cardHeader}
          >
            <View style={styles.cardHeaderTop}>
              <View style={styles.cardHeaderLeft}>
                <Text style={styles.cardBadge}>⚔️ DUEL</Text>
                <Text style={styles.habitName} numberOfLines={2}>
                  {duel.habit_name}
                </Text>
              </View>
              <View style={[styles.statusBadge, { 
                backgroundColor: `${statusColor}30`, 
                borderColor: `${statusColor}80` 
              }]}>
                <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                  {statusText}
                </Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, timeRemaining.urgent && { color: '#FEE2E2' }]}>
                ⏱️ {timeRemaining.text}
              </Text>
              {duel.wager && (
                <Text style={styles.metaText}>🏆 {duel.wager.toUpperCase()}</Text>
              )}
            </View>
          </LinearGradient>

          {/* Display Area */}
          <View style={styles.display}>
            {/* Hero Photo - Your photo */}
            <View style={styles.heroPhotoContainer}>
              {hasCheckedInToday && myTodayCheckIn?.photo_url ? (
                <TouchableOpacity 
                  style={[styles.heroPhoto, styles.heroPhotoChecked]}
                  onPress={() => {
                    setSelectedPhoto(myTodayCheckIn.photo_url!);
                    setPhotoViewerVisible(true);
                  }}
                >
                  <Image 
                    source={{ uri: myTodayCheckIn.photo_url }}
                    style={styles.heroPhotoImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                  <View style={styles.heroLabel}>
                    <Text style={styles.heroLabelText}>P1: YOU</Text>
                  </View>
                  <View style={styles.heroCheck}>
                    <Text style={styles.heroCheckText}>✓</Text>
                  </View>
                  {formatCheckInTime(myTodayCheckIn?.created_at) && (
                    <View style={styles.heroTime}>
                      <Text style={styles.heroTimeText}>
                        ✓ {formatCheckInTime(myTodayCheckIn?.created_at)}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.heroPhotoEmpty}
                  onPress={() => setShowPhotoModal(true)}
                >
                  <View style={styles.heroLabel}>
                    <Text style={styles.heroLabelText}>P1: YOU</Text>
                  </View>
                  <View style={styles.heroEmptyContent}>
                    <Ionicons name="camera" size={48} color={COLORS.primary} />
                    <Text style={styles.heroEmptyText}>TAP TO CHECK IN</Text>
                    <Text style={styles.heroEmptySubtext}>{getTimeUntilDeadline()} left today</Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {/* Opponent Bar */}
            <View style={styles.opponentBar}>
              <TouchableOpacity 
                style={[
                  styles.opponentPhoto,
                  opponentCheckedInToday && styles.opponentPhotoChecked
                ]}
                onPress={() => {
                  if (opponentCheckedInToday && opponentTodayCheckIn?.photo_url) {
                    setSelectedPhoto(opponentTodayCheckIn.photo_url);
                    setPhotoViewerVisible(true);
                  }
                }}
              >
                {opponentCheckedInToday && opponentTodayCheckIn?.photo_url ? (
                  <>
                    <Image 
                      source={{ uri: opponentTodayCheckIn.photo_url }}
                      style={styles.opponentPhotoImage}
                      contentFit="cover"
                      transition={200}
                      cachePolicy="memory-disk"
                    />
                    <View style={styles.opponentPhotoCheck}>
                      <Text style={styles.opponentPhotoCheckText}>✓</Text>
                    </View>
                  </>
                ) : (
                  <Text style={styles.opponentPhotoPlaceholder}>❓</Text>
                )}
              </TouchableOpacity>

              {/* Opponent Info */}
              <View style={styles.opponentInfo}>
                <Text style={styles.opponentName}>
                  VS {opponentProfile?.username?.toUpperCase() || 'OPPONENT'}
                </Text>
                <Text style={[
                  styles.statusMessage,
                  opponentCheckedInToday ? { color: COLORS.success } : { color: '#666' }
                ]}>
                  {opponentCheckedInToday ? '✓ Checked in' : 'Waiting...'}
                </Text>
              </View>

              {/* Score Display */}
              <View style={styles.scoreDisplay}>
                <View style={styles.scoreBig}>
                  <Text style={[styles.scoreNum, { color: isWinning ? COLORS.success : isTied ? COLORS.warning : '#fff' }]}>
                    {myCheckIns.length}
                  </Text>
                  <Text style={styles.scoreDivider}>-</Text>
                  <Text style={[styles.scoreNum, { color: isLosing ? COLORS.success : isTied ? COLORS.warning : '#fff' }]}>
                    {opponentCheckIns.length}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Card Footer */}
          <View style={styles.cardFooter}>
            {hasCheckedInToday ? (
              <View style={styles.checkedInBox}>
                <Text style={styles.checkedInText}>✓ CHECKED IN TODAY</Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.checkInButton}
                onPress={() => setShowPhotoModal(true)}
              >
                <Ionicons name="camera" size={20} color="white" />
                <Text style={styles.checkInButtonText}>CHECK IN</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Day-by-Day Timeline */}
        <View style={styles.timelineCard}>
          <Text style={styles.timelineTitle}>DAY BY DAY</Text>
          
          {daysList.map((day) => (
            <View 
              key={day.day} 
              style={[
                styles.timelineRow,
                day.isToday && styles.timelineRowToday,
              ]}
            >
              <View style={styles.dayInfo}>
                <Text style={[
                  styles.dayNumber,
                  day.isToday && { color: COLORS.primary },
                  day.isFuture && { color: '#666' }
                ]}>
                  DAY {day.day}
                </Text>
                <Text style={styles.dayDate}>
                  {(() => {
                    const [y, m, d] = day.date.split('-').map(Number);
                    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
                  })()}
                </Text>
                {day.isToday && (
                  <View style={styles.todayBadge}>
                    <Text style={styles.todayBadgeText}>TODAY</Text>
                  </View>
                )}
              </View>

              <View style={styles.timelinePhotos}>
                {day.myCheckIn ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedPhoto(day.myCheckIn!.photo_url);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image source={{ uri: day.myCheckIn.photo_url }} style={styles.timelinePhoto} />
                    {formatCheckInTime(day.myCheckIn.created_at) && (
                      <Text style={styles.photoTime}>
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
                      <Ionicons name="close" size={20} color={COLORS.danger} />
                    ) : day.isToday ? (
                      <Ionicons name="camera" size={20} color={COLORS.primary} />
                    ) : (
                      <Ionicons name="time-outline" size={20} color="#666" />
                    )}
                  </View>
                )}

                {day.opponentCheckIn ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedPhoto(day.opponentCheckIn!.photo_url);
                      setPhotoViewerVisible(true);
                    }}
                  >
                    <Image source={{ uri: day.opponentCheckIn.photo_url }} style={styles.timelinePhoto} />
                    {formatCheckInTime(day.opponentCheckIn.created_at) && (
                      <Text style={styles.photoTime}>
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
                      <Ionicons name="close" size={20} color={COLORS.danger} />
                    ) : (
                      <Ionicons name="time-outline" size={20} color="#666" />
                    )}
                  </View>
                )}
              </View>
            </View>
          ))}

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>YOU</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#666' }]} />
              <Text style={styles.legendText}>@{opponentProfile?.username?.toUpperCase()}</Text>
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
    backgroundColor: COLORS.background,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.displayBorder,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 2,
  },
  menuButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Content
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  
  // Menu
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  menuContainer: {
    position: 'absolute',
    right: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 8,
    minWidth: 180,
    borderWidth: 2,
    borderColor: COLORS.displayBorder,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  menuItemText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 1,
  },
  
  // Truce Card
  truceCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  truceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  truceTitle: {
    fontFamily: 'Courier',
    fontSize: 14,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 1,
  },
  truceSubtitle: {
    fontFamily: 'Courier',
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },
  truceActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  declineBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: COLORS.displayBorder,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#444',
  },
  declineBtnText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: '#888',
    letterSpacing: 1,
  },
  acceptBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  acceptBtnText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 1,
  },
  
  // Duel Card
  duelCard: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: COLORS.primary,
    overflow: 'hidden',
    marginBottom: 16,
  },
  cardHeader: {
    padding: 16,
    borderBottomWidth: 4,
    borderBottomColor: COLORS.border,
  },
  cardHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardHeaderLeft: {
    flex: 1,
    marginRight: 12,
  },
  cardBadge: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 2,
    marginBottom: 4,
  },
  habitName: {
    fontFamily: 'Courier',
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  metaText: {
    fontFamily: 'Courier',
    fontSize: 11,
    color: 'rgba(255,255,255,0.85)',
  },
  
  // Display
  display: {
    backgroundColor: COLORS.display,
    margin: 12,
    borderWidth: 3,
    borderColor: COLORS.displayBorder,
    borderRadius: 8,
    overflow: 'hidden',
  },
  
  // Hero Photo
  heroPhotoContainer: {
    aspectRatio: 1,
  },
  heroPhoto: {
    flex: 1,
    backgroundColor: '#222',
    position: 'relative',
  },
  heroPhotoChecked: {
    borderBottomWidth: 3,
    borderBottomColor: COLORS.success,
  },
  heroPhotoEmpty: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    position: 'relative',
  },
  heroPhotoImage: {
    width: '100%',
    height: '100%',
  },
  heroLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  heroLabelText: {
    fontFamily: 'Courier',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  heroCheck: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    backgroundColor: COLORS.success,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCheckText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '700',
  },
  heroTime: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  heroTimeText: {
    fontFamily: 'Courier',
    fontSize: 11,
    color: COLORS.success,
  },
  heroEmptyContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmptyText: {
    fontFamily: 'Courier',
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 12,
    letterSpacing: 1,
  },
  heroEmptySubtext: {
    fontFamily: 'Courier',
    fontSize: 11,
    color: '#888',
    marginTop: 4,
  },
  
  // Opponent Bar - Compact Inline
  opponentBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderTopWidth: 2,
    borderTopColor: COLORS.displayBorder,
    padding: 12,
    gap: 12,
  },
  opponentPhoto: {
    width: 60,
    height: 60,
    backgroundColor: '#222',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.displayBorder,
    position: 'relative',
    overflow: 'hidden',
  },
  opponentPhotoChecked: {
    borderColor: COLORS.success,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  opponentPhotoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 7,
  },
  opponentPhotoPlaceholder: {
    fontSize: 24,
    opacity: 0.3,
  },
  opponentPhotoCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    backgroundColor: COLORS.success,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opponentPhotoCheckText: {
    color: 'white',
    fontSize: 9,
    fontWeight: '700',
  },

  // Opponent Info
  opponentInfo: {
    flex: 1,
  },
  opponentName: {
    fontFamily: 'Courier',
    fontSize: 11,
    fontWeight: '700',
    color: '#888',
    letterSpacing: 1,
    marginBottom: 4,
  },
  statusMessage: {
    fontFamily: 'Courier',
    fontSize: 10,
    letterSpacing: 0.5,
  },

  // Score Display
  scoreDisplay: {
    alignItems: 'flex-end',
  },
  scoreBig: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreNum: {
    fontFamily: 'Courier',
    fontSize: 24,
    fontWeight: '700',
  },
  scoreDivider: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    marginHorizontal: 6,
  },
  
  // Card Footer
  cardFooter: {
    padding: 12,
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 2,
    borderTopColor: COLORS.displayBorder,
  },
  checkedInBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 8,
  },
  checkedInText: {
    fontFamily: 'Courier',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.success,
    letterSpacing: 1,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 8,
  },
  checkInButtonText: {
    fontFamily: 'Courier',
    fontSize: 14,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 2,
  },
  
  // Timeline
  timelineCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.displayBorder,
  },
  timelineTitle: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    marginBottom: 16,
    letterSpacing: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  timelineRowToday: {
    backgroundColor: 'rgba(249, 115, 22, 0.08)',
    marginHorizontal: -20,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderBottomWidth: 0,
  },
  dayInfo: {
    width: 80,
  },
  dayNumber: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: 'white',
  },
  dayDate: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: '#888',
    marginTop: 2,
  },
  todayBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  todayBadgeText: {
    fontFamily: 'Courier',
    fontSize: 8,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 1,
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
    borderRadius: 8,
    backgroundColor: '#262626',
  },
  timelinePhotoEmpty: {
    width: 56,
    height: 56,
    borderRadius: 8,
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
    fontFamily: 'Courier',
    fontSize: 9,
    color: '#888',
    textAlign: 'center',
    marginTop: 4,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: '#888',
  },
});

export default function DuelDetailScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <DuelDetailScreen />
    </ScreenErrorBoundary>
  );
}