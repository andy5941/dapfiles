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

const SCREEN_WIDTH = Dimensions.get('window').width;

type Challenge = {
  id: string;
  user_id: string;
  habit_name: string;
  stakes: string | null;
  start_date: string;
  current_streak: number;
  best_streak: number;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
};

type CheckIn = {
  id: string;
  photo_url: string;
  caption: string | null;
  check_in_date: string;
  created_at: string;
};

function ChallengeDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const loadChallenge = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data: challengeData, error: challengeError } = await supabase
        .from('challenges')
        .select('*')
        .eq('id', id)
        .single();

      if (challengeError) throw challengeError;
      setChallenge(challengeData);

      const { data: checkInsData, error: checkInsError } = await supabase
        .from('challenge_check_ins')
        .select('*')
        .eq('challenge_id', id)
        .order('check_in_date', { ascending: false });

      if (checkInsError) throw checkInsError;
      setCheckIns(checkInsData || []);
    } catch (error) {
      debugError('Error loading challenge:', error);
      Alert.alert('Error', 'Failed to load challenge');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChallenge();
  }, [id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadChallenge();
    setRefreshing(false);
  }, [id]);

  // Use local time, not UTC
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hasCheckedInToday = checkIns.some(ci => ci.check_in_date === today);
  const todayCheckIn = checkIns.find(ci => ci.check_in_date === today);
  
  // Check if challenge has started (today >= start_date)
  const challengeHasStarted = challenge ? today >= challenge.start_date : false;
  const startsInFuture = challenge ? today < challenge.start_date : false;

  const handleCheckInSuccess = async (photoUrl: string, localUri: string, caption?: string) => {
    if (!challenge || !userId) return;

    try {
      // Insert check-in
      const { data: checkInData, error } = await supabase
        .from('challenge_check_ins')
        .insert({
          challenge_id: challenge.id,
          user_id: userId,
          photo_url: photoUrl,
          caption: caption || null,
          check_in_date: today,
        })
        .select()
        .single();

      if (error) throw error;

      // Create feed event for the check-in (using metadata for flexibility)
      // Streak is current + 1, with minimum of 1 (first check-in = day 1)
      const newStreak = Math.max(challenge.current_streak + 1, 1);
      await supabase
        .from('feed_events')
        .insert({
          actor_id: userId,
          event_type: 'challenge_check_in',
          metadata: {
            challenge_id: challenge.id,
            habit_name: challenge.habit_name,
            photo_url: photoUrl,
            caption: caption || null,
            streak: newStreak,
          },
        });

      haptics.success();
      setShowPhotoModal(false);
      loadChallenge();
    } catch (error) {
      debugError('Error saving check-in:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to save check-in. Please try again.');
    }
  };

  const handleToggleFeatured = async () => {
    if (!challenge) return;

    try {
      const { error } = await supabase
        .from('challenges')
        .update({ is_featured: !challenge.is_featured })
        .eq('id', challenge.id);

      if (error) throw error;

      haptics.medium();
      setChallenge({ ...challenge, is_featured: !challenge.is_featured });
    } catch (error) {
      debugError('Error updating featured status:', error);
    }
  };

  const handleEndChallenge = () => {
    Alert.alert(
      'End Challenge?',
      'This will mark the challenge as complete. Your streak history will be preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End Challenge',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('challenges')
                .update({ is_active: false })
                .eq('id', challenge?.id);

              if (error) throw error;

              haptics.success();
              router.back();
            } catch (error) {
              debugError('Error ending challenge:', error);
              Alert.alert('Error', 'Failed to end challenge');
            }
          },
        },
      ]
    );
  };

  const getStreakColor = (streak: number) => {
    if (streak >= 30) return '#22C55E';
    if (streak >= 14) return '#8B5CF6';
    if (streak >= 7) return '#A855F7';
    return '#8B5CF6';
  };

  const getStreakEmoji = (streak: number) => {
    if (streak >= 100) return '👑';
    if (streak >= 60) return '💎';
    if (streak >= 30) return '🔥';
    if (streak >= 14) return '⚡';
    if (streak >= 7) return '✨';
    return '🌱';
  };

  const getTimeUntilDeadline = () => {
    const now = new Date();
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    const diff = endOfDay.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (loading || !challenge) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header Skeleton */}
        <View style={styles.header}>
          <View style={styles.backButton}>
            <Skeleton width={24} height={24} borderRadius={12} />
          </View>
          <View style={{ flex: 1 }} />
          <View style={styles.headerAction}>
            <Skeleton width={24} height={24} borderRadius={12} />
          </View>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {/* Main Card Skeleton */}
          <View style={styles.mainCard}>
            <View style={{ padding: 20 }}>
              {/* Title */}
              <Skeleton width="60%" height={28} borderRadius={8} style={{ marginBottom: 8 }} />
              <Skeleton width="40%" height={16} borderRadius={6} style={{ marginBottom: 24 }} />
              
              {/* Streak Circle */}
              <View style={{ alignItems: 'center', marginVertical: 24 }}>
                <Skeleton width={140} height={140} borderRadius={70} />
                <Skeleton width={100} height={20} borderRadius={6} style={{ marginTop: 12 }} />
              </View>
              
              {/* Stats Row */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 16 }}>
                <View style={{ alignItems: 'center' }}>
                  <Skeleton width={40} height={32} borderRadius={8} />
                  <Skeleton width={60} height={14} borderRadius={6} style={{ marginTop: 4 }} />
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Skeleton width={40} height={32} borderRadius={8} />
                  <Skeleton width={60} height={14} borderRadius={6} style={{ marginTop: 4 }} />
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Skeleton width={40} height={32} borderRadius={8} />
                  <Skeleton width={60} height={14} borderRadius={6} style={{ marginTop: 4 }} />
                </View>
              </View>
            </View>
          </View>

          {/* Check-in Button Skeleton */}
          <Skeleton width="100%" height={56} borderRadius={16} style={{ marginTop: 16 }} />

          {/* History Section Skeleton */}
          <View style={{ marginTop: 24 }}>
            <Skeleton width={120} height={20} borderRadius={6} style={{ marginBottom: 16 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton 
                  key={i} 
                  width={(SCREEN_WIDTH - 56) / 3} 
                  height={(SCREEN_WIDTH - 56) / 3} 
                  borderRadius={12} 
                />
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const streakColor = getStreakColor(challenge.current_streak);
  const streakEmoji = getStreakEmoji(challenge.current_streak);
  const milestones = [7, 14, 30, 60, 100];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        
        <View style={{ flex: 1 }} />
        
        <TouchableOpacity onPress={handleToggleFeatured} style={styles.headerAction}>
          <Ionicons 
            name={challenge.is_featured ? "star" : "star-outline"} 
            size={24} 
            color={challenge.is_featured ? "#A855F7" : "#666"} 
          />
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
            tintColor="#A855F7"
          />
        }
      >
        {/* Main Card - Matching index screen design */}
        <View style={styles.mainCard}>
          {/* Purple Gradient Header */}
          <LinearGradient
            colors={['rgba(139, 92, 246, 0.15)', 'rgba(168, 85, 247, 0.05)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardHeader}
          >
            <View style={styles.headerRow}>
              <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32, flex: 1 }}>
                {challenge.habit_name}
              </Text>
              <View style={styles.soloBadge}>
                <Text weight="bold" style={{ color: '#A855F7', fontSize: 12 }}>
                  SOLO
                </Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="flame" size={16} color="#8B5CF6" />
                <Text variant="caption" weight="medium" style={{ color: streakColor, marginLeft: 6 }}>
                  {challenge.current_streak} day streak {streakEmoji}
                </Text>
              </View>
              {challenge.stakes && (
                <View style={styles.metaItem}>
                  <Ionicons name="flag" size={16} color="#A855F7" />
                  <Text variant="caption" weight="medium" style={{ color: '#A855F7', marginLeft: 6 }}>
                    {challenge.stakes}
                  </Text>
                </View>
              )}
            </View>
          </LinearGradient>

          {/* Streak Display Section */}
          <View style={styles.streakSection}>
            <View style={styles.streakDisplayArea}>
              <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 10, letterSpacing: 1, fontSize: 13 }}>
                CURRENT STREAK
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text variant="display" weight="bold" style={{ fontSize: 84, lineHeight: 84, color: streakColor }}>
                  {challenge.current_streak}
                </Text>
                <Text variant="title" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 10, fontSize: 22 }}>
                  days
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
                <Ionicons name="trophy" size={18} color="#FFD700" />
                <Text variant="body" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 8, fontSize: 15 }}>
                  Best: {challenge.best_streak} days
                </Text>
              </View>
            </View>
            
            {/* Today's Photo */}
            {hasCheckedInToday && todayCheckIn?.photo_url ? (
              <TouchableOpacity 
                style={styles.photoBox}
                onPress={() => {
                  setSelectedPhoto(todayCheckIn.photo_url);
                  setPhotoViewerVisible(true);
                }}
              >
                <Image 
                  source={{ uri: todayCheckIn.photo_url }}
                  style={styles.photoImage}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
                <View style={styles.photoOverlayBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
                </View>
              </TouchableOpacity>
            ) : startsInFuture ? (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="calendar-outline" size={40} color="#A855F7" />
                <Text variant="body" weight="bold" style={{ color: '#A855F7', marginTop: 8, textAlign: 'center' }}>
                  Starts Soon
                </Text>
                <Text variant="caption" weight="semibold" style={{ color: '#A855F7', fontSize: 14, marginTop: 6 }}>
                  {(() => {
                    const [y, m, d] = challenge.start_date.split('-').map(Number);
                    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                  })()}
                </Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.photoPlaceholder}
                onPress={() => setShowPhotoModal(true)}
              >
                <Ionicons name="camera" size={40} color="#A855F7" />
                <Text variant="body" weight="bold" style={{ color: '#A855F7', marginTop: 8, textAlign: 'center' }}>
                  Check In
                </Text>
                <Text variant="caption" weight="semibold" style={{ color: '#A855F7', fontSize: 14, marginTop: 6 }}>
                  {getTimeUntilDeadline()} left
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Milestone Progress Dots */}
          <View style={styles.milestoneSection}>
            <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 12 }}>
              MILESTONES
            </Text>
            <View style={styles.milestoneBar}>
              {milestones.map((milestone, idx) => {
                const achieved = challenge.current_streak >= milestone;
                const isNext = !achieved && (idx === 0 || challenge.current_streak >= milestones[idx - 1]);
                return (
                  <View key={milestone} style={styles.milestonePoint}>
                    <View style={[
                      styles.milestoneDot,
                      { 
                        backgroundColor: achieved ? streakColor : isNext ? 'rgba(168, 85, 247, 0.3)' : 'rgba(255,255,255,0.1)',
                        borderColor: isNext ? '#A855F7' : 'transparent',
                        borderWidth: isNext ? 2 : 0,
                      }
                    ]}>
                      {achieved && <Ionicons name="checkmark" size={14} color="white" />}
                    </View>
                    <Text variant="caption" style={{ color: achieved ? streakColor : 'rgba(255, 255, 255, 1)', marginTop: 4 }}>
                      {milestone}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Footer */}
          <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(139, 92, 246, 0.15)', backgroundColor: 'rgba(0,0,0,0.1)', paddingTop: 16 }}>
            {startsInFuture ? (
              <View style={styles.startsInFutureBox}>
                <Ionicons name="calendar-outline" size={22} color="#8B5CF6" />
                <Text variant="body" weight="semibold" style={{ color: '#8B5CF6', marginLeft: 10 }}>
                  Starts {(() => {
                    const [y, m, d] = challenge.start_date.split('-').map(Number);
                    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
                  })()}
                </Text>
              </View>
            ) : hasCheckedInToday ? (
              <View style={styles.checkedInBox}>
                <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
                <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 10 }}>
                  Checked in today
                </Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.checkInButton}
                onPress={() => setShowPhotoModal(true)}
              >
                <Ionicons name="camera" size={20} color="white" />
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
            Photo Diary
          </Text>
          
          {checkIns.length === 0 ? (
            <View style={styles.emptyDiary}>
              <Ionicons name="images-outline" size={48} color="rgba(139, 92, 246, 0.3)" />
              <Text variant="body" color="secondary" style={{ marginTop: 12, textAlign: 'center' }}>
                Your check-in photos will appear here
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
                  <View style={styles.diaryPhotoDate}>
                    <Text variant="caption" weight="semibold" style={{ color: 'white', fontSize: 10 }}>
                      {(() => {
                        const [y, m, d] = checkIn.check_in_date.split('-').map(Number);
                        return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                      })()}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* End Challenge */}
        <TouchableOpacity style={styles.endButton} onPress={handleEndChallenge}>
          <Text variant="body" color="secondary">End Challenge</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modals */}
      <PhotoCheckInModal
        visible={showPhotoModal}
        onClose={() => setShowPhotoModal(false)}
        onSuccess={handleCheckInSuccess}
        habitName={challenge.habit_name}
        variant="solo"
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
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
    borderColor: '#8B5CF6',
  },
  cardHeader: {
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(168, 85, 247, 0.3)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  soloBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderWidth: 1,
    borderColor: '#8B5CF6',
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
  streakSection: {
    padding: 28,
    flexDirection: 'row',
    gap: 24,
    alignItems: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.03)',
  },
  streakDisplayArea: {
    flex: 1,
  },
  photoBox: {
    width: 160,
    height: 230,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 1)',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoOverlayBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    padding: 4,
  },
  photoPlaceholder: {
    width: 160,
    height: 230,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
  },
  milestoneSection: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(139, 92, 246, 0.15)',
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  milestoneBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  milestonePoint: {
    alignItems: 'center',
  },
  milestoneDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedInBox: {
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
  startsInFutureBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 0,
    borderRadius: 12,
  },
  deadlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 6,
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
    borderColor: 'rgba(139, 92, 246, 0.2)',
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
  diaryPhotoDate: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  endButton: {
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 24,
  },
});

export default function ChallengeDetailScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <ChallengeDetailScreen />
    </ScreenErrorBoundary>
  );
}