import React, { useState, useRef } from 'react';
import { debugLog, debugError } from '../lib/debug';
import {
  View,
  StyleSheet,
  Dimensions,
  FlatList,
  Animated,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Text from '../components/Text';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { haptics } from '../lib/haptics';
import DapLogo from '../components/DapLogo';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const ONBOARDING_KEY = '@dap_onboarding_complete';

// Brand colors
const ORANGE = '#F97316';
const PURPLE = '#A855F7';

type OnboardingSlide = {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  details?: string;
  color: string;
};

const slides: OnboardingSlide[] = [
  {
    id: '1',
    icon: 'flash',
    title: 'Welcome to Dap',
    subtitle: 'Build habits through friendly competition',
    details: 'Challenge friends to duels or go solo — prove yourself with daily photo check-ins',
    color: ORANGE,
  },
  {
    id: '2',
    icon: 'people',
    title: 'Duels',
    subtitle: 'Compete head-to-head with friends',
    details: 'Challenge a friend, set the stakes, and battle it out. Most check-ins wins!',
    color: ORANGE,
  },
  {
    id: '3',
    icon: 'flame',
    title: 'Solo Challenges',
    subtitle: 'Push yourself at your own pace',
    details: 'Build streaks, earn achievements, and hold yourself accountable',
    color: PURPLE,
  },
  {
    id: '4',
    icon: 'camera',
    title: 'Photo Proof',
    subtitle: 'Every check-in needs a photo',
    details: 'Snap a pic to prove you did the habit. No photo = no check-in. Real accountability!',
    color: ORANGE,
  },
  {
    id: '5',
    icon: 'time',
    title: 'Daily Deadline',
    subtitle: 'Check in before midnight',
    details: 'You have until 11:59 PM to submit your photo. Miss the deadline and your streak breaks!',
    color: PURPLE,
  },
  {
    id: '6',
    icon: 'trophy',
    title: 'Win & Earn',
    subtitle: 'Unlock achievements and bragging rights',
    details: 'Complete duels, build streaks, and show off your wins on your profile',
    color: ORANGE,
  },
  {
    id: '7',
    icon: 'rocket',
    title: "Let's Go!",
    subtitle: 'Choose your username to get started',
    details: 'Start a duel with a friend or begin a solo challenge today!',
    color: ORANGE,
  },
];

function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showUsernameScreen, setShowUsernameScreen] = useState(false);
  const [username, setUsername] = useState('');
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;
  const flatListRef = useRef<FlatList>(null);

  const handleNext = () => {
    haptics.light();
    
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowUsernameScreen(true);
    }
  };

  const handleSkip = () => {
    haptics.light();
    setShowUsernameScreen(true);
  };

  const checkUsernameAvailable = async (text: string): Promise<boolean> => {
    if (text.length < 3) return false;
    
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', text)
      .single();
    
    return !data;
  };

  const handleSaveUsername = async () => {
    if (username.length < 3) {
      Alert.alert('Too Short', 'Username must be at least 3 characters');
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      Alert.alert('Invalid Username', 'Only letters, numbers, and underscores allowed');
      return;
    }

    setSaving(true);
    setChecking(true);

    try {
      const available = await checkUsernameAvailable(username);
      
      if (!available) {
        setChecking(false);
        setSaving(false);
        Alert.alert('Username Taken', 'That username is already taken. Try another!');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user');

      const { error } = await supabase
        .from('profiles')
        .update({ username })
        .eq('id', user.id);

      if (error) throw error;

      await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
      
      haptics.success();
      router.replace('/(tabs)');
    } catch (error) {
      debugError('Error saving username:', error);
      Alert.alert('Error', 'Failed to save username. Try again.');
    } finally {
      setSaving(false);
      setChecking(false);
    }
  };

  const renderSlide = ({ item, index }: { item: OnboardingSlide; index: number }) => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    
    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.8, 1, 0.8],
      extrapolate: 'clamp',
    });

    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.4, 1, 0.4],
      extrapolate: 'clamp',
    });

    // First slide shows the logo instead of an icon
    const isFirstSlide = index === 0;
    const isLastSlide = index === slides.length - 1;

    return (
      <View style={[styles.slide, { width }]}>
        {isFirstSlide ? (
          <Animated.View 
            style={[
              styles.logoContainer, 
              { 
                transform: [{ scale }],
                opacity,
              }
            ]}
          >
            <DapLogo size="large" />
          </Animated.View>
        ) : (
          <Animated.View 
            style={[
              styles.iconContainer, 
              { 
                transform: [{ scale }],
                opacity,
              }
            ]}
          >
            <LinearGradient
              colors={item.color === PURPLE 
                ? ['#A855F7', '#7C3AED'] 
                : ['#F97316', '#EA580C']
              }
              style={styles.iconGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name={item.icon as any} size={72} color="white" />
            </LinearGradient>
          </Animated.View>
        )}
        
        <Animated.View style={{ opacity, paddingHorizontal: 40 }}>
          <Text variant="display" weight="bold" center style={styles.title}>
            {item.title}
          </Text>
          <Text variant="body" color="secondary" center style={styles.subtitle}>
            {item.subtitle}
          </Text>
          {item.details && (
            <Text variant="body" center style={[styles.details, { color: 'rgba(255,255,255,0.7)' }]}>
              {item.details}
            </Text>
          )}
        </Animated.View>
      </View>
    );
  };

  const renderDots = () => {
    return (
      <View style={styles.dotsContainer}>
        {slides.map((slide, index) => {
          const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
          
          const dotWidth = scrollX.interpolate({
            inputRange,
            outputRange: [8, 28, 8],
            extrapolate: 'clamp',
          });

          const opacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.3, 1, 0.3],
            extrapolate: 'clamp',
          });

          const backgroundColor = scrollX.interpolate({
            inputRange,
            outputRange: ['#333', slide.color, '#333'],
            extrapolate: 'clamp',
          });

          return (
            <Animated.View
              key={index}
              style={[
                styles.dot,
                {
                  width: dotWidth,
                  opacity,
                  backgroundColor,
                },
              ]}
            />
          );
        })}
      </View>
    );
  };

  const isLastSlide = currentIndex === slides.length - 1;
  const currentColor = slides[currentIndex].color;

  if (showUsernameScreen) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.usernameContainer}>
          <DapLogo size="large" />
          
          <Text variant="display" weight="bold" center style={{ marginTop: 32, marginBottom: 12 }}>
            Choose Your Username
          </Text>
          <Text variant="body" color="secondary" center style={{ marginBottom: 40, paddingHorizontal: 40 }}>
            This is how friends will find and challenge you
          </Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={[styles.input, { borderColor: username.length >= 3 ? ORANGE : '#2C2C2E' }]}
              value={username}
              onChangeText={setUsername}
              placeholder="username"
              placeholderTextColor="#666"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              editable={!saving}
            />
            {checking && <ActivityIndicator size="small" color={ORANGE} style={styles.checkingIcon} />}
          </View>

          <Text variant="caption" color="secondary" center style={{ marginTop: 8, marginBottom: 40 }}>
            3-20 characters • letters, numbers, underscores only
          </Text>

          <TouchableOpacity
            onPress={handleSaveUsername}
            disabled={username.length < 3 || saving}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={username.length >= 3 && !saving 
                ? ['#F97316', '#EA580C'] 
                : ['#333', '#222']
              }
              style={styles.continueButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {saving ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Text variant="body" weight="bold" style={{ color: 'white' }}>
                  Let's Go!
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {!isLastSlide && (
        <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
          <Text variant="body" style={{ color: 'rgba(255,255,255,0.5)' }}>Skip</Text>
        </TouchableOpacity>
      )}

      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrentIndex(index);
        }}
        scrollEventThrottle={16}
      />

      {renderDots()}

      <TouchableOpacity
        onPress={handleNext}
        activeOpacity={0.8}
        style={{ marginHorizontal: 24, marginBottom: 24 }}
      >
        <LinearGradient
          colors={currentColor === PURPLE 
            ? ['#A855F7', '#7C3AED'] 
            : ['#F97316', '#EA580C']
          }
          style={styles.nextButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text variant="body" weight="bold" style={{ color: 'white' }}>
            {isLastSlide ? "Let's Go!" : 'Next'}
          </Text>
          {!isLastSlide && (
            <Ionicons name="arrow-forward" size={20} color="white" />
          )}
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export async function resetOnboarding(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_KEY);
  } catch (error) {
    debugError('Error resetting onboarding:', error);
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  skipButton: {
    position: 'absolute',
    top: 60,
    right: 24,
    zIndex: 10,
    padding: 8,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    marginBottom: 48,
  },
  iconGradient: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  logoContainer: {
    marginBottom: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginBottom: 12,
  },
  subtitle: {
    lineHeight: 24,
    marginBottom: 16,
  },
  details: {
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
    borderRadius: 16,
  },
  usernameContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  inputContainer: {
    width: '100%',
    position: 'relative',
  },
  input: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 20,
    fontSize: 18,
    color: 'white',
    fontFamily: 'InterSemiBold',
    borderWidth: 2,
    borderColor: '#2C2C2E',
  },
  checkingIcon: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -10,
  },
  continueButton: {
    width: '100%',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default function OnboardingScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <OnboardingScreen />
    </ScreenErrorBoundary>
  );
}
