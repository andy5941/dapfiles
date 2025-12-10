import { debugLog, debugError } from './debug';
import { supabase } from './supabase';

/**
 * Calculate a user's current check-in streak
 * A streak is consecutive days with at least one check-in
 */
export async function calculateUserStreak(userId: string): Promise<number> {
  try {
    // Get all check-ins for user, ordered by date descending
    const { data: checkIns, error } = await supabase
      .from('check_ins')
      .select('check_in_date')
      .eq('user_id', userId)
      .order('check_in_date', { ascending: false });

    if (error || !checkIns || checkIns.length === 0) {
      return 0;
    }

    // Get today's date (start of day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get yesterday's date
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Get unique dates (remove duplicate check-ins on same day)
    const uniqueDates = Array.from(new Set(
      checkIns.map(ci => {
        const date = new Date(ci.check_in_date);
        date.setHours(0, 0, 0, 0);
        return date.getTime();
      })
    )).sort((a, b) => b - a); // Sort descending

    if (uniqueDates.length === 0) return 0;

    const mostRecentDate = new Date(uniqueDates[0]);
    mostRecentDate.setHours(0, 0, 0, 0);

    // Streak is broken if most recent check-in is more than 1 day ago
    if (mostRecentDate < yesterday) {
      return 0;
    }

    // Count consecutive days
    let streak = 0;
    let expectedDate = new Date(today);

    for (const timestamp of uniqueDates) {
      const checkInDate = new Date(timestamp);
      
      // Check if this date matches our expected date (today or previous day in sequence)
      if (checkInDate.getTime() === expectedDate.getTime()) {
        streak++;
        // Move expected date back one day
        expectedDate.setDate(expectedDate.getDate() - 1);
      } else if (checkInDate < expectedDate) {
        // Gap in streak found
        break;
      }
    }

    return streak;
  } catch (error) {
    debugError('Error calculating streak:', error);
    return 0;
  }
}

/**
 * Calculate streak for current active duel
 * Counts consecutive check-ins without missing a day
 */
export async function calculateDuelStreak(userId: string, duelId: string): Promise<number> {
  try {
    const { data: checkIns, error } = await supabase
      .from('check_ins')
      .select('check_in_date')
      .eq('user_id', userId)
      .eq('duel_id', duelId)
      .order('check_in_date', { ascending: false });

    if (error || !checkIns || checkIns.length === 0) {
      return 0;
    }

    // Get today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get unique dates
    const uniqueDates = Array.from(new Set(
      checkIns.map(ci => {
        const date = new Date(ci.check_in_date);
        date.setHours(0, 0, 0, 0);
        return date.getTime();
      })
    )).sort((a, b) => b - a);

    if (uniqueDates.length === 0) return 0;

    // Count consecutive days from most recent
    let streak = 0;
    let expectedDate = new Date(uniqueDates[0]); // Start from most recent check-in

    for (const timestamp of uniqueDates) {
      const checkInDate = new Date(timestamp);
      
      if (checkInDate.getTime() === expectedDate.getTime()) {
        streak++;
        expectedDate.setDate(expectedDate.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  } catch (error) {
    debugError('Error calculating duel streak:', error);
    return 0;
  }
}