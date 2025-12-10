import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, StyleSheet, TouchableOpacity, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { haptics } from '../lib/haptics';

type ReactionButtonProps = {
  reacted: boolean;
  count: number;
  onPress: () => void;
};

// Individual floating particle
const FloatingParticle = ({ delay, onComplete }: { delay: number; onComplete: () => void }) => {
  const translateY = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.5)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const randomX = (Math.random() - 0.5) * 60;
    const randomRotate = (Math.random() - 0.5) * 2;

    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -80 - Math.random() * 40,
          duration: 800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: randomX,
          duration: 800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.delay(400),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1.2,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 0.8,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(rotate, {
          toValue: randomRotate,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    ]).start(onComplete);
  }, []);

  const rotateInterpolate = rotate.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-30deg', '30deg'],
  });

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          opacity,
          transform: [
            { translateY },
            { translateX },
            { scale },
            { rotate: rotateInterpolate },
          ],
        },
      ]}
    >
      <Ionicons name="flame" size={20} color="#F97316" />
    </Animated.View>
  );
};

export default function ReactionButton({ reacted, count, onPress }: ReactionButtonProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const [particles, setParticles] = useState<number[]>([]);

  const handlePress = () => {
    if (!reacted) {
      // Burst animation
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.4,
          duration: 100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 5,
          useNativeDriver: true,
        }),
      ]).start();

      // Create particles
      const newParticles = Array.from({ length: 6 }, () => Date.now() + Math.random());
      setParticles(newParticles);

      // Haptic
      haptics.medium();
    } else {
      // Simple scale for unreact
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();

      haptics.light();
    }

    onPress();
  };

  const removeParticle = (id: number) => {
    setParticles(prev => prev.filter(p => p !== id));
  };

  return (
    <View style={styles.container}>
      {/* Floating particles */}
      {particles.map((id, index) => (
        <FloatingParticle 
          key={id} 
          delay={index * 50} 
          onComplete={() => removeParticle(id)} 
        />
      ))}

      <TouchableOpacity
        onPress={handlePress}
        style={styles.button}
        activeOpacity={0.7}
      >
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <Ionicons
            name={reacted ? 'flame' : 'flame-outline'}
            size={22}
            color={reacted ? '#F97316' : '#6B6B6B'}
          />
        </Animated.View>
        {count > 0 && (
          <Text 
            variant="caption" 
            weight={reacted ? 'semibold' : 'normal'}
            style={{ color: reacted ? '#F97316' : '#6B6B6B' }}
          >
            {count}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  particle: {
    position: 'absolute',
    top: 0,
    left: 8,
    zIndex: 10,
  },
});