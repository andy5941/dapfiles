import { supabase } from './supabase';
import { debugLog, debugError } from './debug';

/**
 * Achievement Checking System
 * 
 * Call checkAndAwardAchievements() after relevant actions:
 * - After adding a friend
 * - After completing a check-in
 * - After a duel completes
 * - After receiving/giving reactions
 * - After commenting
 */

type Achievement = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  threshold: number;
};

type UserStats = {
  friends_count: number;
  total_checkins: number;
  total_wins: number;
  total_duels: number;
  longest_streak: number;
  reactions_given: number;
  reactions_received: number;
  comments_given: number;
  perfect_duels: number;
  unique_opponents: number;
};

/**
 * Get user's current stats from various tables
 */
async function getUserStats(userId: string): Promise<UserStats | null> {
  try {
    // Get friends count (both directions)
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
    
    const friendsCount = (friendsAsUser || 0) + (friendsAsFriend || 0);

    // Get check-ins count (duel + challenge)
    const { count: duelCheckinsCount } = await supabase
      .from('check_ins')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    
    const { count: challengeCheckinsCount } = await supabase
      .from('challenge_check_ins')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    
    const checkinsCount = (duelCheckinsCount || 0) + (challengeCheckinsCount || 0);

    // Get completed duels where user won
    const { data: wonDuels } = await supabase
      .from('duels')
      .select('id')
      .eq('winner_id', userId)
      .eq('status', 'completed');

    // Get total completed duels (as creator or opponent)
    const { data: allDuels } = await supabase
      .from('duels')
      .select('id, creator_id, opponent_id, winner_id, completion_reason')
      .eq('status', 'completed')
      .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);

    // Filter out duels where user forfeited (lost due to forfeit)
    const validDuels = allDuels?.filter(duel => {
      // If user won, always count it
      if (duel.winner_id === userId) return true;
      // If it's a truce (no winner), count it
      if (!duel.winner_id || duel.completion_reason === 'truce') return true;
      // If user lost but it wasn't a forfeit, count it (natural completion)
      if (duel.completion_reason !== 'forfeit') return true;
      // User lost due to forfeit = they forfeited, don't count
      return false;
    }) || [];

    // Calculate unique opponents
    const opponents = new Set<string>();
    validDuels.forEach(duel => {
      if (duel.creator_id === userId && duel.opponent_id) {
        opponents.add(duel.opponent_id);
      } else if (duel.opponent_id === userId && duel.creator_id) {
        opponents.add(duel.creator_id);
      }
    });

    // Count perfect duels (user won with 100% check-in rate)
    let perfectDuels = 0;
    if (validDuels.length > 0) {
      for (const duel of validDuels) {
        if (duel.winner_id === userId) {
          // Check if user had perfect attendance
          const { count: userCheckins } = await supabase
            .from('check_ins')
            .select('*', { count: 'exact', head: true })
            .eq('duel_id', duel.id)
            .eq('user_id', userId);
          
          // For now, count it if they won
          // TODO: compare with expected check-ins based on duration
          if (userCheckins && userCheckins > 0) {
            perfectDuels++;
          }
        }
      }
    }

    // Get reactions given
    const { count: reactionsGiven } = await supabase
      .from('reactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    // Get reactions received (on user's check-ins)
    const { data: userCheckIns } = await supabase
      .from('check_ins')
      .select('id')
      .eq('user_id', userId);
    
    let reactionsReceived = 0;
    if (userCheckIns && userCheckIns.length > 0) {
      const checkInIds = userCheckIns.map(c => c.id);
      const { count } = await supabase
        .from('reactions')
        .select('*', { count: 'exact', head: true })
        .in('check_in_id', checkInIds);
      reactionsReceived = count || 0;
    }

    // Get comments given
    const { count: commentsGiven } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    // Get longest streak from solo challenges
    const { data: soloChallenges } = await supabase
      .from('solo_challenges')
      .select('current_streak')
      .eq('user_id', userId);
    
    const longestStreak = soloChallenges?.reduce((max, c) => 
      Math.max(max, c.current_streak || 0), 0) || 0;

    return {
      friends_count: friendsCount || 0,
      total_checkins: checkinsCount || 0,
      total_wins: wonDuels?.length || 0,
      total_duels: validDuels.length,
      longest_streak: longestStreak,
      reactions_given: reactionsGiven || 0,
      reactions_received: reactionsReceived,
      comments_given: commentsGiven || 0,
      perfect_duels: perfectDuels,
      unique_opponents: opponents.size,
    };
  } catch (error) {
    debugError('Error getting user stats:', error);
    return null;
  }
}

/**
 * Map achievement category to the stat that should be compared against threshold
 */
function getStatForCategory(category: string, stats: UserStats): number {
  switch (category) {
    case 'social':
      return stats.friends_count;
    case 'checkins':
      return stats.total_checkins;
    case 'wins':
      return stats.total_wins;
    case 'duels':
      return stats.total_duels;
    case 'streaks':
      return stats.longest_streak;
    case 'reactions':
      return stats.reactions_given + stats.reactions_received;
    case 'comments':
      return stats.comments_given;
    case 'perfect':
      return stats.perfect_duels;
    case 'opponents':
      return stats.unique_opponents;
    default:
      return 0;
  }
}

/**
 * Check all achievements and award any that user has earned but doesn't have yet
 */
export async function checkAndAwardAchievements(userId: string): Promise<string[]> {
  const awarded: string[] = [];
  
  try {
    // Get user's current stats
    const stats = await getUserStats(userId);
    if (!stats) return [];

    // Get all achievements
    const { data: allAchievements } = await supabase
      .from('achievements')
      .select('*');
    
    if (!allAchievements) return [];

    // Get achievements user already has
    const { data: userAchievements } = await supabase
      .from('user_achievements')
      .select('achievement_id')
      .eq('user_id', userId);
    
    const earnedIds = new Set(userAchievements?.map(ua => ua.achievement_id) || []);

    // Check each achievement
    for (const achievement of allAchievements) {
      // Skip if already earned
      if (earnedIds.has(achievement.id)) continue;

      // Get the relevant stat for this achievement's category
      const currentValue = getStatForCategory(achievement.category, stats);

      // Check if threshold is met
      if (currentValue >= achievement.threshold) {
        // Award the achievement
        const { error } = await supabase
          .from('user_achievements')
          .insert({
            user_id: userId,
            achievement_id: achievement.id,
          });

        if (!error) {
          awarded.push(achievement.name);
          debugLog(`🏆 Achievement unlocked: ${achievement.name}`);
        } else {
          debugError(`Error awarding achievement ${achievement.slug}:`, error);
        }
      }
    }

    return awarded;
  } catch (error) {
    debugError('Error checking achievements:', error);
    return [];
  }
}

/**
 * Quick check for a specific category (more efficient for targeted checks)
 */
export async function checkCategoryAchievements(
  userId: string, 
  category: string, 
  currentValue: number
): Promise<string[]> {
  const awarded: string[] = [];
  
  try {
    debugLog(`Checking ${category} achievements for user ${userId}, currentValue: ${currentValue}`);
    
    // Get achievements for this category that user doesn't have yet
    const { data: userAchievements, error: userError } = await supabase
      .from('user_achievements')
      .select('achievement_id')
      .eq('user_id', userId);
    
    if (userError) {
      debugError('Error fetching user achievements:', userError);
    }
    
    const earnedIds = new Set(userAchievements?.map(ua => ua.achievement_id) || []);
    debugLog(`User has ${earnedIds.size} existing achievements`);

    // Get achievements for this category
    const { data: categoryAchievements, error: catError } = await supabase
      .from('achievements')
      .select('*')
      .eq('category', category)
      .order('threshold', { ascending: true });

    if (catError) {
      debugError('Error fetching category achievements:', catError);
    }

    if (!categoryAchievements || categoryAchievements.length === 0) {
      debugLog(`No achievements found for category: ${category}`);
      return [];
    }
    
    debugLog(`Found ${categoryAchievements.length} achievements in category ${category}`);

    for (const achievement of categoryAchievements) {
      if (earnedIds.has(achievement.id)) continue;

      debugLog(`Checking achievement "${achievement.name}": need ${achievement.threshold}, have ${currentValue}`);
      
      if (currentValue >= achievement.threshold) {
        const { error } = await supabase
          .from('user_achievements')
          .insert({
            user_id: userId,
            achievement_id: achievement.id,
          });

        if (!error) {
          awarded.push(achievement.name);
          debugLog(`🏆 Achievement unlocked: ${achievement.name}`);
        } else {
          debugError(`Error awarding achievement ${achievement.name}:`, error);
        }
      }
    }

    return awarded;
  } catch (error) {
    debugError('Error checking category achievements:', error);
    return [];
  }
}

/**
 * Check social achievements (call after adding a friend)
 */
export async function checkSocialAchievements(userId: string): Promise<string[]> {
  debugLog('Checking social achievements for user:', userId);
  
  // Count accepted friendships where user is either user_id or friend_id
  const { count: asUser, error: error1 } = await supabase
    .from('friendships')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'accepted');
  
  if (error1) debugError('Error counting friendships as user:', error1);
  
  const { count: asFriend, error: error2 } = await supabase
    .from('friendships')
    .select('*', { count: 'exact', head: true })
    .eq('friend_id', userId)
    .eq('status', 'accepted');
  
  if (error2) debugError('Error counting friendships as friend:', error2);
  
  const totalFriends = (asUser || 0) + (asFriend || 0);
  debugLog(`Total friends for ${userId}: ${totalFriends} (asUser: ${asUser}, asFriend: ${asFriend})`);
  
  return checkCategoryAchievements(userId, 'social', totalFriends);
}

/**
 * Check duel check-in achievements (call after a duel check-in)
 */
export async function checkDuelCheckinAchievements(userId: string): Promise<string[]> {
  debugLog('Checking duel check-in achievements for user:', userId);
  
  const { count: duelCheckins, error } = await supabase
    .from('check_ins')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  
  if (error) {
    debugError('Error counting duel check-ins:', error);
  }
  
  debugLog(`Duel check-ins: ${duelCheckins}`);
  
  return checkCategoryAchievements(userId, 'duel_checkins', duelCheckins || 0);
}

/**
 * Check challenge check-in achievements (call after a solo challenge check-in)
 */
export async function checkChallengeCheckinAchievements(userId: string): Promise<string[]> {
  debugLog('Checking challenge check-in achievements for user:', userId);
  
  const { count: challengeCheckins, error } = await supabase
    .from('challenge_check_ins')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  
  if (error) {
    debugError('Error counting challenge check-ins:', error);
  }
  
  debugLog(`Challenge check-ins: ${challengeCheckins}`);
  
  return checkCategoryAchievements(userId, 'solo_checkins', challengeCheckins || 0);
}

/**
 * Check win achievements (call after a duel completes)
 */
export async function checkWinAchievements(userId: string): Promise<string[]> {
  const { data } = await supabase
    .from('duels')
    .select('id')
    .eq('winner_id', userId)
    .eq('status', 'completed');
  
  return checkCategoryAchievements(userId, 'wins', data?.length || 0);
}

/**
 * Check duel completion achievements (call after a duel completes)
 * Only counts duels where user didn't forfeit
 */
export async function checkDuelCompletionAchievements(userId: string): Promise<string[]> {
  const { data: allDuels } = await supabase
    .from('duels')
    .select('winner_id, completion_reason')
    .eq('status', 'completed')
    .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);
  
  // Filter out duels where user forfeited
  const validDuels = allDuels?.filter(duel => {
    if (duel.winner_id === userId) return true;
    if (!duel.winner_id || duel.completion_reason === 'truce') return true;
    if (duel.completion_reason !== 'forfeit') return true;
    return false;
  }) || [];
  
  return checkCategoryAchievements(userId, 'duels', validDuels.length);
}

/**
 * Check reaction achievements (call after giving a reaction)
 */
export async function checkReactionAchievements(userId: string): Promise<string[]> {
  const { count } = await supabase
    .from('reactions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  
  return checkCategoryAchievements(userId, 'reactions', count || 0);
}

/**
 * Check comment achievements (call after commenting)
 */
export async function checkCommentAchievements(userId: string): Promise<string[]> {
  const { count } = await supabase
    .from('comments')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  
  return checkCategoryAchievements(userId, 'comments', count || 0);
}