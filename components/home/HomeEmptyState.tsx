/**
 * HomeEmptyState Component
 * 
 * Shown when user has no active duels or challenges.
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../Text';

interface HomeEmptyStateProps {
  onStartChallenge: () => void;
}

export function HomeEmptyState({ onStartChallenge }: HomeEmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons name="shield" size={48} color="#666" />
      </View>
      
      <Text variant="title" weight="bold" center style={styles.title}>
        No Active Duels
      </Text>
      
      <Text variant="body" color="secondary" center style={styles.subtitle}>
        Challenge a friend or start a solo streak!
      </Text>
      
      <TouchableOpacity
        onPress={onStartChallenge}
        style={styles.button}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={20} color="white" />
        <Text variant="body" weight="bold" style={styles.buttonText}>
          Start a Challenge
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    marginTop: 20,
  },
  subtitle: {
    marginTop: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 24,
  },
  buttonText: {
    color: 'white',
    marginLeft: 8,
  },
});

export default HomeEmptyState;
