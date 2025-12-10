import { Duel, BattleWithParticipants } from '../../lib/supabase';
import { GestureResponderEvent } from 'react-native';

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

// Re-export for convenience - maps to card component props
export type BattleParticipant = {
  id: string;
  user_id: string;
  username: string;
  avatar_url?: string;
  checkIns: number;
  hasCheckedInToday: boolean;
  todayPhotoUrl?: string;
  isYou: boolean;
  status?: 'pending' | 'accepted' | 'declined';
};

export type TripleBattle = {
  id: string;
  habit_name: string;
  wager?: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  status: string;
  created_at: string;
  creator_id?: string;
  participants: BattleParticipant[];
};

export type CardItem = 
  | { type: 'duel'; data: DuelWithCounts }
  | { type: 'challenge'; data: Challenge }
  | { type: 'battle'; data: TripleBattle };

export interface TimeRemaining {
  text: string;
  urgent: boolean;
}

export interface CardCallbacks {
  onViewPhoto: (url: string) => void;
  onCheckIn: (id: string, e: GestureResponderEvent) => void;
  onNudge?: (item: DuelWithCounts, e: GestureResponderEvent) => void;
  canNudge?: (id: string) => boolean;
}