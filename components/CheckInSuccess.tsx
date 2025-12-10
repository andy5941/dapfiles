import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Easing, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { haptics } from '../lib/haptics';

const { width } = Dimensions.get('window');

type CheckInSuccessProps = {
  visible: boolean;
  streak: number;
  dayNumber: number;
  totalDays: number;
  onComplete: () => void;
};

// Particle that shoots out
const Particle = ({ delay, angle }: { delay: number; angle: number }) => {
  const progress = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.timing(progress, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const distance = 100;
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.cos(angle) * distance],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.sin(angle) * distance],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0, 1, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.5, 1, 0.3],
  });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    >
      <Ionicons name="flame" size={24} color="#F97316" />
    </Animated.View>
  );
};

export default function CheckInSuccess({ 
  visible, 
  streak, 
  dayNumber, 
  totalDays, 
  onComplete 
}: CheckInSuccessProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const checkScale = useRef(new Animated.Value(0)).current;
  const streakScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Haptic celebration pattern
      haptics.success();
      setTimeout(() => haptics.medium(), 150);
      setTimeout(() => haptics.light(), 300);

      // Main animations
      Animated.parallel([
        // Fade in background
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        // Scale up circle
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        // Spin and land
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.back(1.5)),
          useNativeDriver: true,
        }),
      ]).start();

      // Checkmark pop
      setTimeout(() => {
        Animated.spring(checkScale, {
          toValue: 1,
          tension: 100,
          friction: 5,
          useNativeDriver: true,
        }).start();
      }, 300);

      // Streak pop
      setTimeout(() => {
        Animated.spring(streakScale, {
          toValue: 1,
          tension: 100,
          friction: 5,
          useNativeDriver: true,
        }).start();
      }, 500);

      // Auto dismiss
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 0.8,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(onComplete);
      }, 2000);
    }
  }, [visible]);

  if (!visible) return null;

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Generate particles at different angles
  const particles = Array.from({ length: 8 }, (_, i) => ({
    angle: (i * Math.PI * 2) / 8,
    delay: i * 30,
  }));

  return (
    <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
      <Animated.View 
        style={[
          styles.container,
          { transform: [{ scale: scaleAnim }] }
        ]}
      >
        {/* Particles */}
        <View style={styles.particleContainer}>
          {particles.map((p, i) => (
            <Particle key={i} angle={p.angle} delay={p.delay} />
          ))}
        </View>

        {/* Main circle */}
        <Animated.View 
          style={[
            styles.circle,
            { transform: [{ rotate }] }
          ]}
        >
          <Animated.View style={{ transform: [{ scale: checkScale }] }}>
            <Ionicons name="checkmark" size={64} color="white" />
          </Animated.View>
        </Animated.View>

        {/* Text content */}
        <Text variant="title" weight="bold" center style={styles.title}>
          Day {dayNumber} Complete!
        </Text>

        <Animated.View 
          style={[
            styles.streakContainer,
            { transform: [{ scale: streakScale }] }
          ]}
        >
          <Ionicons name="flame" size={24} color="#F97316" />
          <Text variant="heading" weight="bold" style={{ color: '#F97316' }}>
            {streak} Day Streak
          </Text>
        </Animated.View>

        <Text variant="caption" color="secondary" center style={styles.progress}>
          {totalDays - dayNumber} days to go
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  container: {
    alignItems: 'center',
  },
  particleContainer: {
    position: 'absolute',
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    marginBottom: 12,
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginBottom: 16,
  },
  progress: {
    marginTop: 8,
  },
});