/**
 * Accessibility Utilities for Dap
 * 
 * Provides helpers for making the app accessible to users with disabilities.
 * Follows WCAG 2.1 AA guidelines and React Native best practices.
 */

import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Check if screen reader is enabled
 */
export async function isScreenReaderEnabled(): Promise<boolean> {
  return AccessibilityInfo.isScreenReaderEnabled();
}

/**
 * Announce a message to screen reader users
 * Use for dynamic content updates, success/error messages
 */
export function announceForAccessibility(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}

/**
 * Common accessibility labels for buttons
 */
export const a11yLabels = {
  // Navigation
  back: 'Go back',
  close: 'Close',
  menu: 'Open menu',
  settings: 'Open settings',
  notifications: 'View notifications',
  
  // Actions
  checkIn: 'Check in for today',
  createDuel: 'Create a new duel',
  sendFriendRequest: 'Send friend request',
  acceptFriendRequest: 'Accept friend request',
  declineFriendRequest: 'Decline friend request',
  
  // Social
  like: 'Like this post',
  unlike: 'Remove like',
  comment: 'Add a comment',
  share: 'Share this',
  
  // Profile
  editProfile: 'Edit your profile',
  viewProfile: (username: string) => `View ${username}'s profile`,
  
  // Duel
  viewDuel: (habitName: string) => `View duel: ${habitName}`,
  nudgeOpponent: 'Send a reminder to your opponent',
  
  // Forms
  usernameInput: 'Enter username',
  searchInput: 'Search',
  captionInput: 'Add a caption to your photo',
};

/**
 * Common accessibility hints
 */
export const a11yHints = {
  doubleTapToActivate: 'Double tap to activate',
  swipeToNavigate: 'Swipe left or right to navigate',
  doubleTapToOpen: 'Double tap to open',
  doubleTapToToggle: 'Double tap to toggle',
};

/**
 * Accessibility roles for common components
 */
export const a11yRoles = {
  button: 'button' as const,
  link: 'link' as const,
  image: 'image' as const,
  header: 'header' as const,
  text: 'text' as const,
  adjustable: 'adjustable' as const,
  imageButton: 'imagebutton' as const,
  search: 'search' as const,
  tab: 'tab' as const,
  tabList: 'tablist' as const,
  checkbox: 'checkbox' as const,
  switch: 'switch' as const,
  progressBar: 'progressbar' as const,
};

/**
 * Generate accessibility props for a button
 */
export function buttonA11yProps(label: string, hint?: string) {
  return {
    accessible: true,
    accessibilityRole: 'button' as const,
    accessibilityLabel: label,
    ...(hint && { accessibilityHint: hint }),
  };
}

/**
 * Generate accessibility props for an image
 */
export function imageA11yProps(description: string) {
  return {
    accessible: true,
    accessibilityRole: 'image' as const,
    accessibilityLabel: description,
  };
}

/**
 * Generate accessibility props for a header
 */
export function headerA11yProps(title: string) {
  return {
    accessible: true,
    accessibilityRole: 'header' as const,
    accessibilityLabel: title,
  };
}

/**
 * Generate accessibility props for progress indicators
 */
export function progressA11yProps(current: number, total: number, label: string) {
  const percentage = Math.round((current / total) * 100);
  return {
    accessible: true,
    accessibilityRole: 'progressbar' as const,
    accessibilityLabel: `${label}: ${percentage}% complete`,
    accessibilityValue: {
      min: 0,
      max: total,
      now: current,
      text: `${current} of ${total}`,
    },
  };
}

/**
 * Generate accessibility props for toggles/switches
 */
export function toggleA11yProps(label: string, isOn: boolean) {
  return {
    accessible: true,
    accessibilityRole: 'switch' as const,
    accessibilityLabel: label,
    accessibilityState: { checked: isOn },
  };
}

/**
 * Generate accessibility props for list items
 */
export function listItemA11yProps(label: string, index: number, total: number) {
  return {
    accessible: true,
    accessibilityLabel: `${label}, item ${index + 1} of ${total}`,
  };
}

/**
 * Generate accessibility props for tabs
 */
export function tabA11yProps(label: string, isSelected: boolean) {
  return {
    accessible: true,
    accessibilityRole: 'tab' as const,
    accessibilityLabel: label,
    accessibilityState: { selected: isSelected },
  };
}

/**
 * Minimum touch target size (44x44 points per Apple HIG)
 */
export const MIN_TOUCH_TARGET = 44;

/**
 * Check if a touch target meets minimum size requirements
 */
export function meetsMinimumTouchTarget(width: number, height: number): boolean {
  return width >= MIN_TOUCH_TARGET && height >= MIN_TOUCH_TARGET;
}

/**
 * Get platform-specific accessibility instructions
 */
export function getA11yInstructions(): string {
  if (Platform.OS === 'ios') {
    return 'Use VoiceOver gestures to navigate. Double tap to activate.';
  }
  return 'Use TalkBack gestures to navigate. Double tap to activate.';
}

export default {
  isScreenReaderEnabled,
  announceForAccessibility,
  labels: a11yLabels,
  hints: a11yHints,
  roles: a11yRoles,
  buttonA11yProps,
  imageA11yProps,
  headerA11yProps,
  progressA11yProps,
  toggleA11yProps,
  listItemA11yProps,
  tabA11yProps,
  MIN_TOUCH_TARGET,
  meetsMinimumTouchTarget,
  getA11yInstructions,
};
