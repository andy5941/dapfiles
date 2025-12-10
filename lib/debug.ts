/**
 * Debug logging utility - only logs in development mode
 * Use this instead of console.log throughout the app
 */

type LogLevel = 'log' | 'warn' | 'error' | 'info';

const createLogger = (level: LogLevel) => {
  return (...args: unknown[]) => {
    if (__DEV__) {
      console[level](...args);
    }
  };
};

export const debug = {
  log: createLogger('log'),
  warn: createLogger('warn'),
  error: createLogger('error'),
  info: createLogger('info'),
};

// Shorthand exports for easy migration from console.*
export const debugLog = debug.log;
export const debugError = debug.error;
export const debugWarn = debug.warn;
export const debugInfo = debug.info;

// For performance-sensitive logging
export const perfLog = (label: string, ...args: unknown[]) => {
  if (__DEV__) {
    console.log(`[PERF] ${label}:`, ...args);
  }
};
