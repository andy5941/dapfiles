import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CARD_WIDTH, CARD_HEIGHT } from './homeStyles';

// ============================================================================
// TYPES
// ============================================================================

interface SoloChallenge {
  id: string;
  habit_name: string;
  current_streak: number;
  best_streak: number;
  checked_in_today: boolean;
  todays_photo_url?: string | null;
  todays_check_in_time?: string | null;
  start_date?: string;
}

interface SoloChallengeCardProps {
  item: SoloChallenge;
  index?: number;
  totalCards?: number;
  onPress?: () => void;
  onCheckIn?: (e: any) => void;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MILESTONES = [7, 14, 30, 60, 100, 365, 500, 1000];

// Color tiers based on streak
const getStreakTier = (streak: number) => {
  if (streak >= 365) return 'legendary';
  if (streak >= 100) return 'diamond';
  if (streak >= 30) return 'gold';
  if (streak >= 14) return 'green';
  if (streak >= 7) return 'blue';
  return 'purple';
};

const TIER_COLORS: Record<string, string> = {
  purple: '#8B5CF6',
  blue: '#3B82F6',
  green: '#22C55E',
  gold: '#FFD700',
  diamond: '#A855F7',
  legendary: '#FFD700',
};

const TIER_GRADIENTS: Record<string, string[]> = {
  purple: ['#7C3AED', '#8B5CF6'],
  blue: ['#2563EB', '#3B82F6'],
  green: ['#16A34A', '#22C55E'],
  gold: ['#CA8A04', '#EAB308'],
  diamond: ['#7C3AED', '#A855F7'],
  legendary: ['#FFD700', '#A855F7'],
};

const TIER_ICONS: Record<string, string> = {
  purple: '🎯',
  blue: '🏆',
  green: '🏆',
  gold: '🏆',
  diamond: '💎',
  legendary: '👑',
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const getMilestoneInfo = (streak: number) => {
  // Find current milestone (last one we passed)
  let currentMilestone = 0;
  let nextMilestone = MILESTONES[0];
  
  for (let i = 0; i < MILESTONES.length; i++) {
    if (streak >= MILESTONES[i]) {
      currentMilestone = MILESTONES[i];
      nextMilestone = MILESTONES[i + 1] || MILESTONES[i] + 500; // After 1000, next is 1500, etc.
    } else {
      nextMilestone = MILESTONES[i];
      break;
    }
  }
  
  // Calculate progress to next milestone
  const progressRange = nextMilestone - currentMilestone;
  const progressMade = streak - currentMilestone;
  const progressPercent = progressRange > 0 ? (progressMade / progressRange) * 100 : 0;
  
  return {
    currentMilestone,
    nextMilestone,
    progressPercent: Math.min(progressPercent, 100),
  };
};

const formatMilestoneLabel = (milestone: number): string => {
  if (milestone === 365) return '1 YEAR';
  if (milestone === 730) return '2 YEARS';
  if (milestone >= 365) return `${milestone} DAYS`;
  return `${milestone} DAYS`;
};

const formatTime = (dateString: string | null | undefined): string | null => {
  if (!dateString) return null;
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return null;
    
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes.toString().padStart(2, '0');
    
    const timeStr = `${displayHours}:${displayMinutes} ${ampm}`;
    return isToday ? `TODAY ${timeStr}` : timeStr;
  } catch {
    return null;
  }
};

// ============================================================================
// COMPONENT
// ============================================================================

export default function SoloChallengeCard({
  item,
  index,
  totalCards,
  onPress,
  onCheckIn,
}: SoloChallengeCardProps) {
  // Guard against undefined item
  if (!item) {
    return null;
  }

  const {
    habit_name = 'HABIT',
    current_streak = 0,
    best_streak = 0,
    checked_in_today = false,
    todays_photo_url,
    todays_check_in_time,
  } = item;

  const tier = getStreakTier(current_streak);
  const tierColor = TIER_COLORS[tier];
  const tierGradient = TIER_GRADIENTS[tier];
  const tierIcon = TIER_ICONS[tier];
  const { currentMilestone, nextMilestone, progressPercent } = getMilestoneInfo(current_streak);
  const timestamp = formatTime(todays_check_in_time);

  const getMilestoneText = () => {
    if (current_streak === 0) return '🎯 START YOUR STREAK';
    if (currentMilestone === 0) return `🎯 ${current_streak} DAY STREAK`;
    return `${tierIcon} ${formatMilestoneLabel(currentMilestone)} MILESTONE`;
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
      disabled={!onPress}
    >
      {/* Header */}
      <LinearGradient
        colors={['#8B5CF6', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Text style={styles.badge}>🎯 SOLO</Text>
            <Text style={styles.habitName} numberOfLines={1}>
              {habit_name.toUpperCase()}
            </Text>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>🔥 {current_streak}</Text>
          </View>
        </View>
        <Text style={styles.meta}>🏆 BEST: {best_streak} DAYS</Text>
      </LinearGradient>

      {/* Display Area */}
      <View style={styles.display}>
        {/* Photo Area */}
        <TouchableOpacity
          style={styles.photoArea}
          onPress={(e) => checked_in_today ? onPress?.() : onCheckIn?.(e)}
          activeOpacity={0.8}
          disabled={checked_in_today ? !onPress : !onCheckIn}
        >
          {/* Background Photo */}
          {todays_photo_url && checked_in_today ? (
            <Image
              source={{ uri: todays_photo_url }}
              style={styles.photoImage}
              resizeMode="cover"
            />
          ) : null}

          {/* Streak Overlay */}
          <View style={[styles.streakOverlay, { borderColor: tierColor }]}>
            <Text style={[styles.streakNumber, { color: tierColor }]}>
              {current_streak}
            </Text>
            <Text style={styles.streakUnit}>DAYS</Text>
          </View>

          {/* Check Mark Overlay */}
          {checked_in_today && (
            <View style={styles.checkOverlay}>
              <Text style={styles.checkMark}>✓</Text>
            </View>
          )}

          {/* Timestamp Overlay */}
          {checked_in_today && timestamp && (
            <View style={styles.timestampOverlay}>
              <Text style={styles.timestampText}>{timestamp}</Text>
            </View>
          )}

          {/* Empty State */}
          {!checked_in_today && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>📷</Text>
              <Text style={styles.emptyText}>TAP TO CHECK IN</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* XP Bar */}
        <View style={styles.xpBar}>
          <View style={styles.xpHeader}>
            <Text style={[styles.xpLevel, { color: tierColor }]}>
              {getMilestoneText()}
            </Text>
            <Text style={styles.xpNext}>NEXT: {formatMilestoneLabel(nextMilestone)}</Text>
          </View>
          <View style={styles.xpTrack}>
            <LinearGradient
              colors={tierGradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.xpFill, { width: `${progressPercent}%` as any }]}
            />
          </View>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        {checked_in_today ? (
          <View style={styles.checkedInBox}>
            <Text style={styles.checkedInText}>✓ CHECKED IN TODAY</Text>
          </View>
        ) : (
          <TouchableOpacity 
            style={styles.checkInBtn} 
            onPress={(e) => onCheckIn?.(e)}
            disabled={!onCheckIn}
          >
            <Text style={styles.checkInBtnText}>📷 CHECK IN</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    backgroundColor: '#111',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#8B5CF6',
    overflow: 'hidden',
  },

  // Header
  header: {
    padding: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 4,
    borderBottomColor: '#6D28D9',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    marginRight: 8,
  },
  badge: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 2,
    marginBottom: 4,
  },
  habitName: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 1,
  },
  streakBadge: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  streakBadgeText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: 'white',
  },
  meta: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
    letterSpacing: 1,
  },

  // Display
  display: {
    flex: 1,
    margin: 10,
    backgroundColor: '#000',
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#333',
    overflow: 'hidden',
  },

  // Photo Area
  photoArea: {
    flex: 1,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoImage: {
    ...StyleSheet.absoluteFillObject,
  },

  // Overlays
  streakOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  streakNumber: {
    fontFamily: 'Courier',
    fontSize: 28,
    fontWeight: '700',
  },
  streakUnit: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    color: '#888',
  },
  checkOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    backgroundColor: '#22C55E',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkMark: {
    fontFamily: 'Courier',
    fontSize: 14,
    fontWeight: '700',
    color: 'white',
  },
  timestampOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  timestampText: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: '#888',
    letterSpacing: 1,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: '#8B5CF6',
    letterSpacing: 2,
  },

  // XP Bar
  xpBar: {
    padding: 10,
    paddingHorizontal: 12,
    borderTopWidth: 2,
    borderTopColor: '#333',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  xpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  xpLevel: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  xpNext: {
    fontFamily: 'Courier',
    fontSize: 9,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 1,
  },
  xpTrack: {
    height: 8,
    backgroundColor: '#111',
    borderWidth: 2,
    borderColor: '#333',
    borderRadius: 4,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 2,
  },

  // Footer
  footer: {
    padding: 10,
    backgroundColor: '#1a1a1a',
    borderTopWidth: 2,
    borderTopColor: '#333',
  },
  checkInBtn: {
    backgroundColor: '#8B5CF6',
    borderWidth: 2,
    borderColor: '#6D28D9',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  checkInBtnText: {
    fontFamily: 'Courier',
    fontSize: 13,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 2,
  },
  checkedInBox: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  checkedInText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: '#22C55E',
    letterSpacing: 1,
  },
});