import { debugLog, debugError } from './debug';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from './supabase';

/**
 * Offline Queue System
 * 
 * Queues check-ins when offline, syncs when connection returns.
 * Works seamlessly with optimistic UI.
 */

const QUEUE_KEY = '@proovit_offline_queue';

export interface QueuedCheckIn {
  id: string; // matches optimistic ID
  user_id: string;
  duel_id?: string;
  challenge_id?: string;
  check_in_date: string;
  timestamp: number; // when it was queued
}

/**
 * Check if device is online
 */
export async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return state.isConnected ?? false;
}

/**
 * Add check-in to offline queue
 */
export async function queueCheckIn(checkIn: QueuedCheckIn): Promise<void> {
  try {
    const queue = await getQueue();
    queue.push(checkIn);
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    debugLog('📥 Queued check-in for offline sync:', checkIn.id);
  } catch (error) {
    debugError('Failed to queue check-in:', error);
  }
}

/**
 * Get current offline queue
 */
export async function getQueue(): Promise<QueuedCheckIn[]> {
  try {
    const data = await AsyncStorage.getItem(QUEUE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    debugError('Failed to get queue:', error);
    return [];
  }
}

/**
 * Get count of pending check-ins
 */
export async function getPendingCount(): Promise<number> {
  const queue = await getQueue();
  return queue.length;
}

/**
 * Sync all queued check-ins to database
 * 
 * @returns Object with success/failure counts
 */
export async function syncQueue(): Promise<{
  synced: number;
  failed: number;
  errors: Array<{ checkInId: string; error: string }>;
}> {
  const queue = await getQueue();
  
  if (queue.length === 0) {
    return { synced: 0, failed: 0, errors: [] };
  }

  debugLog(`🔄 Syncing ${queue.length} queued check-ins...`);

  const results = {
    synced: 0,
    failed: 0,
    errors: [] as any[],
  };

  const remainingQueue: QueuedCheckIn[] = [];

  for (const checkIn of queue) {
    try {
      // Check if this check-in already exists (might have been synced via realtime)
      const { data: existing } = await supabase
        .from('check_ins')
        .select('id')
        .eq('user_id', checkIn.user_id)
        .eq('check_in_date', checkIn.check_in_date)
        .eq(checkIn.duel_id ? 'duel_id' : 'challenge_id', checkIn.duel_id || checkIn.challenge_id)
        .maybeSingle();

      if (existing) {
        // Already exists - skip it
        debugLog('⏭️  Check-in already exists, skipping:', checkIn.id);
        results.synced++;
        continue;
      }

      const { error } = await supabase
        .from('check_ins')
        .insert({
          user_id: checkIn.user_id,
          ...(checkIn.duel_id && { duel_id: checkIn.duel_id }),
          ...(checkIn.challenge_id && { challenge_id: checkIn.challenge_id }),
          check_in_date: checkIn.check_in_date,
        });

      if (error) throw error;

      debugLog('✅ Synced check-in:', checkIn.id);
      results.synced++;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      debugError('❌ Failed to sync check-in:', checkIn.id, error);
      results.failed++;
      results.errors.push({ checkInId: checkIn.id, error: errorMessage });
      
      // Keep in queue to retry later
      remainingQueue.push(checkIn);
    }
  }

  // Update queue with only failed items
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remainingQueue));

  debugLog(`✅ Sync complete: ${results.synced} synced, ${results.failed} failed`);
  
  return results;
}

/**
 * Clear all queued check-ins (use with caution)
 */
export async function clearQueue(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_KEY);
  debugLog('🗑️ Queue cleared');
}

/**
 * Start background sync listener
 * Syncs whenever connection is restored
 */
export function startSyncListener(onSync?: (results: any) => void): () => void {
  const unsubscribe = NetInfo.addEventListener(async (state) => {
    if (state.isConnected) {
      const pendingCount = await getPendingCount();
      
      if (pendingCount > 0) {
        debugLog('📡 Connection restored, syncing queue...');
        const results = await syncQueue();
        
        if (onSync) {
          onSync(results);
        }
      }
    }
  });

  // Initial sync on start
  isOnline().then(async (online) => {
    if (online) {
      const pendingCount = await getPendingCount();
      if (pendingCount > 0) {
        debugLog('📡 App started online, syncing queue...');
        const results = await syncQueue();
        if (onSync) onSync(results);
      }
    }
  });

  return unsubscribe;
}

/**
 * Attempt to sync immediately (manual trigger)
 */
export async function trySyncNow(): Promise<boolean> {
  const online = await isOnline();
  
  if (!online) {
    debugLog('📴 Cannot sync: offline');
    return false;
  }

  await syncQueue();
  return true;
}