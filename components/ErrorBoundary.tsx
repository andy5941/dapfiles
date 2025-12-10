import React, { Component, ReactNode } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { haptics } from '../lib/haptics';
import { captureException, addBreadcrumb } from '../lib/sentry';

/**
 * Error Boundary Component
 * 
 * Catches JavaScript errors anywhere in child component tree
 * Logs errors and displays fallback UI instead of crashing
 */

interface Props {
  children: ReactNode;
  fallback?: (error: Error, resetError: () => void) => ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  level?: 'app' | 'screen' | 'component';
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    // Update state so next render shows fallback UI
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log error to console
    console.error('Error Boundary Caught:', error);
    console.error('Error Info:', errorInfo);
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Log to error tracking service (add later)
    this.logErrorToService(error, errorInfo);
  }

  logErrorToService = (error: Error, errorInfo: React.ErrorInfo) => {
    // Add breadcrumb for context
    addBreadcrumb({
      category: 'error-boundary',
      message: `Error caught at ${this.props.level || 'component'} level`,
      level: 'error',
      data: {
        componentStack: errorInfo.componentStack?.slice(0, 500), // Truncate for size
      },
    });

    // Send to Sentry
    captureException(error, {
      level: this.props.level || 'component',
      componentStack: errorInfo.componentStack,
    });

    // Also log to console in dev
    if (__DEV__) {
      console.log('📊 Error logged to Sentry:', {
        message: error.message,
        level: this.props.level || 'component',
        timestamp: new Date().toISOString(),
      });
    }
  };

  resetError = () => {
    haptics.light();
    this.setState({
      hasError: false,
      error: null,
    });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.resetError);
      }

      // Default fallback UI based on level
      return (
        <DefaultErrorFallback
          error={this.state.error}
          resetError={this.resetError}
          level={this.props.level || 'component'}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Default Error Fallback UI
 */
interface FallbackProps {
  error: Error;
  resetError: () => void;
  level: 'app' | 'screen' | 'component';
}

function DefaultErrorFallback({ error, resetError, level }: FallbackProps) {
  const isAppLevel = level === 'app';
  const isScreenLevel = level === 'screen';

  return (
    <View style={[
      styles.container,
      isAppLevel && styles.fullScreen,
    ]}>
      <View style={styles.content}>
        {/* Icon */}
        <View style={styles.iconContainer}>
          <Ionicons 
            name={isAppLevel ? "warning" : "alert-circle"} 
            size={isAppLevel ? 72 : 48} 
            color="#F97316" 
          />
        </View>

        {/* Title */}
        <Text 
          variant={isAppLevel ? "heading" : "title"} 
          weight="bold" 
          style={styles.title}
        >
          {isAppLevel ? 'Something Went Wrong' : 'Oops!'}
        </Text>

        {/* Message */}
        <Text 
          variant="body" 
          color="secondary" 
          style={styles.message}
        >
          {isAppLevel 
            ? "We're working on fixing this. Please try restarting the app."
            : "Something didn't load correctly. Let's try that again."
          }
        </Text>

        {/* Error details (only in development) */}
        {__DEV__ && (
          <View style={styles.errorDetails}>
            <Text variant="caption" color="secondary" style={styles.errorText}>
              {error.message}
            </Text>
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.actions}>
          {!isAppLevel && (
            <TouchableOpacity 
              style={styles.retryButton}
              onPress={resetError}
            >
              <Ionicons name="refresh" size={20} color="white" />
              <Text variant="body" weight="semibold" style={styles.retryText}>
                Try Again
              </Text>
            </TouchableOpacity>
          )}

          {isAppLevel && (
            <Text variant="caption" color="secondary" style={styles.helpText}>
              If this keeps happening, please contact support
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fullScreen: {
    minHeight: '100%',
  },
  content: {
    alignItems: 'center',
    maxWidth: 400,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  errorDetails: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 24,
    width: '100%',
  },
  errorText: {
    fontFamily: 'Courier',
    fontSize: 12,
    color: '#F97316',
  },
  actions: {
    width: '100%',
    alignItems: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  retryText: {
    color: 'white',
  },
  helpText: {
    marginTop: 16,
    textAlign: 'center',
  },
});

/**
 * Convenience wrapper components for different levels
 */

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary level="app">
      {children}
    </ErrorBoundary>
  );
}

export function ScreenErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary level="screen">
      {children}
    </ErrorBoundary>
  );
}

export function ComponentErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary level="component">
      {children}
    </ErrorBoundary>
  );
}