import { Duel, CheckIn } from './supabase';

// Extended Duel type with check-in counts
export type DuelWithCounts = Duel & { 
  myCheckIns: number; 
  opponentCheckIns: number;
  myCheckInDays?: number[];
  opponentCheckInDays?: number[];
  hasCheckedInToday?: boolean;
  opponentHasCheckedInToday?: boolean;
  myRecentCheckIn?: { photo_url: string } | null;
  opponentRecentCheckIn?: { photo_url: string } | null;
  isNew?: boolean;
};

// Re-export CheckIn for convenience
export type { CheckIn };

// Solo Challenge type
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

// Combined card type for carousel
export type CardItem = 
  | { type: 'duel'; data: DuelWithCounts }
  | { type: 'challenge'; data: Challenge };

// User profile
export interface UserProfile {
  id: string;
  username: string;
  avatar_url?: string;
}

// Friend request
export interface PendingRequest {
  id: string;
  user_id: string;
  created_at?: string;
}

// Friendship with profile data
export interface FriendshipWithProfile {
  friend_id: string;
  friend: UserProfile;
}

// Time remaining result
export interface TimeRemaining {
  text: string;
  urgent: boolean;
}

// Duel invite
export interface DuelInvite {
  id: string;
  habit_name: string;
  duration_days: number;
  wager?: string | null;
  creator_id: string;
  creator?: UserProfile;
  opponent_id: string;
  created_at: string;
}
