import React from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

interface AnimatedDapLogoProps {
  size?: 'small' | 'medium' | 'large';
  scrollX: Animated.Value;
  cardTypes: ('duel' | 'challenge')[];
  cardWidth: number;
}

const SIZES = {
  small: 40,
  medium: 64,
  large: 80,
};

export default function AnimatedDapLogo({ 
  size = 'medium', 
  scrollX, 
  cardTypes,
  cardWidth 
}: AnimatedDapLogoProps) {
  const dimension = SIZES[size];
  
  // If no cards or only 1 card, show static logo based on type
  if (cardTypes.length <= 1) {
    const showPurple = cardTypes.length === 1 && cardTypes[0] === 'challenge';
    return (
      <View style={[styles.container, { width: dimension, height: dimension }]}>
        <Image
          source={showPurple 
            ? require('../assets/dap-icon-purple.png')
            : require('../assets/dap-icon.png')
          }
          style={[styles.logo, { width: dimension, height: dimension }]}
          contentFit="contain"
        />
      </View>
    );
  }

  // Calculate purple opacity based on scroll position and card types
  // When on a challenge card, purple should be 1, on duel card, purple should be 0
  const purpleOpacity = scrollX.interpolate({
    inputRange: cardTypes.map((_, i) => i * cardWidth),
    outputRange: cardTypes.map(type => type === 'challenge' ? 1 : 0),
    extrapolate: 'clamp',
  });

  const orangeOpacity = scrollX.interpolate({
    inputRange: cardTypes.map((_, i) => i * cardWidth),
    outputRange: cardTypes.map(type => type === 'challenge' ? 0 : 1),
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.container, { width: dimension, height: dimension }]}>
      {/* Orange logo (base) */}
      <Animated.View style={[styles.logoWrapper, { opacity: orangeOpacity }]}>
        <Image
          source={require('../assets/dap-icon.png')}
          style={[styles.logo, { width: dimension, height: dimension }]}
          contentFit="contain"
        />
      </Animated.View>
      
      {/* Purple logo (overlay) */}
      <Animated.View style={[styles.logoWrapper, styles.overlay, { opacity: purpleOpacity }]}>
        <Image
          source={require('../assets/dap-icon-purple.png')}
          style={[styles.logo, { width: dimension, height: dimension }]}
          contentFit="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  logoWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  overlay: {
    position: 'absolute',
  },
  logo: {
    // Logo styles
  },
});