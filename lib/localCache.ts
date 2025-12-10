import { debugLog, debugError } from './debug';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Local Cache System
 * 
 * Stores duels and challenges locally so they're available offline.
 * Updates cache whenever data is fetched while online.
 */

const DUELS_CACHE_KEY = '@proovit_duels_cache';
const CHALLENGES_CACHE_KEY = '@proovit_challenges_cache';
const CHECKINS_CACHE_KEY = '@proovit_checkins_cache';

/**
 * Cache duels locally
 */
export async function cacheDuels(duels: any[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DUELS_CACHE_KEY, JSON.stringify({
      data: duels,
      timestamp: Date.now(),
    }));
    debugLog('💾 Cached', duels.length, 'duels');
  } catch (error) {
    debugError('Failed to cache duels:', error);
  }
}

/**
 * Get cached duels
 */
export async function getCachedDuels(): Promise<any[] | null> {
  try {
    const cached = await AsyncStorage.getItem(DUELS_CACHE_KEY);
    if (!cached) return null;
    
    const { data, timestamp } = JSON.parse(cached);
    debugLog('📦 Retrieved', data.length, 'duels from cache');
    return data;
  } catch (error) {
    debugError('Failed to get cached duels:', error);
    return null;
  }
}

/**
 * Cache challenges locally
 */
export async function cacheChallenges(challenges: any[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CHALLENGES_CACHE_KEY, JSON.stringify({
      data: challenges,
      timestamp: Date.now(),
    }));
    debugLog('💾 Cached', challenges.length, 'challenges');
  } catch (error) {
    debugError('Failed to cache challenges:', error);
  }
}

/**
 * Get cached challenges
 */
export async function getCachedChallenges(): Promise<any[] | null> {
  try {
    const cached = await AsyncStorage.getItem(CHALLENGES_CACHE_KEY);
    if (!cached) return null;
    
    const { data, timestamp } = JSON.parse(cached);
    debugLog('📦 Retrieved', data.length, 'challenges from cache');
    return data;
  } catch (error) {
    debugError('Failed to get cached challenges:', error);
    return null;
  }
}

/**
 * Cache check-ins for a specific duel/challenge
 */
export async function cacheCheckIns(itemId: string, checkIns: any[]): Promise<void> {
  try {
    const key = `${CHECKINS_CACHE_KEY}_${itemId}`;
    await AsyncStorage.setItem(key, JSON.stringify({
      data: checkIns,
      timestamp: Date.now(),
    }));
    debugLog('💾 Cached', checkIns.length, 'check-ins for', itemId);
  } catch (error) {
    debugError('Failed to cache check-ins:', error);
  }
}

/**
 * Get cached check-ins for a specific duel/challenge
 */
export async function getCachedCheckIns(itemId: string): Promise<any[] | null> {
  try {
    const key = `${CHECKINS_CACHE_KEY}_${itemId}`;
    const cached = await AsyncStorage.getItem(key);
    if (!cached) return null;
    
    const { data, timestamp } = JSON.parse(cached);
    debugLog('📦 Retrieved', data.length, 'check-ins from cache for', itemId);
    return data;
  } catch (error) {
    debugError('Failed to get cached check-ins:', error);
    return null;
  }
}

/**
 * Clear all caches (useful for logout)
 */
export async function clearAllCaches(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      DUELS_CACHE_KEY,
      CHALLENGES_CACHE_KEY,
    ]);
    debugLog('🗑️ Cleared all caches');
  } catch (error) {
    debugError('Failed to clear caches:', error);
  }
}