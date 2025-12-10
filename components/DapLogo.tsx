import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

type Props = {
  size?: 'small' | 'medium' | 'large' | 'xlarge' | 'splash';
  showIcon?: boolean;
};

const SIZES = {
  small: { 
    fontSize: 32, 
    letterSpacing: -1.5,
    iconSize: 40,
    gap: 8,
  },
  medium: { 
    fontSize: 48, 
    letterSpacing: -2,
    iconSize: 64,
    gap: 12,
  },
  large: { 
    fontSize: 64, 
    letterSpacing: -3,
    iconSize: 80,
    gap: 14,
  },
  xlarge: { 
    fontSize: 80, 
    letterSpacing: -4,
    iconSize: 96,
    gap: 16,
  },
  splash: {
    fontSize: 96,
    letterSpacing: -5,
    iconSize: 140,  // BIG for splash screen!
    gap: 20,
  },
};

export default function DapLogo({ size = 'medium', showIcon = true }: Props) {
  const { fontSize, letterSpacing, iconSize, gap } = SIZES[size];

  // Text only (if explicitly requested)
  if (!showIcon) {
    return (
      <Text style={[styles.text, { fontSize, letterSpacing }]}>
        dap
      </Text>
    );
  }

  // Icon only (default)
  return (
    <View style={styles.container}>
      <Image 
        source={require('../assets/icon.png')}
        style={[styles.icon, { width: iconSize, height: iconSize }]}
        contentFit="contain"
        transition={0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    backgroundColor: 'transparent',
  },
  text: {
    fontFamily: 'Inter_700Bold',
    color: '#F97316',
  },
});