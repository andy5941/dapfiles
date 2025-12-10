/**
 * Shared Haptics Utility
 * 
 * Centralized haptic feedback patterns for consistent UX across the app.
 * Import this instead of using expo-haptics directly.
 */

import * as Haptics from 'expo-haptics';

/**
 * Common haptic feedback patterns
 */
export const haptics = {
  /** Light tap - for selections, toggles */
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  
  /** Medium tap - for confirmations, card presses */
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  
  /** Heavy tap - for important actions */
  heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  
  /** Success notification - for completed actions */
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  
  /** Error notification - for failed actions */
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  
  /** Warning notification - for alerts */
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  
  /** Selection changed - for pickers, sliders */
  selection: () => Haptics.selectionAsync(),
};

/**
 * Contextual haptic patterns for specific UI actions
 */
export const contextualHaptics = {
  /** Button press feedback */
  buttonPress: () => haptics.light(),
  
  /** Card tap feedback */
  cardTap: () => haptics.medium(),
  
  /** Check-in completed */
  checkInSuccess: () => haptics.success(),
  
  /** Action failed */
  actionFailed: () => haptics.error(),
  
  /** Friend request received */
  friendRequest: () => haptics.success(),
  
  /** Swipe action */
  swipe: () => haptics.light(),
  
  /** Pull to refresh triggered */
  refresh: () => haptics.light(),
  
  /** Modal dismissed */
  dismiss: () => haptics.light(),
  
  /** Delete/destructive action */
  destructive: () => haptics.medium(),
};

export default haptics;
