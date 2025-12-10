/**
 * Error Logging & Tracking System
 * 
 * Centralized error handling for the app
 * Logs errors to console in dev, sends to Sentry in production
 */

import { debugLog } from './debug';
import { captureException, captureMessage, addBreadcrumb } from './sentry';

type ErrorLevel = 'info' | 'warning' | 'error' | 'fatal';

interface ErrorLog {
  level: ErrorLevel;
  message: string;
  error?: Error;
  context?: Record<string, unknown>;
  timestamp: string;
  userId?: string;
}

class ErrorLogger {
  private logs: ErrorLog[] = [];
  private maxLogs = 100;

  /**
   * Log an error
   */
  log(
    level: ErrorLevel,
    message: string,
    error?: Error,
    context?: Record<string, unknown>
  ) {
    const log: ErrorLog = {
      level,
      message,
      error,
      context,
      timestamp: new Date().toISOString(),
    };

    // Store in memory (limited to maxLogs)
    this.logs.push(log);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Console logging in dev
    if (__DEV__) {
      const emoji = this.getEmoji(level);
      const consoleMethod = level === 'error' || level === 'fatal' ? 'error' : 'warn';
      console[consoleMethod](`${emoji} [${level.toUpperCase()}] ${message}`);
      if (error) console[consoleMethod]('Error details:', error);
      if (context) console[consoleMethod]('Context:', context);
    }

    // Send to Sentry in production
    if (!__DEV__) {
      this.sendToSentry(log);
    }
  }

  /**
   * Log info message
   */
  info(message: string, context?: Record<string, unknown>) {
    this.log('info', message, undefined, context);
  }

  /**
   * Log warning
   */
  warn(message: string, context?: Record<string, unknown>) {
    this.log('warning', message, undefined, context);
  }

  /**
   * Log error
   */
  error(message: string, error?: Error, context?: Record<string, unknown>) {
    this.log('error', message, error, context);
  }

  /**
   * Log fatal error (app-breaking)
   */
  fatal(message: string, error?: Error, context?: Record<string, unknown>) {
    this.log('fatal', message, error, context);
  }

  /**
   * Log API error
   */
  apiError(endpoint: string, error: Error, statusCode?: number) {
    this.log('error', `API Error: ${endpoint}`, error, {
      endpoint,
      statusCode,
      errorMessage: error.message,
    });
  }

  /**
   * Log database error
   */
  dbError(operation: string, error: Error, table?: string) {
    this.log('error', `Database Error: ${operation}`, error, {
      operation,
      table,
      errorMessage: error.message,
    });
  }

  /**
   * Log network error
   */
  networkError(error: Error) {
    this.log('error', 'Network Error', error, {
      errorMessage: error.message,
    });
  }

  /**
   * Get recent logs
   */
  getRecentLogs(count: number = 20): ErrorLog[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear all logs
   */
  clearLogs() {
    this.logs = [];
  }

  /**
   * Get emoji for log level
   */
  private getEmoji(level: ErrorLevel): string {
    switch (level) {
      case 'info': return 'ℹ️';
      case 'warning': return '⚠️';
      case 'error': return '❌';
      case 'fatal': return '💀';
      default: return '📝';
    }
  }

  /**
   * Send to Sentry error tracking
   */
  private sendToSentry(log: ErrorLog) {
    // Add breadcrumb for context
    addBreadcrumb({
      category: 'error-logger',
      message: log.message,
      level: log.level === 'fatal' ? 'fatal' : log.level,
      data: log.context,
    });

    // Capture based on level
    if (log.error && (log.level === 'error' || log.level === 'fatal')) {
      captureException(log.error, {
        message: log.message,
        ...log.context,
      });
    } else if (log.level === 'warning') {
      captureMessage(log.message, 'warning');
    }
  }
}

// Singleton instance
export const errorLogger = new ErrorLogger();

/**
 * Async error wrapper
 * Catches errors from async functions and logs them
 */
export async function withErrorHandling<T>(
  fn: () => Promise<T>,
  errorMessage: string,
  context?: Record<string, unknown>
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    errorLogger.error(errorMessage, error as Error, context);
    return null;
  }
}

/**
 * Sync error wrapper
 * Catches errors from sync functions and logs them
 */
export function withErrorHandlingSync<T>(
  fn: () => T,
  errorMessage: string,
  context?: Record<string, unknown>
): T | null {
  try {
    return fn();
  } catch (error) {
    errorLogger.error(errorMessage, error as Error, context);
    return null;
  }
}

/**
 * React hook for error handling
 */
export function useErrorHandler() {
  const handleError = (
    message: string,
    error?: Error,
    context?: Record<string, unknown>
  ) => {
    errorLogger.error(message, error, context);
  };

  return { handleError, logger: errorLogger };
}