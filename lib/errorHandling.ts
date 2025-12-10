/**
 * Error Handling Utilities
 * 
 * Standardized error handling patterns for the app.
 * 
 * Guidelines:
 * - Toast: Recoverable errors, non-blocking feedback
 * - Alert: Critical errors requiring user acknowledgment
 * - Silent: Background errors (logged only)
 */

import { Alert } from 'react-native';
import { haptics } from './haptics';
import { debugError } from './debug';
import { captureException } from './sentry';

export type ErrorSeverity = 'toast' | 'alert' | 'silent';

export interface ErrorHandlerOptions {
  /** Error severity determines UI treatment */
  severity?: ErrorSeverity;
  /** Custom user-friendly message */
  userMessage?: string;
  /** Title for alerts */
  title?: string;
  /** Log to Sentry */
  reportToSentry?: boolean;
  /** Trigger haptic feedback */
  haptic?: boolean;
  /** Context for debugging */
  context?: Record<string, any>;
}

type ToastFunction = (message: string, type: 'success' | 'error' | 'info') => void;

// Global toast function reference (set by app on init)
let globalAddToast: ToastFunction | null = null;

/**
 * Initialize the error handler with toast function
 * Call this in _layout.tsx after toast context is available
 */
export function initErrorHandler(addToast: ToastFunction) {
  globalAddToast = addToast;
}

/**
 * Main error handling function
 */
export function handleError(
  error: unknown,
  operation: string,
  options: ErrorHandlerOptions = {}
): void {
  const {
    severity = 'toast',
    userMessage,
    title = 'Error',
    reportToSentry = true,
    haptic = true,
    context = {},
  } = options;

  // Extract error message
  const errorMessage = error instanceof Error ? error.message : String(error);
  const displayMessage = userMessage || getDefaultMessage(operation, errorMessage);

  // Log for debugging
  debugError(`${operation}:`, error, context);

  // Report to Sentry for non-trivial errors
  if (reportToSentry && error instanceof Error) {
    captureException(error, { operation, ...context });
  }

  // Haptic feedback
  if (haptic) {
    haptics.error();
  }

  // UI feedback based on severity
  switch (severity) {
    case 'alert':
      Alert.alert(title, displayMessage);
      break;
    case 'toast':
      if (globalAddToast) {
        globalAddToast(displayMessage, 'error');
      } else {
        // Fallback to alert if toast not available
        Alert.alert(title, displayMessage);
      }
      break;
    case 'silent':
      // Already logged, no UI
      break;
  }
}

/**
 * Generate default error messages based on operation
 */
function getDefaultMessage(operation: string, errorMessage: string): string {
  const messages: Record<string, string> = {
    'fetch': 'Failed to load data. Pull to refresh.',
    'save': 'Failed to save. Please try again.',
    'upload': 'Upload failed. Please try again.',
    'delete': 'Failed to delete. Please try again.',
    'send': 'Failed to send. Please try again.',
    'connect': 'Connection failed. Check your internet.',
    'auth': 'Authentication error. Please sign in again.',
  };

  // Check for keyword matches
  const operationLower = operation.toLowerCase();
  for (const [key, message] of Object.entries(messages)) {
    if (operationLower.includes(key)) {
      return message;
    }
  }

  // Network errors
  if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
    return 'Network error. Check your connection.';
  }

  return 'Something went wrong. Please try again.';
}

/**
 * Convenience wrappers for common error scenarios
 */
export const errors = {
  /** Network/fetch errors - use toast */
  network: (error: unknown, context?: Record<string, any>) => 
    handleError(error, 'Network request', { 
      severity: 'toast', 
      userMessage: 'Network error. Check your connection.',
      context,
    }),

  /** Form validation - use toast */
  validation: (message: string) => 
    handleError(new Error(message), 'Validation', { 
      severity: 'toast', 
      userMessage: message,
      reportToSentry: false,
      haptic: false,
    }),

  /** Critical errors - use alert */
  critical: (error: unknown, title: string, message?: string) => 
    handleError(error, title, { 
      severity: 'alert', 
      title,
      userMessage: message,
    }),

  /** Background errors - silent */
  silent: (error: unknown, operation: string, context?: Record<string, any>) => 
    handleError(error, operation, { 
      severity: 'silent',
      context,
    }),

  /** Generic recoverable error - use toast */
  recoverable: (error: unknown, message: string) => 
    handleError(error, 'Operation', { 
      severity: 'toast', 
      userMessage: message,
    }),
};

/**
 * Wrap async operations with error handling
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  operationName: string,
  options?: ErrorHandlerOptions
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    handleError(error, operationName, options);
    return null;
  }
}

export default handleError;
