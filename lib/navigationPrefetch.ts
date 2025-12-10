import { debugLog, debugError } from './debug';
import { router } from 'expo-router';
import { InteractionManager } from 'react-native';

/**
 * Prefetch a screen to improve perceived performance
 * @param screenPath - Path to the screen
 */
export function prefetchScreen(screenPath: string) {
  InteractionManager.runAfterInteractions(() => {
    try {
      // Preload the screen component
      router.push({
        pathname: screenPath as any,
        params: { prefetch: 'true' }
      });
      // Immediately go back to not affect UI
      setTimeout(() => router.back(), 0);
    } catch (error) {
      // Silently fail - prefetching is optional
      debugLog('Prefetch failed for:', screenPath);
    }
  });
}

/**
 * Prefetch critical screens after app loads
 * Call this after initial navigation is complete
 */
export function prefetchCriticalScreens() {
  const criticalScreens = [
    '/(tabs)/feed',
    '/(tabs)/profile',
    '/create-duel',
    '/notifications',
  ];

  // Stagger prefetching to avoid blocking
  criticalScreens.forEach((screen, index) => {
    setTimeout(() => prefetchScreen(screen), 2000 + (index * 500));
  });
}

/**
 * Prefetch screens based on user behavior
 * @param screenPath - Path to prefetch
 * @param delay - Delay before prefetching (ms)
 */
export function smartPrefetch(screenPath: string, delay: number = 1000) {
  const timeoutId = setTimeout(() => {
    prefetchScreen(screenPath);
  }, delay);

  // Return cleanup function
  return () => clearTimeout(timeoutId);
}