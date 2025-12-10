/**
 * Shared Constants
 * 
 * Centralized constants for the app to ensure consistency
 * and make it easy to update values in one place.
 */

/**
 * AsyncStorage keys
 * Prefix all keys with @dap_ for namespacing
 */
export const STORAGE_KEYS = {
  // Session & Auth
  CACHED_SESSION: '@dap_cached_session',
  
  // Duels
  DISMISSED_DUELS: '@dap_dismissed_duels',
  NUDGE_COOLDOWNS: '@dap_nudge_cooldowns',
  
  // Settings
  DAILY_REMINDER_TIME: '@dap_daily_reminder_time',
  NOTIFICATIONS_ENABLED: '@dap_notifications_enabled',
  
  // Onboarding
  HAS_COMPLETED_ONBOARDING: '@dap_onboarding_complete',
  ONBOARDING_COMPLETE: '@dap_onboarding_complete', // alias for convenience
  
  // Cache
  PROFILE_CACHE: '@dap_profile_cache',
  FRIENDS_CACHE: '@dap_friends_cache',
} as const;

/**
 * Timing constants (in milliseconds)
 */
export const TIMING = {
  // Nudge cooldown: 4 hours
  NUDGE_COOLDOWN_MS: 4 * 60 * 60 * 1000,
  NUDGE_COOLDOWN_HOURS: 4,
  
  // Cache durations
  QUERY_CACHE_MS: 30 * 1000, // 30 seconds
  PROFILE_CACHE_MS: 5 * 60 * 1000, // 5 minutes
  
  // Animation durations
  FADE_DURATION: 200,
  SLIDE_DURATION: 250,
  
  // Debounce delays
  SEARCH_DEBOUNCE_MS: 300,
  
  // Toast auto-dismiss
  TOAST_DURATION_MS: 3000,
  
  // Refresh intervals
  COUNTDOWN_REFRESH_MS: 60 * 1000, // 1 minute for deadline countdown
} as const;

/**
 * UI Constants
 */
export const UI = {
  // Tab bar
  TAB_BAR_HEIGHT: 65,
  
  // Cards
  CARD_BORDER_RADIUS: 16,
  CARD_PADDING: 16,
  
  // Avatars
  AVATAR_SMALL: 32,
  AVATAR_MEDIUM: 48,
  AVATAR_LARGE: 96,
  
  // Photo aspect ratio
  PHOTO_ASPECT_RATIO: 4 / 3,
  
  // Max lengths
  CAPTION_MAX_LENGTH: 200,
  USERNAME_MAX_LENGTH: 30,
  HABIT_NAME_MAX_LENGTH: 50,
  STAKES_MAX_LENGTH: 100,
} as const;

/**
 * Theme colors
 * Main brand colors used throughout the app
 */
export const COLORS = {
  // Primary brand colors
  orange: '#F97316',
  orangeLight: '#FB923C',
  orangeDark: '#EA580C',
  
  purple: '#8B5CF6',
  purpleLight: '#A78BFA',
  purpleDark: '#7C3AED',
  
  // Semantic colors
  success: '#22C55E',
  error: '#EF4444',
  warning: '#EAB308',
  info: '#3B82F6',
  
  // Backgrounds
  background: '#0F0F0F',
  card: '#1E1E1E',
  cardHover: '#2A2A2A',
  
  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  
  // Borders
  border: 'rgba(255, 255, 255, 0.1)',
  borderLight: 'rgba(255, 255, 255, 0.06)',
} as const;

/**
 * Duel & Challenge status values
 */
export const STATUS = {
  DUEL: {
    PENDING: 'pending',
    ACTIVE: 'active',
    COMPLETED: 'completed',
    DECLINED: 'declined',
  },
  FRIENDSHIP: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    BLOCKED: 'blocked',
  },
  TRUCE: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    DECLINED: 'declined',
  },
} as const;

/**
 * Notification types
 */
export const NOTIFICATION_TYPES = {
  DUEL_INVITE: 'duel_invite',
  DUEL_ACCEPTED: 'duel_accepted',
  DUEL_COMPLETED: 'duel_completed',
  OPPONENT_CHECKED_IN: 'opponent_checked_in',
  NUDGE: 'nudge',
  REACTION: 'reaction',
  COMMENT: 'comment',
  FRIEND_REQUEST: 'friend_request',
  TRUCE_REQUEST: 'truce_request',
  STREAK_MILESTONE: 'streak_milestone',
} as const;

/**
 * Achievement categories
 */
export const ACHIEVEMENT_CATEGORIES = {
  WINS: 'wins',
  STREAKS: 'streaks',
  CHECKINS: 'checkins',
  DUELS: 'duels',
  SOCIAL: 'social',
  REACTIONS: 'reactions',
  COMMENTS: 'comments',
  PERFECT: 'perfect',
  DURATION: 'duration',
  OPPONENTS: 'opponents',
} as const;

/**
 * API/Query limits
 */
export const LIMITS = {
  SEARCH_RESULTS: 10,
  COMPLETED_DUELS: 10,
  FEED_ITEMS: 20,
  LEADERBOARD: 50,
  COMMENTS: 50,
} as const;