import { View, TouchableOpacity, StyleSheet, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Text from './Text';
import { haptics } from '../lib/haptics';

// Purple theme for solo challenges
const PURPLE = '#8B5CF6';
const PURPLE_LIGHT = 'rgba(139, 92, 246, 0.15)';
const PURPLE_BG = 'rgba(139, 92, 246, 0.1)';

export type Challenge = {
  id: string;
  user_id: string;
  habit_name: string;
  stakes?: string | null;
  current_streak: number;
  best_streak: number;
  is_active: boolean;
  is_featured: boolean;
  start_date: string;
  checked_in_today?: boolean;
  today_photo?: string | null;
};

type Props = {
  challenge: Challenge;
  onCheckIn: (challengeId: string, e: GestureResponderEvent) => void;
  onViewPhoto: (photoUrl: string) => void;
};

function ChallengeCard({ challenge, onCheckIn, onViewPhoto }: Props) {
  const router = useRouter();
  
  // Check if challenge has started (use local time, not UTC)
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const startsInFuture = today < challenge.start_date;
  
  const getStreakColor = (streak: number) => {
    if (streak >= 30) return '#22C55E'; // Green for 30+
    if (streak >= 14) return '#8B5CF6'; // Purple for 14+
    if (streak >= 7) return '#A855F7';  // Light purple for 7+
    return '#8B5CF6';                   // Purple default
  };

  const getStreakEmoji = (streak: number) => {
    if (streak >= 100) return '👑';
    if (streak >= 60) return '💎';
    if (streak >= 30) return '🔥';
    if (streak >= 14) return '⚡';
    if (streak >= 7) return '✨';
    return '🌱';
  };

  const streakColor = getStreakColor(challenge.current_streak);
  const streakEmoji = getStreakEmoji(challenge.current_streak);

  const handlePress = () => {
    haptics.light();
    router.push(`/challenge/${challenge.id}`);
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.soloIcon}>
            <Ionicons name="person" size={16} color={PURPLE} />
          </View>
          <Text variant="caption" color="secondary" weight="semibold">
            SOLO CHALLENGE
          </Text>
        </View>
        {challenge.is_featured && (
          <View style={styles.featuredBadge}>
            <Ionicons name="star" size={12} color={PURPLE} />
            <Text variant="caption" style={{ color: PURPLE, marginLeft: 4 }}>Featured</Text>
          </View>
        )}
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Left: Streak Info */}
        <View style={styles.streakSection}>
          <Text variant="caption" color="secondary" weight="semibold" style={{ letterSpacing: 1, marginBottom: 4 }}>
            {challenge.habit_name.toUpperCase().substring(0, 20)}
          </Text>
          
          <View style={styles.streakDisplay}>
            <Text style={[styles.streakNumber, { color: streakColor }]}>
              {challenge.current_streak}
            </Text>
            <Text style={styles.streakEmoji}>{streakEmoji}</Text>
          </View>
          
          <Text variant="caption" color="secondary">
            day streak
          </Text>
          
          {challenge.best_streak > challenge.current_streak && (
            <Text variant="caption" color="secondary" style={{ marginTop: 4 }}>
              Best: {challenge.best_streak} days
            </Text>
          )}
        </View>

        {/* Right: Photo/Check-in */}
        <View style={styles.photoSection}>
          {challenge.checked_in_today && challenge.today_photo ? (
            <TouchableOpacity 
              style={styles.photoBox}
              onPress={(e) => {
                e.stopPropagation();
                onViewPhoto(challenge.today_photo!);
              }}
            >
              <Image 
                source={{ uri: challenge.today_photo }}
                style={styles.photoImage}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
              <View style={styles.photoCheck}>
                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              </View>
            </TouchableOpacity>
          ) : challenge.checked_in_today ? (
            <View style={styles.checkedInBadge}>
              <Ionicons name="checkmark-circle" size={28} color="#22C55E" />
              <Text variant="caption" weight="medium" style={{ color: '#22C55E', marginTop: 4 }}>
                Done!
              </Text>
            </View>
          ) : startsInFuture ? (
            <View style={styles.checkInButton}>
              <Ionicons name="calendar-outline" size={28} color={PURPLE} />
              <Text variant="caption" weight="semibold" style={{ color: PURPLE, marginTop: 4, textAlign: 'center' }}>
                Starts Soon
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.checkInButton}
              onPress={(e) => onCheckIn(challenge.id, e)}
            >
              <Ionicons name="camera" size={28} color={PURPLE} />
              <Text variant="caption" weight="semibold" style={{ color: PURPLE, marginTop: 4 }}>
                Check In
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Stakes (if any) */}
      {challenge.stakes && (
        <View style={styles.stakesRow}>
          <Ionicons name="trophy-outline" size={14} color="#666" />
          <Text variant="caption" color="secondary" style={{ marginLeft: 6 }}>
            {challenge.stakes}
          </Text>
        </View>
      )}

      {/* Bottom: Check-in prompt or Starts Soon */}
      {startsInFuture ? (
        <View style={styles.bottomAction}>
          <View style={[styles.checkInPrompt, { backgroundColor: 'rgba(139, 92, 246, 0.2)' }]}>
            <Ionicons name="calendar-outline" size={18} color={PURPLE} />
            <Text variant="body" weight="bold" style={{ color: PURPLE, marginLeft: 8 }}>
              Starts {(() => {
                const [y, m, d] = challenge.start_date.split('-').map(Number);
                return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
              })()}
            </Text>
          </View>
        </View>
      ) : !challenge.checked_in_today && (
        <TouchableOpacity 
          style={styles.bottomAction}
          onPress={(e) => onCheckIn(challenge.id, e)}
        >
          <View style={styles.checkInPrompt}>
            <Ionicons name="camera" size={18} color="white" />
            <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
              Log Today's Progress
            </Text>
          </View>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(139, 92, 246, 0.1)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  soloIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 8,
  },
  content: {
    flexDirection: 'row',
    padding: 20,
    gap: 20,
  },
  streakSection: {
    flex: 1,
  },
  streakDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  streakNumber: {
    fontSize: 56,
    fontFamily: 'InterBold',
    lineHeight: 60,
  },
  streakEmoji: {
    fontSize: 28,
  },
  photoSection: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoBox: {
    width: 90,
    height: 90,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#2A2A2A',
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoCheck: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    padding: 2,
  },
  checkedInBadge: {
    width: 90,
    height: 90,
    borderRadius: 16,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInButton: {
    width: 90,
    height: 90,
    borderRadius: 16,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderWidth: 2,
    borderColor: '#8B5CF6',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stakesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  bottomAction: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(139, 92, 246, 0.1)',
  },
  checkInPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#8B5CF6',
  },
});

export default ChallengeCard;