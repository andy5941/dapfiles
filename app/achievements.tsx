import { View, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import Text from '../components/Text';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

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

type CategoryStats = {
  [category: string]: number;
};

const CATEGORY_NAMES: Record<string, string> = {
  wins: '🏆 Wins',
  streaks: '🔥 Win Streaks',
  duel_checkins: '🔥 Duel Check-ins',
  solo_checkins: '✨ Solo Check-ins',
  duels: '⚔️ Duels Completed',
  social: '👥 Friends',
  reactions: '❤️ Reactions',
  comments: '💬 Comments',
  perfect: '⭐ Perfect Duels',
  duration: '📅 Long Duels',
  opponents: '🤝 Unique Opponents',
};

const CATEGORY_ORDER = [
  'wins', 'streaks', 'duel_checkins', 'solo_checkins', 'duels', 'perfect', 
  'duration', 'opponents', 'social', 'reactions', 'comments'
];

// Category max counts for percentage calculation
const CATEGORY_MAX: Record<string, number> = {
  wins: 6,
  streaks: 8,
  duel_checkins: 8,
  solo_checkins: 8,
  duels: 5,
  social: 5,
  reactions: 5,
  comments: 4,
  perfect: 4,
  duration: 5,
  opponents: 4,
};

// How many achievements fall into each tier per category
const getTierBreakpoints = (maxInCategory: number) => {
  // Returns array of [tierName, startIndex, endIndex]
  const breakpoints = [
    { name: 'Bronze', min: 0, max: 0.2 },
    { name: 'Silver', min: 0.2, max: 0.4 },
    { name: 'Gold', min: 0.4, max: 0.6 },
    { name: 'Platinum', min: 0.6, max: 0.75 },
    { name: 'Diamond', min: 0.75, max: 0.9 },
    { name: 'Legendary', min: 0.9, max: 1.0 },
  ];
  
  return breakpoints.map(bp => ({
    name: bp.name,
    start: Math.floor(bp.min * maxInCategory) + 1,
    end: Math.ceil(bp.max * maxInCategory),
  }));
};

// Tier colors based on percentage through category
const getTierColors = (sortOrder: number, category: string): { bg: string[]; label: string } => {
  const maxInCategory = CATEGORY_MAX[category] || 5;
  const percentage = sortOrder / maxInCategory;
  const breakpoints = getTierBreakpoints(maxInCategory);
  
  let tierName = 'Bronze';
  let tierColors: string[] = ['#CD7F32', '#8B4513'];
  let tierNumber = 1;
  
  if (percentage <= 0.2) {
    tierName = 'Bronze';
    tierColors = ['#CD7F32', '#8B4513'];
    const bp = breakpoints.find(b => b.name === 'Bronze')!;
    tierNumber = sortOrder - bp.start + 1;
  } else if (percentage <= 0.4) {
    tierName = 'Silver';
    tierColors = ['#C0C0C0', '#808080'];
    const bp = breakpoints.find(b => b.name === 'Silver')!;
    tierNumber = sortOrder - bp.start + 1;
  } else if (percentage <= 0.6) {
    tierName = 'Gold';
    tierColors = ['#FFD700', '#B8860B'];
    const bp = breakpoints.find(b => b.name === 'Gold')!;
    tierNumber = sortOrder - bp.start + 1;
  } else if (percentage <= 0.75) {
    tierName = 'Platinum';
    tierColors = ['#E5E4E2', '#A0B2C6'];
    const bp = breakpoints.find(b => b.name === 'Platinum')!;
    tierNumber = sortOrder - bp.start + 1;
  } else if (percentage <= 0.9) {
    tierName = 'Diamond';
    tierColors = ['#B9F2FF', '#4169E1'];
    const bp = breakpoints.find(b => b.name === 'Diamond')!;
    tierNumber = sortOrder - bp.start + 1;
  } else {
    tierName = 'Legendary';
    tierColors = ['#FF4500', '#FF0000', '#8B0000'];
    const bp = breakpoints.find(b => b.name === 'Legendary')!;
    tierNumber = sortOrder - bp.start + 1;
  }
  
  // Count how many in this tier for this category
  const bp = breakpoints.find(b => b.name === tierName)!;
  const countInTier = bp.end - bp.start + 1;
  
  // Only add roman numeral if more than 1 in tier
  const romanNumerals = ['I', 'II', 'III', 'IV', 'V'];
  const label = countInTier > 1 
    ? `${tierName} ${romanNumerals[tierNumber - 1] || tierNumber}`
    : tierName;
  
  return { bg: tierColors, label };
};

const LOCKED_COLORS = { bg: ['#3A3A3C', '#2C2C2E'], label: 'Locked' };

function AchievementsScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [earnedIds, setEarnedIds] = useState<Set<string>>(new Set());
  const [categoryStats, setCategoryStats] = useState<CategoryStats>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAchievements();
  }, []);

  const fetchCategoryStats = async (userId: string): Promise<CategoryStats> => {
    const stats: CategoryStats = {};
    
    try {
      // Friends count
      const { count: friendsAsUser } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('status', 'accepted');
      
      const { count: friendsAsFriend } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('friend_id', userId)
        .eq('status', 'accepted');
      
      stats.social = (friendsAsUser || 0) + (friendsAsFriend || 0);

      // Duel check-ins
      const { count: duelCheckins } = await supabase
        .from('check_ins')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      stats.duel_checkins = duelCheckins || 0;

      // Solo check-ins
      const { count: soloCheckins } = await supabase
        .from('challenge_check_ins')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      stats.solo_checkins = soloCheckins || 0;

      // Wins
      const { count: wins } = await supabase
        .from('duels')
        .select('*', { count: 'exact', head: true })
        .eq('winner_id', userId)
        .eq('status', 'completed');
      stats.wins = wins || 0;

      // Completed duels (excluding ones where user forfeited)
      // A duel counts as "completed" if:
      // - User won (winner_id = userId), OR
      // - It was a truce, OR  
      // - User lost but didn't forfeit (opponent forfeited or natural completion)
      const { data: completedDuelsData } = await supabase
        .from('duels')
        .select('winner_id, completion_reason')
        .eq('status', 'completed')
        .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);
      
      // Filter out duels where user forfeited (they lost due to forfeit)
      const validCompletedDuels = completedDuelsData?.filter(duel => {
        // If user won, always count it
        if (duel.winner_id === userId) return true;
        // If it's a truce (no winner), count it
        if (!duel.winner_id || duel.completion_reason === 'truce') return true;
        // If user lost but it wasn't a forfeit, count it (natural completion)
        if (duel.completion_reason !== 'forfeit') return true;
        // User lost due to forfeit = they forfeited, don't count
        return false;
      }) || [];
      stats.duels = validCompletedDuels.length;

      // Reactions given
      const { count: reactions } = await supabase
        .from('reactions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      stats.reactions = reactions || 0;

      // Comments
      const { count: comments } = await supabase
        .from('comments')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      stats.comments = comments || 0;

      // Win streak (from duels - consecutive wins)
      const { data: allDuels } = await supabase
        .from('duels')
        .select('winner_id, completed_at')
        .eq('status', 'completed')
        .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`)
        .order('completed_at', { ascending: false });
      
      let currentStreak = 0;
      if (allDuels) {
        for (const duel of allDuels) {
          if (duel.winner_id === userId) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
      stats.streaks = currentStreak;

      // Perfect duels (wins with 100% attendance - simplified)
      stats.perfect = stats.wins; // For now, count wins as potential perfect

      // Unique opponents
      const opponents = new Set<string>();
      if (allDuels) {
        const { data: duelsWithOpponents } = await supabase
          .from('duels')
          .select('creator_id, opponent_id')
          .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);
        
        duelsWithOpponents?.forEach(duel => {
          if (duel.creator_id === userId && duel.opponent_id) {
            opponents.add(duel.opponent_id);
          } else if (duel.opponent_id === userId && duel.creator_id) {
            opponents.add(duel.creator_id);
          }
        });
      }
      stats.opponents = opponents.size;

      // Duration achievements (longest duel duration)
      const { data: longDuels } = await supabase
        .from('duels')
        .select('duration_days')
        .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`)
        .eq('status', 'completed')
        .order('duration_days', { ascending: false })
        .limit(1);
      stats.duration = longDuels?.[0]?.duration_days || 0;

    } catch (error) {
      debugError('Error fetching category stats:', error);
    }
    
    return stats;
  };

  const fetchAchievements = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: allAchievements } = await supabase
        .from('achievements')
        .select('*')
        .order('sort_order');

      setAchievements(allAchievements || []);

      const { data: userAchievements } = await supabase
        .from('user_achievements')
        .select('achievement_id')
        .eq('user_id', user.id);

      const earnedSet = new Set((userAchievements || []).map(ua => ua.achievement_id));
      setEarnedIds(earnedSet);

      // Fetch user's current stats for progress tracking
      const stats = await fetchCategoryStats(user.id);
      setCategoryStats(stats);
    } catch (error) {
      debugError('Error fetching achievements:', error);
    } finally {
      setLoading(false);
    }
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

  // Get progress info for a category
  const getCategoryProgress = (category: string, categoryAchievements: Achievement[]) => {
    const currentValue = categoryStats[category] || 0;
    const earnedInCategory = categoryAchievements.filter(a => earnedIds.has(a.id));
    const unearnedInCategory = categoryAchievements.filter(a => !earnedIds.has(a.id));
    
    // Find the next unearned achievement (lowest threshold not yet reached)
    const nextAchievement = unearnedInCategory
      .sort((a, b) => a.threshold - b.threshold)[0];
    
    // Find the last earned achievement (highest threshold reached)
    const lastEarned = earnedInCategory
      .sort((a, b) => b.threshold - a.threshold)[0];
    
    if (!nextAchievement) {
      // All achievements in category completed
      return {
        current: currentValue,
        target: categoryAchievements[categoryAchievements.length - 1]?.threshold || currentValue,
        progress: 100,
        label: 'Category Complete! 🎉',
        isComplete: true,
      };
    }
    
    const previousThreshold = lastEarned?.threshold || 0;
    const nextThreshold = nextAchievement.threshold;
    
    // Calculate progress between last earned and next target
    const progressRange = nextThreshold - previousThreshold;
    const currentProgress = currentValue - previousThreshold;
    const progressPercent = progressRange > 0 
      ? Math.min(100, Math.round((currentProgress / progressRange) * 100))
      : 0;
    
    return {
      current: currentValue,
      target: nextThreshold,
      progress: progressPercent,
      label: `${currentValue} / ${nextThreshold} for "${nextAchievement.name}"`,
      isComplete: false,
      nextName: nextAchievement.name,
    };
  };

  // Get stat label for category
  const getStatLabel = (category: string): string => {
    switch (category) {
      case 'social': return 'friends';
      case 'duel_checkins': return 'duel check-ins';
      case 'solo_checkins': return 'solo check-ins';
      case 'wins': return 'wins';
      case 'duels': return 'duels completed';
      case 'streaks': return 'win streak';
      case 'reactions': return 'reactions';
      case 'comments': return 'comments';
      case 'perfect': return 'perfect duels';
      case 'duration': return 'days';
      case 'opponents': return 'unique opponents';
      default: return '';
    }
  };

  const groupedAchievements = CATEGORY_ORDER.reduce((acc, category) => {
    const categoryAchievements = achievements.filter(a => a.category === category);
    if (categoryAchievements.length > 0) {
      acc[category] = categoryAchievements;
    }
    return acc;
  }, {} as Record<string, Achievement[]>);

  const earnedCount = achievements.filter(a => earnedIds.has(a.id)).length;
  const totalCount = achievements.length;
  const progressPercent = totalCount > 0 ? Math.round((earnedCount / totalCount) * 100) : 0;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.dragIndicator} />
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-down" size={28} color="white" />
          </TouchableOpacity>
          <Text variant="title" weight="bold">Achievements</Text>
          <View style={{ width: 44 }} />
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Progress Summary */}
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <Text variant="display" weight="bold" style={{ color: theme.primary }}>
                {earnedCount}
              </Text>
              <Text variant="body" color="secondary">/ {totalCount} Unlocked</Text>
            </View>
            <View style={styles.progressBarContainer}>
              <View 
                style={[
                  styles.progressBar, 
                  { width: `${progressPercent}%`, backgroundColor: theme.primary }
                ]} 
              />
            </View>
            <Text variant="caption" color="secondary" style={{ marginTop: 8 }}>
              {progressPercent}% Complete
            </Text>
          </View>

          {/* Achievement Categories */}
          {Object.entries(groupedAchievements).map(([category, categoryAchievements]) => {
            const progress = getCategoryProgress(category, categoryAchievements);
            const earnedInCat = categoryAchievements.filter(a => earnedIds.has(a.id)).length;
            
            return (
            <View key={category} style={styles.categorySection}>
              <View style={styles.categoryHeader}>
                <Text variant="heading" weight="semibold" style={styles.categoryTitle}>
                  {CATEGORY_NAMES[category] || category}
                </Text>
                <Text variant="caption" color="secondary">
                  {earnedInCat}/{categoryAchievements.length}
                </Text>
              </View>
              
              {/* Category Progress Tracker */}
              <View style={styles.categoryProgressContainer}>
                <View style={styles.categoryProgressBar}>
                  <View 
                    style={[
                      styles.categoryProgressFill,
                      { 
                        width: `${progress.progress}%`,
                        backgroundColor: progress.isComplete ? '#34C759' : theme.primary,
                      }
                    ]}
                  />
                </View>
                <Text variant="caption" style={styles.categoryProgressLabel}>
                  {progress.isComplete ? (
                    <Text style={{ color: '#34C759' }}>✓ Complete</Text>
                  ) : (
                    <>
                      <Text style={{ color: theme.primary, fontWeight: '600' }}>{progress.current}</Text>
                      <Text style={{ color: '#888' }}> / {progress.target} {getStatLabel(category)}</Text>
                    </>
                  )}
                </Text>
                {!progress.isComplete && progress.nextName && (
                  <Text variant="caption" style={{ color: '#666', fontSize: 11, marginTop: 2 }}>
                    Next: {progress.nextName}
                  </Text>
                )}
              </View>
              
              {categoryAchievements.map((achievement) => {
                const isEarned = earnedIds.has(achievement.id);
                const tierColors = isEarned ? getTierColors(achievement.sort_order, achievement.category) : LOCKED_COLORS;
                
                return (
                  <View 
                    key={achievement.id} 
                    style={[
                      styles.achievementRow,
                      !isEarned && styles.achievementLocked
                    ]}
                  >
                    <LinearGradient
                      colors={tierColors.bg as [string, string, ...string[]]}
                      style={styles.achievementIcon}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <Ionicons 
                        name={getAchievementIcon(achievement.icon) as any} 
                        size={24} 
                        color={isEarned ? 'white' : '#666'} 
                      />
                    </LinearGradient>
                    <View style={styles.achievementInfo}>
                      <View style={styles.achievementTitleRow}>
                        <Text 
                          variant="body" 
                          weight="semibold"
                          style={{ color: isEarned ? 'white' : '#888' }}
                        >
                          {achievement.name}
                        </Text>
                        {isEarned && (
                          <View style={[styles.tierBadge, { backgroundColor: tierColors.bg[0] }]}>
                            <Text variant="caption" weight="bold" style={{ color: 'white', fontSize: 10 }}>
                              {tierColors.label.toUpperCase()}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text 
                        variant="caption" 
                        style={{ color: isEarned ? '#999' : '#555', marginTop: 2 }}
                      >
                        {achievement.description}
                      </Text>
                    </View>
                    {isEarned && (
                      <Ionicons name="checkmark-circle" size={24} color="#34C759" />
                    )}
                  </View>
                );
              })}
            </View>
          );
          })}
        </ScrollView>
      )}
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
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  progressCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: 12,
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#3A3A3C',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  categorySection: {
    marginBottom: 24,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryTitle: {
    flex: 1,
  },
  categoryProgressContainer: {
    backgroundColor: '#1A1A1C',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  categoryProgressBar: {
    width: '100%',
    height: 6,
    backgroundColor: '#3A3A3C',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  categoryProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  categoryProgressLabel: {
    flexDirection: 'row',
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    gap: 12,
  },
  achievementLocked: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementInfo: {
    flex: 1,
  },
  achievementTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tierBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
});

export default function AchievementsScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <AchievementsScreen />
    </ScreenErrorBoundary>
  );
}