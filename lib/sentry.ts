/**
 * Sentry Integration for Production Error Tracking
 * 
 * Setup Instructions:
 * 1. Install: npx expo install @sentry/react-native
 * 2. Create account at sentry.io
 * 3. Add DSN to app.json extra.sentryDsn
 * 4. Run: npx sentry-wizard -i reactNative -p ios android
 * 
 * This module provides:
 * - Automatic crash reporting
 * - Performance monitoring
 * - User feedback collection
 * - Breadcrumb tracking
 */

import Constants from 'expo-constants';

// Type definitions for when Sentry is installed
interface SentryBreadcrumb {
  category?: string;
  message?: string;
  level?: 'fatal' | 'error' | 'warning' | 'info' | 'debug';
  data?: Record<string, unknown>;
}

interface SentryUser {
  id?: string;
  username?: string;
  email?: string;
}

// Lazy load Sentry to avoid crashes if not installed
let Sentry: typeof import('@sentry/react-native') | null = null;

try {
  Sentry = require('@sentry/react-native');
} catch {
  // Sentry not installed - will use fallback logging
}

const SENTRY_DSN = Constants.expoConfig?.extra?.sentryDsn as string | undefined;
const IS_DEV = __DEV__;

/**
 * Initialize Sentry
 * Call this in your app's entry point (_layout.tsx)
 */
export function initSentry(): void {
  if (!Sentry || !SENTRY_DSN) {
    if (!IS_DEV) {
      console.warn('Sentry DSN not configured. Error tracking disabled.');
    }
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    
    // Only send errors in production
    enabled: !IS_DEV,
    
    // Set environment
    environment: IS_DEV ? 'development' : 'production',
    
    // Performance monitoring sample rate (0.0 to 1.0)
    tracesSampleRate: IS_DEV ? 0 : 0.2,
    
    // Capture 100% of errors, but sample performance data
    sampleRate: 1.0,
    
    // Attach screenshots on crash (iOS only)
    attachScreenshot: true,
    
    // Enable automatic instrumentation
    enableAutoSessionTracking: true,
    sessionTrackingIntervalMillis: 30000,
    
    // Ignore certain errors
    ignoreErrors: [
      // Network errors that are expected
      'Network request failed',
      'Failed to fetch',
      // User cancelled actions
      'User cancelled',
      'cancelled',
    ],
    
    // Before sending, sanitize sensitive data
    beforeSend(event) {
      // Remove any accidentally captured auth tokens
      if (event.request?.headers) {
        delete event.request.headers['Authorization'];
        delete event.request.headers['authorization'];
      }
      
      // Remove any PII from breadcrumbs
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.map(breadcrumb => {
          if (breadcrumb.data?.password) {
            breadcrumb.data.password = '[REDACTED]';
          }
          if (breadcrumb.data?.token) {
            breadcrumb.data.token = '[REDACTED]';
          }
          return breadcrumb;
        });
      }
      
      return event;
    },
  });
}

/**
 * Set user context for error tracking
 * Call after user logs in
 */
export function setUser(user: SentryUser | null): void {
  if (!Sentry) return;
  
  if (user) {
    Sentry.setUser({
      id: user.id,
      username: user.username,
      // Don't include email for privacy
    });
  } else {
    Sentry.setUser(null);
  }
}

/**
 * Clear user context
 * Call on logout
 */
export function clearUser(): void {
  if (!Sentry) return;
  Sentry.setUser(null);
}

/**
 * Capture an exception
 * Use for caught errors that should be reported
 */
export function captureException(
  error: Error | unknown,
  context?: Record<string, unknown>
): void {
  if (IS_DEV) {
    console.error('Sentry would capture:', error, context);
    return;
  }
  
  if (!Sentry) {
    console.error('Error (Sentry not available):', error);
    return;
  }
  
  if (context) {
    Sentry.withScope(scope => {
      Object.entries(context).forEach(([key, value]) => {
        scope.setExtra(key, value);
      });
      Sentry.captureException(error);
    });
  } else {
    Sentry.captureException(error);
  }
}

/**
 * Capture a message
 * Use for non-error events that should be tracked
 */
export function captureMessage(
  message: string,
  level: 'fatal' | 'error' | 'warning' | 'info' | 'debug' = 'info'
): void {
  if (IS_DEV) {
    console.log(`Sentry message [${level}]:`, message);
    return;
  }
  
  if (!Sentry) return;
  Sentry.captureMessage(message, level);
}

/**
 * Add a breadcrumb
 * Use to add context that helps debug errors
 */
export function addBreadcrumb(breadcrumb: SentryBreadcrumb): void {
  if (!Sentry) return;
  
  Sentry.addBreadcrumb({
    category: breadcrumb.category,
    message: breadcrumb.message,
    level: breadcrumb.level || 'info',
    data: breadcrumb.data,
  });
}

/**
 * Set a tag for filtering
 */
export function setTag(key: string, value: string): void {
  if (!Sentry) return;
  Sentry.setTag(key, value);
}

/**
 * Start a performance transaction
 */
export function startTransaction(
  name: string,
  op: string
): { finish: () => void } | null {
  if (!Sentry || IS_DEV) {
    return { finish: () => {} };
  }
  
  const transaction = Sentry.startTransaction({ name, op });
  return {
    finish: () => transaction.finish(),
  };
}

/**
 * Wrap a component with Sentry error boundary
 * Use for critical screens
 */
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: React.ReactNode
): React.ComponentType<P> {
  if (!Sentry) {
    return Component;
  }
  
  return Sentry.withErrorBoundary(Component, {
    fallback: fallback || undefined,
  });
}

/**
 * Navigation tracking for Sentry
 * Call when screen changes
 */
export function trackNavigation(routeName: string, params?: Record<string, unknown>): void {
  addBreadcrumb({
    category: 'navigation',
    message: `Navigated to ${routeName}`,
    level: 'info',
    data: params,
  });
}

export default {
  init: initSentry,
  setUser,
  clearUser,
  captureException,
  captureMessage,
  addBreadcrumb,
  setTag,
  startTransaction,
  withErrorBoundary,
  trackNavigation,
};
