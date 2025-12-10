import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { SecureStorageAdapter } from './secureStorage';

// Read from app.json extra config
const supabaseUrl = Constants.expoConfig?.extra?.supabaseUrl as string;
const supabaseAnonKey = Constants.expoConfig?.extra?.supabaseAnonKey as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase configuration in app.json extra');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: SecureStorageAdapter, // Encrypted storage for auth tokens
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  // PERFORMANCE: Enable better caching
  global: {
    headers: {
      'x-client-info': 'dap-mobile',
    },
  },
  db: {
    schema: 'public',
  },
  // PERFORMANCE: Optimize realtime
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// PERFORMANCE: Query cache
const queryCache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_DURATION = 30000; // 30 seconds

/**
 * Cached query wrapper - reduces Supabase calls
 * @param key - Unique cache key
 * @param queryFn - Function that returns the query promise
 * @param cacheDuration - How long to cache (ms)
 */
export async function cachedQuery<T>(
  key: string,
  queryFn: () => Promise<T>,
  cacheDuration = CACHE_DURATION
): Promise<T> {
  const cached = queryCache.get(key);
  const now = Date.now();

  if (cached && now - cached.timestamp < cacheDuration) {
    return cached.data as T;
  }

  const data = await queryFn();
  queryCache.set(key, { data, timestamp: now });
  return data;
}

/**
 * Clear specific cache key or entire cache
 */
export function clearQueryCache(key?: string) {
  if (key) {
    queryCache.delete(key);
  } else {
    queryCache.clear();
  }
}

/**
 * Invalidate cache keys matching a pattern
 */
export function invalidateCachePattern(pattern: string) {
  const keysToDelete: string[] = [];
  queryCache.forEach((_, key) => {
    if (key.includes(pattern)) {
      keysToDelete.push(key);
    }
  });
  keysToDelete.forEach(key => queryCache.delete(key));
}

export type Profile = {
  id: string;
  username: string;
  email?: string;
  avatar_url?: string;
  push_token?: string;
  created_at?: string;
};

export type Duel = {
  id: string;
  creator_id: string;
  opponent_id: string;
  habit_name: string;
  duration_days: number;
  start_date: string;
  end_date: string;
  scheduled_start_date?: string;
  status: 'pending' | 'active' | 'completed';
  winner_id?: string;
  wager?: string;
  verification_rules?: string;
  require_live_photo?: boolean;
  created_at?: string;
  creator?: Profile;
  opponent?: Profile;
};

export type CheckIn = {
  id: string;
  user_id: string;
  duel_id?: string;
  challenge_id?: string;
  check_in_date: string;
  photo_url: string;
  caption?: string;
  created_at?: string;
  optimistic?: boolean;
};

// NEW: Challenge types for solo habits
export type Challenge = {
  id: string;
  user_id: string;
  habit_name: string;
  stakes?: string | null;
  start_date: string;
  current_streak: number;
  best_streak: number;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at?: string;
};

export type ChallengeCheckIn = {
  id: string;
  challenge_id: string;
  user_id: string;
  photo_url: string;
  caption?: string | null;
  check_in_date: string;
  created_at: string;
};

export type Friendship = {
  id: string;
  user_id: string;
  friend_id: string;
  status: 'pending' | 'accepted' | 'blocked';
  created_at?: string;
  friend?: Profile;
};

// Updated FeedEvent with challenge and battle support
export type FeedEvent = {
  id: string;
  actor_id: string;
  event_type: 'duel_started' | 'check_in' | 'duel_completed' | 'challenge_started' | 'challenge_check_in' | 'streak_milestone' | 'battle_started' | 'battle_check_in' | 'battle_completed';
  duel_id?: string;
  check_in_id?: string;
  challenge_id?: string;
  challenge_check_in_id?: string;
  battle_id?: string;
  battle_check_in_id?: string;
  metadata?: Record<string, any>;
  created_at: string;
  actor?: Profile;
  duel?: Duel;
  check_in?: CheckIn;
  challenge?: Challenge;
  challenge_check_in?: ChallengeCheckIn;
  battle?: Battle;
  battle_check_in?: BattleCheckIn;
  reactions?: Reaction[];
  comments?: Comment[];
  reaction_count?: number;
  comment_count?: number;
  user_reacted?: boolean;
};

export type Reaction = {
  id: string;
  user_id: string;
  feed_event_id: string;
  reaction_type: 'fire' | 'clap' | 'strong';
  created_at: string;
  user?: Profile;
};

export type Comment = {
  id: string;
  user_id: string;
  feed_event_id: string;
  text: string;
  created_at: string;
  user?: Profile;
};

export type Notification = {
  id: string;
  recipient_id: string;
  sender_id?: string;
  type?: 'duel_invite' | 'duel_accepted' | 'duel_completed' | 'opponent_checked_in' | 'reaction' | 'comment' | 'friend_request' | 'friend_accepted' | 'truce_request' | 'nudge' | 'battle_invite' | 'battle_started' | 'test';
  title: string;
  body: string;
  data?: Record<string, any>;
  read: boolean;
  sent?: boolean;
  created_at: string;
};

// Battle / Triple Threat types
export type Battle = {
  id: string;
  creator_id: string;
  habit_name: string;
  duration_days: number;
  start_date?: string;
  end_date?: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  battle_type: 'triple_threat' | 'squad' | 'royale';
  wager?: string;
  verification_rules?: string;
  require_live_photo?: boolean;
  winner_id?: string;
  created_at: string;
  updated_at?: string;
};

export type BattleParticipant = {
  id: string;
  battle_id: string;
  user_id: string;
  status: 'pending' | 'accepted' | 'declined';
  check_in_count: number;
  joined_at: string;
  // Joined data
  profile?: Profile;
};

export type BattleCheckIn = {
  id: string;
  battle_id: string;
  user_id: string;
  photo_url: string;
  caption?: string;
  check_in_date: string;
  created_at: string;
  // Joined data
  profile?: Profile;
};

// For home screen display
export type BattleWithParticipants = Battle & {
  participants: Array<{
    user_id: string;
    username: string;
    avatar_url?: string;
    status: string;
    check_ins: number;
    is_you: boolean;
    has_checked_in_today: boolean;
    today_photo_url?: string;
  }>;
};