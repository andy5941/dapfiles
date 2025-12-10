/**
 * HomeHeader Component
 * 
 * Header for the home screen with friends button, animated logo, and notifications.
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../Text';
import AnimatedDapLogo from '../AnimatedDapLogo';

interface HomeHeaderProps {
  onFriendsPress: () => void;
  onNotificationsPress: () => void;
  pendingRequestsCount: number;
  unreadNotificationsCount: number;
  scrollX?: Animated.Value;
  cardTypes?: ('duel' | 'challenge')[];
  cardWidth?: number;
}

export function HomeHeader({
  onFriendsPress,
  onNotificationsPress,
  pendingRequestsCount,
  unreadNotificationsCount,
  scrollX,
  cardTypes = [],
  cardWidth = 350,
}: HomeHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        <TouchableOpacity 
          onPress={onFriendsPress} 
          style={styles.iconButton}
        >
          <Ionicons name="people-outline" size={24} color="white" />
          {pendingRequestsCount > 0 && (
            <View style={[styles.badge, { backgroundColor: '#22C55E' }]}>
              <Text style={styles.badgeText}>
                {pendingRequestsCount > 9 ? '9+' : pendingRequestsCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
      
      <AnimatedDapLogo 
        size="medium" 
        scrollX={scrollX}
        cardTypes={cardTypes}
        cardWidth={cardWidth}
      />
      
      <View style={styles.headerSide}>
        <TouchableOpacity 
          onPress={onNotificationsPress} 
          style={styles.iconButton}
        >
          <Ionicons name="notifications-outline" size={24} color="white" />
          {unreadNotificationsCount > 0 && (
            <View style={[styles.badge, { backgroundColor: '#F97316' }]}>
              <Text style={styles.badgeText}>
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerSide: {
    width: 50,
    alignItems: 'center',
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#0F0F0F',
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
});

export default HomeHeader;
