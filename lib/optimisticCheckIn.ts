import { debugLog, debugError } from './debug';
import { supabase } from './supabase';
import { isOnline, queueCheckIn } from './offlineQueue';
import { errorLogger } from './errorLogger';
import { notifyOpponentCheckedIn } from './notificationService';

/**
 * Optimistic Check-In System with Offline Support
 * 
 * Immediately updates UI, then syncs to database in background.
 * If offline, queues for later sync. Rolls back only if database operation fails.
 */

// Type for a check-in record
export interface CheckIn {
  id: string;
  user_id: string;
  duel_id?: string;
  challenge_id?: string;
  check_in_date: string;
  photo_url?: string;
  caption?: string;
  created_at?: string;
  optimistic?: boolean;
}

export interface OptimisticCheckIn {
  id: string; // temporary ID
  user_id: string;
  duel_id?: string;
  challenge_id?: string;
  check_in_date: string;
  photo_url?: string; // NEW: proof photo
  optimistic: true; // flag to identify optimistic updates
}

/**
 * Create an optimistic check-in that updates UI immediately
 * 
 * @param userId - Current user ID
 * @param itemId - Duel or Challenge ID
 * @param type - 'duel' or 'challenge'
 * @param photoUrl - Optional proof photo URL
 * @returns Temporary check-in object
 */
export function createOptimisticCheckIn(
  userId: string,
  itemId: string,
  type: 'duel' | 'challenge',
  photoUrl?: string
): OptimisticCheckIn {
  // Use local time, not UTC
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  
  return {
    id: `optimistic-${Date.now()}`, // Temporary ID
    user_id: userId,
    ...(type === 'duel' ? { duel_id: itemId } : { challenge_id: itemId }),
    check_in_date: today,
    ...(photoUrl && { photo_url: photoUrl }),
    optimistic: true,
  };
}

/**
 * Perform optimistic check-in with background sync and offline support
 * 
 * @param userId - Current user ID
 * @param itemId - Duel or Challenge ID  
 * @param type - 'duel' or 'challenge'
 * @param onSuccess - Callback when sync completes
 * @param onError - Callback if sync fails
 * @param onQueued - Callback if queued for offline sync
 * @param photoUrl - Optional proof photo URL
 * @param caption - Optional caption for the check-in
 * @returns Optimistic check-in object to add to UI immediately
 */
export async function performOptimisticCheckIn(
  userId: string,
  itemId: string,
  type: 'duel' | 'challenge',
  onSuccess?: (realCheckIn: CheckIn) => void,
  onError?: (error: Error) => void,
  onQueued?: () => void,
  photoUrl?: string,
  caption?: string
): Promise<OptimisticCheckIn> {
  const optimisticCheckIn = createOptimisticCheckIn(userId, itemId, type, photoUrl);
  
  // Check if online
  const online = await isOnline();
  
  if (!online) {
    // Offline - queue for later sync
    await queueCheckIn({
      id: optimisticCheckIn.id,
      user_id: optimisticCheckIn.user_id,
      duel_id: optimisticCheckIn.duel_id,
      challenge_id: optimisticCheckIn.challenge_id,
      check_in_date: optimisticCheckIn.check_in_date,
      timestamp: Date.now(),
    });
    
    debugLog('📴 Offline - queued check-in:', optimisticCheckIn.id);
    
    if (onQueued) onQueued();
    
    // Return optimistic check-in (UI updates immediately)
    return optimisticCheckIn;
  }
  
  // Online - sync to database in background (don't await)
  syncCheckInToDatabase(optimisticCheckIn, onSuccess, onError, caption);
  
  // Return immediately for UI update
  return optimisticCheckIn;
}

/**
 * Background sync to database
 */
async function syncCheckInToDatabase(
  optimisticCheckIn: OptimisticCheckIn,
  onSuccess?: (realCheckIn: CheckIn) => void,
  onError?: (error: Error) => void,
  caption?: string
) {
  try {
    // Use local time, not UTC
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    const { data, error } = await supabase
      .from('check_ins')
      .insert({
        user_id: optimisticCheckIn.user_id,
        ...(optimisticCheckIn.duel_id && { duel_id: optimisticCheckIn.duel_id }),
        ...(optimisticCheckIn.challenge_id && { challenge_id: optimisticCheckIn.challenge_id }),
        check_in_date: today,
        ...(optimisticCheckIn.photo_url && { photo_url: optimisticCheckIn.photo_url }),
        ...(caption && { caption: caption.trim() }),
      })
      .select()
      .single();

    if (error) throw error;
    
    debugLog('✅ Check-in synced:', data.id);

    // Create feed event for check-in
    if (optimisticCheckIn.duel_id) {
      await supabase
        .from('feed_events')
        .insert({
          actor_id: optimisticCheckIn.user_id,
          event_type: 'check_in',
          duel_id: optimisticCheckIn.duel_id,
          check_in_id: data.id,
        });

      // Notify opponent using consolidated notification service
      const { data: duelData } = await supabase
        .from('duels')
        .select('creator_id, opponent_id')
        .eq('id', optimisticCheckIn.duel_id)
        .single();

      if (duelData) {
        const opponentId = duelData.creator_id === optimisticCheckIn.user_id 
          ? duelData.opponent_id 
          : duelData.creator_id;

        // Use helper function for consistent notification handling
        await notifyOpponentCheckedIn(
          optimisticCheckIn.duel_id,
          optimisticCheckIn.user_id,
          opponentId
        );
        debugLog('Opponent check-in notification sent to:', opponentId);
      }
    }
    
    // Success - replace optimistic check-in with real one
    if (onSuccess) onSuccess(data);
    
    // Check for check-in achievements (async, don't block)
    import('./achievements').then(({ checkDuelCheckinAchievements }) => {
      checkDuelCheckinAchievements(optimisticCheckIn.user_id).catch(() => {});
    }).catch(() => {});
    
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    debugError('❌ Check-in sync failed:', err);
    errorLogger.error('Check-in sync failed', err, {
      userId: optimisticCheckIn.user_id,
      duelId: optimisticCheckIn.duel_id,
      checkInDate: optimisticCheckIn.check_in_date,
    });
    
    // Failure - notify so UI can roll back
    if (onError) onError(err);
  }
}

/**
 * Check if user already checked in today
 * 
 * @param checkIns - Array of all check-ins
 * @param userId - User ID to check
 * @param itemId - Duel or Challenge ID
 * @param type - 'duel' or 'challenge'
 * @returns True if already checked in today
 */
export function hasCheckedInToday(
  checkIns: CheckIn[],
  userId: string,
  itemId: string,
  type: 'duel' | 'challenge'
): boolean {
  // Use local time, not UTC
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  
  return checkIns.some(checkIn => {
    const matchesUser = checkIn.user_id === userId;
    const matchesItem = type === 'duel' 
      ? checkIn.duel_id === itemId
      : checkIn.challenge_id === itemId;
    const matchesDate = checkIn.check_in_date === today;
    
    return matchesUser && matchesItem && matchesDate;
  });
}

/**
 * Replace optimistic check-in with real one
 * 
 * @param checkIns - Current check-ins array
 * @param optimisticId - ID of optimistic check-in to replace
 * @param realCheckIn - Real check-in from database
 * @returns Updated check-ins array
 */
export function replaceOptimisticCheckIn(
  checkIns: CheckIn[],
  optimisticId: string,
  realCheckIn: CheckIn
): CheckIn[] {
  return checkIns.map(checkIn => 
    checkIn.id === optimisticId ? realCheckIn : checkIn
  );
}

/**
 * Remove failed optimistic check-in
 * 
 * @param checkIns - Current check-ins array
 * @param optimisticId - ID of optimistic check-in to remove
 * @returns Updated check-ins array
 */
export function removeOptimisticCheckIn(
  checkIns: CheckIn[],
  optimisticId: string
): CheckIn[] {
  return checkIns.filter(checkIn => checkIn.id !== optimisticId);
}