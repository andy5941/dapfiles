import React, { useRef, useState } from 'react';
import { debugLog, debugError } from '../lib/debug';
import { TouchableOpacity, Animated, StyleSheet, Text, View, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { haptics } from '../lib/haptics';
import ConfettiCannon from 'react-native-confetti-cannon';

const { width, height } = Dimensions.get('window');

type Props = {
  onPress: () => void;
  disabled?: boolean;
  text: string;
  icon?: keyof typeof Ionicons.glyphMap;
  color: string;
  textColor: string;
};

export default function PremiumButton({
  onPress,
  disabled = false,
  text,
  icon,
  color,
  textColor,
}: Props) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const [showConfetti, setShowConfetti] = useState(false);

  const handlePressIn = () => {
    if (disabled) return;
    // Haptic feedback on press
    haptics.heavy();
    
    // Scale down animation
    Animated.spring(scaleAnim, {
      toValue: 0.90,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    // Scale back up
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 12,
    }).start();
  };

  const handlePress = () => {
    if (disabled) return;

    debugLog('🎉 BUTTON PRESSED - FIRING CELEBRATION!');

    // SUCCESS haptic - feels AMAZING
    haptics.success();

    // EXPLOSIVE animations
    Animated.parallel([
      // BIG pulse
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(pulseAnim, {
          toValue: 1,
          friction: 4,
          tension: 40,
          useNativeDriver: true,
        }),
      ]),
      // Glow effect
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: false,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: false,
        }),
      ]),
    ]).start();

    // CONFETTI! 🎉
    debugLog('🎊 SHOWING CONFETTI');
    setShowConfetti(true);
    setTimeout(() => {
      debugLog('🎊 HIDING CONFETTI');
      setShowConfetti(false);
    }, 3000);

    onPress();
  };

  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.8],
  });

  const glowScale = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });

  return (
    <View style={styles.wrapper}>
      {/* Confetti explosion - RENDER FIRST, ON TOP */}
      {showConfetti && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <ConfettiCannon
            count={150}
            origin={{ x: width / 2, y: 400 }}
            autoStart={true}
            fadeOut={true}
            fallSpeed={2500}
            explosionSpeed={600}
            colors={['#BE5103', '#FF6B1A', '#FFD700', '#FF1493', '#00FF00', '#00BFFF']}
          />
        </View>
      )}

      <Animated.View
        style={[
          styles.container,
          {
            transform: [
              { scale: Animated.multiply(scaleAnim, pulseAnim) },
            ],
          },
        ]}
      >
        {/* Glow ring */}
        <Animated.View
          style={[
            styles.glowRing,
            {
              borderColor: color,
              opacity: glowOpacity,
              transform: [{ scale: glowScale }],
            },
          ]}
        />

        <TouchableOpacity
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={handlePress}
          disabled={disabled}
          activeOpacity={0.85}
          style={[
            styles.button,
            { backgroundColor: color },
            disabled && styles.disabled,
          ]}
        >
          {/* Shine effect overlay */}
          {!disabled && (
            <View style={styles.shineOverlay} />
          )}
          
          {icon && (
            <Ionicons name={icon} size={32} color={textColor} />
          )}
          <Text style={[styles.text, { color: textColor }]}>{text}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: 30,
    position: 'relative',
    zIndex: 1,
  },
  container: {
    width: '100%',
    position: 'relative',
  },
  glowRing: {
    position: 'absolute',
    top: -6,
    left: -6,
    right: -6,
    bottom: -6,
    borderRadius: 22,
    borderWidth: 6,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 24,
    paddingHorizontal: 32,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  disabled: {
    opacity: 0.65,
  },
  text: {
    fontSize: 20,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  shineOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
});