import { useEffect, useState, useRef } from 'react';
import { Stack, useRouter, useSegments, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Animated, StyleSheet, InteractionManager, Linking, Alert } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../lib/ThemeContext';
import { VibeProvider } from '../lib/VibeContext';
import { FriendsProvider } from '../lib/FriendsContext';
import ToastContainer from '../components/Toast';
import { supabase } from '../lib/supabase';
import { initializeDailyReminders } from '../lib/dailyReminders';
import { AppErrorBoundary } from '../components/ErrorBoundary';
import DapLogo from '../components/DapLogo';
import { debugLog, debugError } from '../lib/debug';
import { initSentry, setUser as setSentryUser } from '../lib/sentry';

import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import {
  registerPushNotifications,
  setupNotificationListeners,
} from '../lib/notificationService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../lib/constants';
import { hasCompletedOnboarding } from './onboarding';

// Initialize Sentry for production error tracking
initSentry();

// Prevent auto-hide
SplashScreen.preventAutoHideAsync().catch(() => {});

// Note: Notification handler is configured in notificationService.ts

// Cache key for session - using shared constant
const SESSION_CACHE_KEY = STORAGE_KEYS.CACHED_SESSION;

export default function RootLayout() {
  const [session, setSession] = useState<any>(null);
  const [isReady, setIsReady] = useState(false);
  const [initialNavDone, setInitialNavDone] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  const router = useRouter();
  const segments = useSegments();

  const navigationTimeoutRef = useRef<NodeJS.Timeout>();
  
  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // Load fonts
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  /* ---------------------------------------------
   * 1. FAST SESSION LOADING
   * Load cached session instantly, validate async
   * ------------------------------------------- */
  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      try {
        // FAST: Load cached session instantly
        const cached = await AsyncStorage.getItem(SESSION_CACHE_KEY);
        if (cached && mounted) {
          const cachedSession = JSON.parse(cached);
          setSession(cachedSession);
          setIsReady(true);
        }

        // ASYNC: Validate with server in background
        const { data: { session: serverSession } } = await supabase.auth.getSession();
        
        if (!mounted) return;

        if (serverSession) {
          setSession(serverSession);
          await AsyncStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(serverSession));
        } else if (!serverSession && cached) {
          // Session expired - clear cache
          await AsyncStorage.removeItem(SESSION_CACHE_KEY);
          setSession(null);
        }

        if (!cached) {
          setIsReady(true);
        }
      } catch (error) {
        debugError('Session load error:', error);
        if (mounted) setIsReady(true);
      }
    }

    loadSession();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (mounted) {
          setSession(newSession);
          
          // Track user in Sentry for error context
          if (newSession?.user) {
            setSentryUser({
              id: newSession.user.id,
              email: newSession.user.email,
            });
          } else {
            setSentryUser(null);
          }
          
          if (newSession) {
            await AsyncStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(newSession));
          } else {
            await AsyncStorage.removeItem(SESSION_CACHE_KEY);
          }
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  /* ---------------------------------------------
   * 1b. DEEP LINK HANDLING FOR MAGIC LINK AUTH
   * Handle email magic link redirects
   * ------------------------------------------- */
  useEffect(() => {
    // Handle URL when app is opened from a link
    const handleDeepLink = async (url: string) => {
      debugLog('Deep link received:', url);
      
      // Check if this is an auth callback
      if (url.includes('access_token') || url.includes('refresh_token') || url.includes('token_type')) {
        try {
          // Supabase can send tokens in fragment (#) or query string (?)
          // URL formats: 
          //   dap://#access_token=xxx&refresh_token=xxx
          //   dap://?access_token=xxx&refresh_token=xxx
          //   dap://callback#access_token=xxx
          //   dap://callback?access_token=xxx
          
          let paramsString = '';
          
          if (url.includes('#')) {
            paramsString = url.split('#')[1];
          } else if (url.includes('?')) {
            paramsString = url.split('?')[1];
          }
          
          if (!paramsString) {
            debugLog('No params found in URL');
            return;
          }
          
          const params = new URLSearchParams(paramsString);
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          
          debugLog('Tokens found:', { 
            hasAccessToken: !!access_token, 
            hasRefreshToken: !!refresh_token 
          });
          
          if (access_token && refresh_token) {
            debugLog('Setting session from magic link');
            const { data, error } = await supabase.auth.setSession({
              access_token,
              refresh_token,
            });
            
            if (error) {
              debugError('Error setting session from magic link:', error);
              Alert.alert('Login Error', 'Failed to complete sign in. Please try again.');
            } else {
              debugLog('Successfully authenticated via magic link, user:', data.user?.id);
              
              // Check if profile exists, if not create one
              const { data: profile } = await supabase
                .from('profiles')
                .select('id')
                .eq('id', data.user?.id)
                .single();
              
              if (!profile && data.user) {
                debugLog('Creating profile for magic link user');
                const email = data.user.email || '';
                const username = email.split('@')[0] || `user${Date.now()}`;
                
                await supabase.from('profiles').insert({
                  id: data.user.id,
                  username: username.toLowerCase().replace(/[^a-z0-9]/g, ''),
                  display_name: username,
                  email: email,
                });
                
                // New user - go to onboarding
                router.replace('/onboarding');
              } else {
                // Existing user - go to main app
                router.replace('/(tabs)');
              }
            }
          } else {
            debugLog('Missing tokens in URL');
          }
        } catch (error) {
          debugError('Error handling deep link:', error);
          Alert.alert('Error', 'Something went wrong. Please try again.');
        }
      }
    };

    // Handle URL that opened the app
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    // Listen for new URLs while app is open
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  /* ---------------------------------------------
   * 2. OPTIMIZED NAVIGATION
   * Use InteractionManager to defer navigation
   * ------------------------------------------- */
  useEffect(() => {
    if (!isReady || !fontsLoaded || showSplash) return;

    const inAuthStack = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';
    
    debugLog('Navigation check:', { 
      session: !!session, 
      inAuthStack, 
      inOnboarding,
      segments: segments.join('/') 
    });

    // Wait for next frame to ensure Stack is mounted
    const timeout = setTimeout(async () => {
      try {
        if (!session && !inAuthStack) {
          debugLog('Navigating to login');
          router.replace('/(auth)/login');
        } else if (session) {
          // Small delay to allow profile creation to complete (e.g., during Apple Sign In)
          await new Promise(resolve => setTimeout(resolve, 500));
          
          // Check if profile exists in database (handles deleted accounts / cleared DB)
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', session.user.id)
            .single();
          
          if (profileError || !profile) {
            // Only sign out if user is NOT in the auth flow
            // During sign-in, profile might still be creating
            if (!inAuthStack) {
              debugLog('Profile not found - signing out user');
              await supabase.auth.signOut();
              await AsyncStorage.removeItem(SESSION_CACHE_KEY);
              await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING_COMPLETE);
              router.replace('/(auth)/login');
              return;
            } else {
              // In auth stack but no profile yet - wait for sign-in to complete
              debugLog('In auth flow, waiting for profile creation...');
              return;
            }
          }
          
          if (inAuthStack) {
            // Check if onboarding is complete
            const onboardingComplete = await hasCompletedOnboarding();
            if (onboardingComplete) {
              debugLog('Navigating to tabs (logged in, onboarding complete)');
              router.replace('/(tabs)');
            } else {
              debugLog('Navigating to onboarding');
              router.replace('/onboarding');
            }
          } else if (!inOnboarding) {
            // Already logged in and in main app - check onboarding
            const onboardingComplete = await hasCompletedOnboarding();
            if (!onboardingComplete) {
              debugLog('Redirecting to onboarding (not complete)');
              router.replace('/onboarding');
            }
          }
        }
      } catch (error) {
        debugError('Navigation error:', error);
      }
    }, 50);

    return () => clearTimeout(timeout);
  }, [isReady, session, segments, fontsLoaded, showSplash]);

  /* ---------------------------------------------
   * 3. DEFERRED PUSH NOTIFICATIONS
   * Register after UI is interactive
   * ------------------------------------------- */
  useEffect(() => {
    if (!session?.user?.id) return;

    let cleanupListeners: (() => void) | null = null;

    const handle = InteractionManager.runAfterInteractions(() => {
      // Register for push notifications
      registerPushNotifications(session.user.id).catch(err => {
        debugError('Push setup error:', err);
      });

      // Set up notification listeners
      cleanupListeners = setupNotificationListeners(
        // On notification received (app in foreground)
        (notification) => {
          debugLog('Notification received:', notification);
        },
        // On notification tapped
        (data) => {
          debugLog('Push notification tapped:', data);
          
          if (data?.duel_id) {
            router.push(`/duel/${data.duel_id}` as any);
          } else if (data?.battle_id) {
            router.push(`/battle/${data.battle_id}` as any);
          } else if (data?.type === 'friend_request' || data?.type === 'friend_accepted') {
            router.push({ pathname: '/(tabs)', params: { openFriends: 'true' } } as any);
          } else if (data?.type === 'reaction' || data?.type === 'comment') {
            router.push('/feed' as any);
          }
        }
      );
    });

    return () => {
      handle.cancel();
      if (cleanupListeners) {
        cleanupListeners();
      }
    };
  }, [session?.user?.id]);

  /* ---------------------------------------------
   * 4. DEFERRED REMINDERS
   * ------------------------------------------- */
  useEffect(() => {
    if (!isReady) return;
    
    const handle = InteractionManager.runAfterInteractions(() => {
      const timer = setTimeout(() => initializeDailyReminders(), 300);
      return () => clearTimeout(timer);
    });

    return () => handle.cancel();
  }, [isReady]);

  /* ---------------------------------------------
   * 5. SPLASH SCREEN CONTROL WITH FADE ANIMATION
   * ------------------------------------------- */
  useEffect(() => {
    if (fontsLoaded && isReady) {
      // Hide native splash
      SplashScreen.hideAsync().catch(() => {});
      
      // Wait a bit for content to be ready, then fade out
      const timeout = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }).start(() => {
          // Remove splash screen after animation
          setShowSplash(false);
        });
      }, 300);

      return () => clearTimeout(timeout);
    }
  }, [fontsLoaded, isReady, fadeAnim]);

  /* ---------------------------------------------
   * 6. CUSTOM SPLASH SCREEN - Uses DapLogo component
   * ------------------------------------------- */
  if (!fontsLoaded || !isReady || showSplash) {
    return (
      <View style={styles.splashContainer}>
        <Animated.View style={[styles.splashContent, { opacity: fadeAnim }]}>
          {fontsLoaded ? (
            <DapLogo size="splash" />
          ) : (
            <View style={styles.placeholder} />
          )}
        </Animated.View>
      </View>
    );
  }

  /* ---------------------------------------------
   * 7. APP SHELL - Now with VibeProvider
   * ------------------------------------------- */
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppErrorBoundary>
          <ThemeProvider>
            <VibeProvider>
              <FriendsProvider>
                <StatusBar style="light" />
                <ToastContainer />

                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: '#0F0F0F' },
                    animation: 'fade',
                    animationDuration: 100,
                  }}
                >
                  <Stack.Screen
                    name="(tabs)"
                    options={{ 
                      headerShown: false, 
                      gestureEnabled: false,
                      freezeOnBlur: false,
                    }}
                  />

                  <Stack.Screen
                    name="(auth)"
                    options={{ headerShown: false, gestureEnabled: false }}
                  />

                  <Stack.Screen
                    name="create-duel"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                      animationDuration: 200,
                      gestureDirection: 'vertical',
                    }}
                  />

                  <Stack.Screen name="notifications" />
                  <Stack.Screen name="settings" />
                  <Stack.Screen name="edit-profile" />
                  <Stack.Screen name="achievements" />
                  <Stack.Screen name="social" />
                  <Stack.Screen 
                    name="duel"
                    options={{
                      animation: 'slide_from_right',
                      animationDuration: 200,
                      gestureEnabled: true,
                      fullScreenGestureEnabled: true,
                    }}
                  />
                  <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="user" />
                </Stack>
              </FriendsProvider>
            </VibeProvider>
          </ThemeProvider>
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0F0F0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 100,
    height: 64,
  },
});