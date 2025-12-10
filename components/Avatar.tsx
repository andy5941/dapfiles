import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Text from './Text';

type AvatarProps = {
  uri?: string | null;
  username?: string;
  size?: number;
  backgroundColor?: string;
};

export default function Avatar({ uri, username, size = 40, backgroundColor = '#D4AF37' }: AvatarProps) {
  const initial = username?.charAt(0).toUpperCase() || 'U';
  const accessibilityLabel = username ? `${username}'s profile picture` : 'Profile picture';

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
        contentFit="cover"
        transition={200}
        cachePolicy="memory-disk"
        accessible={true}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      />
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}
      accessible={true}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Text
        style={[
          styles.initial,
          {
            fontSize: size * 0.4,
          },
        ]}
      >
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: '#2C2C2E',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: 'white',
    fontWeight: 'bold',
  },
});