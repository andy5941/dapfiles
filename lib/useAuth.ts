/**
 * useAuth Hook
 * 
 * Caches the authenticated user to avoid repeated getUser() calls.
 * Subscribe to auth state changes for real-time updates.
 */

import { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabase';
import { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: Error | null;
}

interface UseAuthReturn extends AuthState {
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// Module-level cache to share across hook instances
let cachedUser: User | null = null;
let cachedSession: Session | null = null;
let isInitialized = false;
let initPromise: Promise<void> | null = null;

export function useAuth(): UseAuthReturn {
  const [state, setState] = useState<AuthState>({
    user: cachedUser,
    session: cachedSession,
    loading: !isInitialized,
    error: null,
  });

  // Initialize auth state (only once across all instances)
  useEffect(() => {
    const initialize = async () => {
      if (isInitialized) {
        setState({
          user: cachedUser,
          session: cachedSession,
          loading: false,
          error: null,
        });
        return;
      }

      // If already initializing, wait for it
      if (initPromise) {
        await initPromise;
        setState({
          user: cachedUser,
          session: cachedSession,
          loading: false,
          error: null,
        });
        return;
      }

      // Start initialization
      initPromise = (async () => {
        try {
          const { data: { session }, error } = await supabase.auth.getSession();
          
          if (error) throw error;
          
          cachedSession = session;
          cachedUser = session?.user ?? null;
          isInitialized = true;
          
          setState({
            user: cachedUser,
            session: cachedSession,
            loading: false,
            error: null,
          });
        } catch (error) {
          setState(prev => ({
            ...prev,
            loading: false,
            error: error as Error,
          }));
        }
      })();

      await initPromise;
    };

    initialize();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        cachedSession = session;
        cachedUser = session?.user ?? null;
        
        setState({
          user: cachedUser,
          session: cachedSession,
          loading: false,
          error: null,
        });
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Sign out function
  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      // Clear cache
      cachedUser = null;
      cachedSession = null;
      
      setState({
        user: null,
        session: null,
        loading: false,
        error: null,
      });
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error as Error,
      }));
    }
  }, []);

  // Refresh user data
  const refreshUser = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, loading: true }));
      
      const { data: { user }, error } = await supabase.auth.getUser();
      
      if (error) throw error;
      
      cachedUser = user;
      
      setState(prev => ({
        ...prev,
        user: cachedUser,
        loading: false,
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error as Error,
      }));
    }
  }, []);

  return {
    ...state,
    signOut,
    refreshUser,
  };
}

/**
 * Get current user ID synchronously (from cache)
 * Returns null if not authenticated or not yet loaded
 */
export function getCurrentUserId(): string | null {
  return cachedUser?.id ?? null;
}

/**
 * Check if user is authenticated (from cache)
 */
export function isAuthenticated(): boolean {
  return cachedUser !== null;
}

export default useAuth;
