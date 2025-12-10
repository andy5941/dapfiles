import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Text from './Text';
import { haptics } from '../lib/haptics';

type FeaturedChallenge = {
  id: string;
  habit_name: string;
  current_streak: number;
  best_streak: number;
  start_date: string;
  recent_photos?: { photo_url: string; check_in_date: string }[] | null;
};

type Props = {
  challenge: FeaturedChallenge;
  isOwnProfile?: boolean;
};

function FeaturedChallengeCard({ challenge, isOwnProfile = false }: Props) {
  const router = useRouter();

  const getStreakColor = (streak: number) => {
    if (streak >= 30) return '#22C55E';
    if (streak >= 14) return '#F97316';
    if (streak >= 7) return '#EAB308';
    return '#666';
  };

  const getStreakEmoji = (streak: number) => {
    if (streak >= 100) return '👑';
    if (streak >= 60) return '💎';
    if (streak >= 30) return '🔥';
    if (streak >= 14) return '⚡';
    if (streak >= 7) return '✨';
    return '🌱';
  };

  const handlePress = () => {
    haptics.light();
    if (isOwnProfile) {
      router.push(`/challenge/${challenge.id}`);
    }
  };

  const streakColor = getStreakColor(challenge.current_streak);
  const streakEmoji = getStreakEmoji(challenge.current_streak);
  const recentPhotos = challenge.recent_photos?.slice(0, 5) || [];

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      activeOpacity={isOwnProfile ? 0.7 : 1}
      disabled={!isOwnProfile}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.challengeIcon}>
            <Ionicons name="flame" size={14} color="#F97316" />
          </View>
          <Text variant="caption" color="secondary" weight="semibold">
            CURRENT CHALLENGE
          </Text>
        </View>
        {isOwnProfile && (
          <Ionicons name="chevron-forward" size={18} color="#666" />
        )}
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.streakSection}>
          <Text variant="body" weight="bold" numberOfLines={1}>
            {challenge.habit_name}
          </Text>
          
          <View style={styles.streakRow}>
            <Text style={[styles.streakNumber, { color: streakColor }]}>
              {challenge.current_streak}
            </Text>
            <Text style={styles.streakEmoji}>{streakEmoji}</Text>
            <Text variant="caption" color="secondary" style={{ marginLeft: 4 }}>
              day streak
            </Text>
          </View>
        </View>

        {/* Recent Photos Preview */}
        {recentPhotos.length > 0 && (
          <View style={styles.photosPreview}>
            {recentPhotos.map((photo, index) => (
              <View 
                key={photo.check_in_date} 
                style={[
                  styles.photoThumb,
                  { marginLeft: index > 0 ? -12 : 0, zIndex: recentPhotos.length - index }
                ]}
              >
                <Image 
                  source={{ uri: photo.photo_url }}
                  style={styles.photoThumbImage}
                  contentFit="cover"
                />
              </View>
            ))}
            {recentPhotos.length >= 5 && (
              <View style={[styles.photoThumb, styles.morePhotos, { marginLeft: -12 }]}>
                <Text variant="caption" weight="semibold" style={{ color: '#999' }}>+</Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text variant="caption" color="secondary">Best</Text>
          <Text variant="body" weight="semibold">{challenge.best_streak} days</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text variant="caption" color="secondary">Started</Text>
          <Text variant="body" weight="semibold">
            {(() => {
              const [y, m, d] = challenge.start_date.split('-').map(Number);
              return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            })()}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.2)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  challengeIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  streakSection: {
    flex: 1,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  streakNumber: {
    fontSize: 32,
    fontFamily: 'InterBold',
    lineHeight: 36,
  },
  streakEmoji: {
    fontSize: 20,
    marginLeft: 6,
  },
  photosPreview: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  photoThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#1A1A1A',
  },
  photoThumbImage: {
    width: '100%',
    height: '100%',
  },
  morePhotos: {
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});

export default FeaturedChallengeCard;