/**
 * PROOVIT DESIGN SYSTEM v2.0
 * 
 * Sporty & Competitive Theme
 * Built for energy, motivation, and winning
 */

// ============================================
// SPACING SYSTEM (4px base unit)
// ============================================
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
} as const;

// ============================================
// TYPOGRAPHY SYSTEM
// ============================================
export const typography = {
  // Variant presets for Text component
  display: {
    fontSize: 28,
    lineHeight: 34,
  },
  heading: {
    fontSize: 20,
    lineHeight: 26,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
  },
  
  // Size scale
  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    '2xl': 28,
    '3xl': 32,
    '4xl': 36,
    '5xl': 48,
  },
  
  weights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
  
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

// ============================================
// COLOR SYSTEM - COMPETITIVE THEME
// ============================================
export const colors = {
  // Primary Brand Color (Fire Orange)
  primary: {
    DEFAULT: '#F97316',  // Vibrant orange
    light: '#FB923C',
    dark: '#EA580C',
    gradient: ['#F97316', '#EA580C'] as [string, string],
  },
  
  // Victory/Success (Green)
  win: {
    DEFAULT: '#22C55E',  // Bright competitive green
    light: '#4ADE80',
    dark: '#16A34A',
    gradient: ['#22C55E', '#16A34A'] as [string, string],
  },
  
  // Loss/Defeat (Red)
  loss: {
    DEFAULT: '#EF4444',  // Clean red
    light: '#F87171',
    dark: '#DC2626',
    gradient: ['#EF4444', '#DC2626'] as [string, string],
  },
  
  // Draw/Neutral
  draw: {
    DEFAULT: '#6B7280',
    light: '#9CA3AF',
    dark: '#4B5563',
  },
  
  // Background Colors
  background: {
    primary: '#0F0F0F',     // Deeper black - more premium
    secondary: '#1A1A1A',   // Card background
    tertiary: '#262626',    // Elevated elements
    elevated: '#2D2D2D',    // Modals, popovers
  },
  
  // Text Colors
  text: {
    primary: '#FFFFFF',
    secondary: '#A1A1A1',
    tertiary: '#6B6B6B',
    muted: '#525252',
    inverse: '#0F0F0F',
  },
  
  // Accent Colors for variety
  accent: {
    blue: '#3B82F6',
    purple: '#8B5CF6',
    pink: '#EC4899',
    cyan: '#06B6D4',
    yellow: '#EAB308',
  },
  
  // Achievement Tier Colors
  tiers: {
    bronze: {
      gradient: ['#CD7F32', '#A0522D'] as [string, string],
      solid: '#CD7F32',
    },
    silver: {
      gradient: ['#C0C0C0', '#A8A8A8'] as [string, string],
      solid: '#C0C0C0',
    },
    gold: {
      gradient: ['#FFD700', '#FFA500'] as [string, string],
      solid: '#FFD700',
    },
    platinum: {
      gradient: ['#E5E4E2', '#B4B4B4'] as [string, string],
      solid: '#E5E4E2',
    },
    diamond: {
      gradient: ['#B9F2FF', '#00CED1'] as [string, string],
      solid: '#B9F2FF',
    },
    legendary: {
      gradient: ['#FF4500', '#DC143C', '#8B0000'] as [string, string, string],
      solid: '#FF4500',
    },
  },
  
  // Borders
  border: {
    subtle: 'rgba(255, 255, 255, 0.06)',
    light: 'rgba(255, 255, 255, 0.1)',
    DEFAULT: 'rgba(255, 255, 255, 0.15)',
    strong: 'rgba(255, 255, 255, 0.25)',
    win: 'rgba(34, 197, 94, 0.3)',
    loss: 'rgba(239, 68, 68, 0.3)',
  },
  
  // Status indicators
  status: {
    online: '#22C55E',
    away: '#EAB308',
    offline: '#6B7280',
  },
} as const;

// ============================================
// GRADIENT PRESETS
// ============================================
export const gradients = {
  // Primary brand gradient
  primary: ['#F97316', '#EA580C'] as [string, string],
  primarySubtle: ['rgba(249, 115, 22, 0.15)', 'rgba(234, 88, 12, 0.05)'] as [string, string],
  
  // Win/Success gradient
  win: ['#22C55E', '#16A34A'] as [string, string],
  winSubtle: ['rgba(34, 197, 94, 0.15)', 'rgba(22, 163, 74, 0.05)'] as [string, string],
  
  // Loss gradient
  loss: ['#EF4444', '#DC2626'] as [string, string],
  lossSubtle: ['rgba(239, 68, 68, 0.15)', 'rgba(220, 38, 38, 0.05)'] as [string, string],
  
  // Fire/Energy gradient (for CTAs, check-in buttons)
  fire: ['#F97316', '#EF4444'] as [string, string],
  
  // Premium/Special gradient
  premium: ['#8B5CF6', '#EC4899'] as [string, string],
  
  // Card highlight (when winning a duel)
  winning: ['rgba(34, 197, 94, 0.1)', 'rgba(34, 197, 94, 0.02)'] as [string, string],
  losing: ['rgba(239, 68, 68, 0.1)', 'rgba(239, 68, 68, 0.02)'] as [string, string],
  
  // Dark gradients for cards
  cardDark: ['#1F1F1F', '#1A1A1A'] as [string, string],
  cardElevated: ['#2D2D2D', '#262626'] as [string, string],
} as const;

// ============================================
// BORDER RADIUS SYSTEM
// ============================================
export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
} as const;

// ============================================
// SHADOW SYSTEM
// ============================================
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  // Colored shadows for emphasis
  glow: {
    primary: {
      shadowColor: '#F97316',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 12,
      elevation: 8,
    },
    win: {
      shadowColor: '#22C55E',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 8,
    },
    loss: {
      shadowColor: '#EF4444',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 8,
    },
  },
} as const;

// ============================================
// COMPONENT STYLES
// ============================================

export const cardStyle = {
  base: {
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  elevated: {
    backgroundColor: colors.background.tertiary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.md,
  },
  winning: {
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.win,
  },
  losing: {
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.loss,
  },
};

export const buttonStyle = {
  primary: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing['2xl'],
    borderRadius: borderRadius.md,
    ...shadows.md,
  },
  secondary: {
    backgroundColor: colors.background.tertiary,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing['2xl'],
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  ghost: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing['2xl'],
    borderRadius: borderRadius.md,
  },
};

export const inputStyle = {
  backgroundColor: colors.background.tertiary,
  color: colors.text.primary,
  fontSize: typography.sizes.md,
  padding: spacing.lg,
  borderRadius: borderRadius.md,
  borderWidth: 1,
  borderColor: colors.border.light,
};

// ============================================
// STAT CARD COLORS
// ============================================
export const statColors = {
  wins: {
    background: colors.win.DEFAULT,
    text: '#FFFFFF',
    icon: '#FFFFFF',
  },
  losses: {
    background: colors.loss.DEFAULT,
    text: '#FFFFFF',
    icon: '#FFFFFF',
  },
  neutral: {
    background: colors.background.tertiary,
    text: colors.text.primary,
    icon: colors.text.secondary,
  },
};

// ============================================
// DUEL STATUS STYLES
// ============================================
export const duelStatus = {
  winning: {
    borderColor: colors.win.DEFAULT,
    accentColor: colors.win.DEFAULT,
    badgeBackground: 'rgba(34, 197, 94, 0.15)',
    badgeText: colors.win.DEFAULT,
  },
  losing: {
    borderColor: colors.loss.DEFAULT,
    accentColor: colors.loss.DEFAULT,
    badgeBackground: 'rgba(239, 68, 68, 0.15)',
    badgeText: colors.loss.DEFAULT,
  },
  tied: {
    borderColor: colors.primary.DEFAULT,
    accentColor: colors.primary.DEFAULT,
    badgeBackground: 'rgba(249, 115, 22, 0.15)',
    badgeText: colors.primary.DEFAULT,
  },
};

// ============================================
// LAYOUT CONSTANTS
// ============================================
export const HEADER_HEIGHT = 60;
export const TAB_BAR_HEIGHT = 80;
export const CONTENT_HORIZONTAL_PADDING = spacing.xl;
export const SECTION_SPACING = spacing['2xl'];
export const CARD_GAP = spacing.md;

// ============================================
// ANIMATION CONSTANTS
// ============================================
export const animation = {
  duration: {
    instant: 100,
    fast: 150,
    normal: 250,
    slow: 350,
    slower: 500,
  },
  spring: {
    snappy: { tension: 100, friction: 10 },
    default: { tension: 65, friction: 11 },
    bouncy: { tension: 50, friction: 8 },
  },
} as const;

// ============================================
// UTILITY FUNCTIONS
// ============================================

export const getDuelStatusStyle = (myCheckIns: number, opponentCheckIns: number) => {
  if (myCheckIns > opponentCheckIns) return duelStatus.winning;
  if (myCheckIns < opponentCheckIns) return duelStatus.losing;
  return duelStatus.tied;
};

export const getWinRateColor = (winRate: number) => {
  if (winRate >= 70) return colors.win.DEFAULT;
  if (winRate >= 50) return colors.primary.DEFAULT;
  if (winRate >= 30) return colors.accent.yellow;
  return colors.loss.DEFAULT;
};

export default {
  spacing,
  typography,
  colors,
  gradients,
  borderRadius,
  shadows,
  cardStyle,
  buttonStyle,
  inputStyle,
  statColors,
  duelStatus,
  animation,
  HEADER_HEIGHT,
  TAB_BAR_HEIGHT,
  CONTENT_HORIZONTAL_PADDING,
  SECTION_SPACING,
  CARD_GAP,
  getDuelStatusStyle,
  getWinRateColor,
};