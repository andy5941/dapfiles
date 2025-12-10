import { View, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { useState, useEffect, useCallback } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import Text from '../../components/Text';
import PhotoViewer from '../../components/PhotoViewer';
import PhotoCheckInModal from '../../components/PhotoCheckInModal';
import { Skeleton } from '../../components/Skeleton';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';
import { debugLog, debugError } from '../../lib/debug';
import { notifyBattleCheckIn } from '../../lib/notificationService';

const SCREEN_WIDTH = Dimensions.get('window').width;

type Participant = {
  id: string;
  user_id: string;
  username: string;
  avatar_url?: string;
  check_ins: number;
  has_checked_in_today: boolean;
  today_photo_url?: string;
};

type Battle = {
  id: string;
  habit_name: string;
  wager?: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  status: string;
  created_at: string;
  participants: Participant[];
};

type CheckIn = {
  id: string;
  user_id: string;
  photo_url: string;
  caption?: string;
  check_in_date: string;
  created_at: string;
  username?: string;
  avatar_url?: string;
};

function BattleDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  
  const [battle, setBattle] = useState<Battle | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const loadBattle = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Pass local date to avoid timezone mismatch with CURRENT_DATE
      const nowLocal = new Date();
      const localDate = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

      // Fetch battle with participant data using RPC function
      const { data: battleData, error: battleError } = await supabase
        .rpc('get_battle_stats', { p_battle_id: id, p_user_id: user.id, p_today: localDate });

      if (battleError) throw battleError;
      
      if (battleData && battleData.length > 0) {
        const b = battleData[0];
        setBattle({
          id: b.battle_id,
          habit_name: b.habit_name,
          wager: b.wager,
          start_date: b.start_date,
          end_date: b.end_date,
          duration_days: b.duration_days,
          status: b.status,
          created_at: new Date().toISOString(),
          participants: (b.participants || []).map((p: any) => ({
            id: p.user_id,
            user_id: p.user_id,
            username: p.username,
            avatar_url: p.avatar_url,
            check_ins: p.check_ins || 0,
            has_checked_in_today: p.has_checked_in_today || false,
            today_photo_url: p.today_photo_url,
          })),
        });
      }

      // Fetch all check-ins for the battle
      const { data: checkInsData, error: checkInsError } = await supabase
        .from('battle_check_ins')
        .select(`
          *,
          profile:profiles(username, avatar_url)
        `)
        .eq('battle_id', id)
        .order('created_at', { ascending: false });

      if (checkInsError) throw checkInsError;
      
      const formattedCheckIns = (checkInsData || []).map((ci: any) => ({
        ...ci,
        username: ci.profile?.username,
        avatar_url: ci.profile?.avatar_url,
      }));
      
      setCheckIns(formattedCheckIns);
    } catch (error) {
      debugError('Error loading battle:', error);
      Alert.alert('Error', 'Failed to load battle details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBattle();
  }, [id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBattle();
    setRefreshing(false);
  }, [id]);

  const handleCheckInSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!battle || !userId) return;

    // Compute today's date at check-in time, not render time
    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

    try {
      const { data: checkInData, error } = await supabase
        .from('battle_check_ins')
        .insert({
          battle_id: battle.id,
          user_id: userId,
          photo_url: photoUrl,
          caption: caption || null,
          check_in_date: today,
        })
        .select()
        .single();

      if (error) throw error;

      // Create feed event for the check-in
      if (checkInData) {
        await supabase
          .from('feed_events')
          .insert({
            actor_id: userId,
            event_type: 'battle_check_in',
            battle_id: battle.id,
            battle_check_in_id: checkInData.id,
          });
      }

      // Notify other participants
      const otherParticipantIds = battle.participants
        .filter(p => p.user_id !== userId)
        .map(p => p.user_id);
      if (otherParticipantIds.length > 0) {
        notifyBattleCheckIn(battle.id, userId, otherParticipantIds, undefined, battle.habit_name);
      }

      haptics.success();
      setShowPhotoModal(false);
      loadBattle();
    } catch (error) {
      debugError('Error saving check-in:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to save check-in. Please try again.');
    }
  };

  const getTimeRemaining = (endDate: string) => {
    const now = new Date().getTime();
    const endDateObj = new Date(endDate);
    endDateObj.setHours(23, 59, 59, 999);
    const end = endDateObj.getTime();
    const diff = end - now;
    
    if (diff <= 0) return { text: 'Ended', urgent: true };
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours < 1) return { text: `${minutes}m left`, urgent: true };
    if (hours < 24) return { text: `${hours}h ${minutes}m left`, urgent: true };
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return { text: `${days}d left`, urgent: false };
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={styles.backButton}>
            <Skeleton width={24} height={24} borderRadius={12} />
          </View>
        </View>
        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          <View style={styles.mainCard}>
            <View style={{ padding: 20 }}>
              <Skeleton width="60%" height={28} borderRadius={8} style={{ marginBottom: 8 }} />
              <Skeleton width="40%" height={16} borderRadius={6} style={{ marginBottom: 24 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 24 }}>
                {[1, 2, 3].map((i) => (
                  <View key={i} style={{ alignItems: 'center' }}>
                    <Skeleton width={80} height={80} borderRadius={16} />
                    <Skeleton width={60} height={40} borderRadius={8} style={{ marginTop: 8 }} />
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // Handle case where battle wasn't found
  if (!battle || battle.participants.length < 3) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
          <Ionicons name="alert-circle-outline" size={64} color="rgba(249, 115, 22, 0.5)" />
          <Text variant="heading" weight="semibold" style={{ marginTop: 16, textAlign: 'center' }}>
            Battle Not Found
          </Text>
          <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
            This battle may have been deleted or you don't have access to it.
          </Text>
          <TouchableOpacity 
            style={{ marginTop: 24, backgroundColor: '#F97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
            onPress={() => router.back()}
          >
            <Text variant="body" weight="bold" style={{ color: 'white' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Sort participants by check-ins
  const sorted = [...battle.participants].sort((a, b) => b.check_ins - a.check_ins);
  const totalDays = battle.duration_days || 7;
  
  const you = battle.participants.find(p => p.user_id === userId);
  const hasCheckedInToday = you?.has_checked_in_today || false;
  const checkedInCount = battle.participants.filter(p => p.has_checked_in_today).length;
  const timeRemaining = getTimeRemaining(battle.end_date);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.headerAction}>
          <Ionicons name="ellipsis-horizontal" size={24} color="#666" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F97316"
          />
        }
      >
        {/* Main Card */}
        <View style={styles.mainCard}>
          {/* Header */}
          <LinearGradient
            colors={['rgba(249, 115, 22, 0.2)', 'rgba(234, 88, 12, 0.08)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardHeader}
          >
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <View style={styles.tripleThreatBadge}>
                    <Text weight="bold" style={{ color: '#F97316', fontSize: 10 }}>TRIPLE THREAT</Text>
                  </View>
                </View>
                <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32 }}>
                  {battle.habit_name}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="caption" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  {checkedInCount}/3 today
                </Text>
                {hasCheckedInToday && (
                  <View style={styles.checkedBadge}>
                    <Ionicons name="checkmark" size={14} color="#22C55E" />
                  </View>
                )}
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
              {battle.wager && (
                <View style={styles.metaItem}>
                  <Ionicons name="trophy" size={16} color="#FFD700" />
                  <Text variant="caption" weight="medium" style={{ color: '#FFD700', marginLeft: 6 }}>
                    {battle.wager}
                  </Text>
                </View>
              )}
            </View>
          </LinearGradient>

          {/* Leaderboard */}
          <View style={styles.leaderboardContainer}>
            {sorted.map((participant, rank) => {
              const colors = ['#FFD700', '#A0A0A0', '#CD7F32'];
              const medals = ['🥇', '🥈', '🥉'];
              const color = colors[rank];
              const medal = medals[rank];
              const isYou = participant.user_id === userId;
              const hasPhoto = participant.has_checked_in_today && participant.today_photo_url;
              
              return (
                <View 
                  key={participant.user_id}
                  style={[
                    styles.leaderboardRow,
                    isYou && styles.leaderboardRowYou,
                  ]}
                >
                  {/* Rank Medal */}
                  <View style={[styles.medalContainer, { backgroundColor: `${color}22` }]}>
                    <Text style={{ fontSize: 14 }}>{medal}</Text>
                  </View>
                  
                  {/* Photo */}
                  <TouchableOpacity
                    style={[
                      styles.leaderboardPhoto,
                      { 
                        borderColor: hasPhoto ? '#22C55E' : 'rgba(255,255,255,0.2)',
                        borderStyle: hasPhoto ? 'solid' : 'dashed',
                      }
                    ]}
                    onPress={() => {
                      if (hasPhoto) {
                        setSelectedPhoto(participant.today_photo_url!);
                        setPhotoViewerVisible(true);
                      }
                    }}
                    disabled={!hasPhoto}
                  >
                    {hasPhoto ? (
                      <View style={{ flex: 1 }}>
                        <Image 
                          source={{ uri: participant.today_photo_url }}
                          style={{ width: '100%', height: '100%' }}
                          contentFit="cover"
                          transition={200}
                          cachePolicy="memory-disk"
                        />
                        <View style={styles.photoCheckBadge}>
                          <Ionicons name="checkmark" size={12} color="white" />
                        </View>
                      </View>
                    ) : (
                      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="time-outline" size={32} color="#666" />
                      </View>
                    )}
                  </TouchableOpacity>
                  
                  {/* Info */}
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text 
                        weight={isYou ? 'bold' : 'medium'} 
                        style={{ color: '#fff', fontSize: 15 }}
                        numberOfLines={1}
                      >
                        {participant.username}
                      </Text>
                      {isYou && (
                        <View style={styles.youBadgeInline}>
                          <Text weight="bold" style={{ color: 'white', fontSize: 9 }}>YOU</Text>
                        </View>
                      )}
                    </View>
                    
                    {/* Progress Bar */}
                    <View style={styles.progressBarBg}>
                      <View style={[
                        styles.progressBarFill,
                        { 
                          width: `${Math.min((participant.check_ins / totalDays) * 100, 100)}%`,
                          backgroundColor: color,
                        }
                      ]} />
                    </View>
                  </View>
                  
                  {/* Score */}
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text weight="bold" style={{ color: color, fontSize: 24 }}>
                      {participant.check_ins}/{totalDays}
                    </Text>
                    <Text variant="caption" style={{ color: '#666', fontSize: 10 }}>
                      days
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Stats Section */}
          <View style={styles.statsSection}>
            <View style={styles.statItem}>
              <Text variant="caption" color="secondary">Started</Text>
              <Text variant="body" weight="semibold">
                {battle.start_date ? new Date(battle.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '-'}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text variant="caption" color="secondary">Ends</Text>
              <Text variant="body" weight="semibold">
                {battle.end_date ? new Date(battle.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '-'}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text variant="caption" color="secondary">Duration</Text>
              <Text variant="body" weight="semibold">{battle.duration_days} days</Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.cardFooter}>
            {hasCheckedInToday ? (
              <View style={styles.checkedInBox}>
                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
                <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 8 }}>
                  Checked in today
                </Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.checkInButton}
                onPress={() => setShowPhotoModal(true)}
              >
                <Ionicons name="camera" size={18} color="white" />
                <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
                  Check In Now
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Photo Diary */}
        <View style={styles.diarySection}>
          <Text variant="heading" weight="bold" style={{ marginBottom: 16 }}>
            Check-In Photos
          </Text>
          
          {checkIns.length === 0 ? (
            <View style={styles.emptyDiary}>
              <Ionicons name="images-outline" size={48} color="rgba(249, 115, 22, 0.3)" />
              <Text variant="body" color="secondary" style={{ marginTop: 12, textAlign: 'center' }}>
                Check-in photos from all participants will appear here
              </Text>
            </View>
          ) : (
            <View style={styles.photoGrid}>
              {checkIns.map((checkIn) => (
                <TouchableOpacity
                  key={checkIn.id}
                  style={styles.diaryPhoto}
                  onPress={() => {
                    setSelectedPhoto(checkIn.photo_url);
                    setPhotoViewerVisible(true);
                  }}
                >
                  <Image 
                    source={{ uri: checkIn.photo_url }}
                    style={styles.diaryPhotoImage}
                    contentFit="cover"
                    transition={200}
                  />
                  <View style={styles.diaryPhotoOverlay}>
                    <Text variant="caption" weight="semibold" style={{ color: 'white', fontSize: 10 }}>
                      @{checkIn.username}
                    </Text>
                    <Text variant="caption" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9 }}>
                      {new Date(checkIn.check_in_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modals */}
      <PhotoCheckInModal
        visible={showPhotoModal}
        onClose={() => setShowPhotoModal(false)}
        onSuccess={handleCheckInSuccess}
        habitName={battle.habit_name}
        variant="duel"
      />

      <PhotoViewer
        visible={photoViewerVisible}
        photoUrl={selectedPhoto || ''}
        onClose={() => {
          setPhotoViewerVisible(false);
          setSelectedPhoto(null);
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  mainCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#F97316',
  },
  cardHeader: {
    padding: 20,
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
  checkedBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tripleThreatBadge: {
    backgroundColor: 'rgba(249, 115, 22, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.5)',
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
  leaderboardContainer: {
    padding: 16,
    gap: 10,
  },
  leaderboardRow: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaderboardRowYou: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(249, 115, 22, 0.5)',
  },
  medalContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderboardPhoto: {
    width: 80,
    height: 80,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#2A2A2A',
    borderWidth: 2,
  },
  photoCheckBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#22C55E',
    borderRadius: 10,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youBadgeInline: {
    backgroundColor: '#F97316',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  youBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#F97316',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(249, 115, 22, 0.15)',
    backgroundColor: 'rgba(0,0,0,0.1)',
    padding: 16,
  },
  statsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  checkedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 14,
    borderRadius: 12,
  },
  diarySection: {
    marginTop: 24,
  },
  emptyDiary: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.2)',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  diaryPhoto: {
    width: (SCREEN_WIDTH - 48) / 3,
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1A1A1A',
  },
  diaryPhotoImage: {
    width: '100%',
    height: '100%',
  },
  diaryPhotoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
});

export default function BattleDetailScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <BattleDetailScreen />
    </ScreenErrorBoundary>
  );
}