import { View, Animated, StyleSheet } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import Text from './Text';
import { colors, spacing } from '../lib/designSystem';
import { getPendingCount } from '../lib/offlineQueue';

/**
 * Offline Indicator Banner
 * 
 * Shows at top of screen when:
 * - Device is offline
 * - There are pending check-ins to sync
 * - Currently syncing
 */

type OfflineStatus = 'online' | 'offline' | 'syncing';

export default function OfflineIndicator() {
  const [status, setStatus] = useState<OfflineStatus>('online');
  const [pendingCount, setPendingCount] = useState(0);
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    // Check initial pending count
    updatePendingCount();

    // Listen for network changes
    const unsubscribe = NetInfo.addEventListener(async (state) => {
      if (state.isConnected) {
        setStatus('online');
        await updatePendingCount();
      } else {
        setStatus('offline');
        await updatePendingCount();
      }
    });

    return () => unsubscribe();
  }, []);

  const updatePendingCount = async () => {
    const count = await getPendingCount();
    setPendingCount(count);
  };

  // Show banner when offline or has pending items
  const shouldShow = status === 'offline' || pendingCount > 0;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: shouldShow ? 0 : -100,
      useNativeDriver: true,
      tension: 50,
      friction: 8,
    }).start();
  }, [shouldShow]);

  if (!shouldShow) return null;

  const getContent = () => {
    if (status === 'offline') {
      return {
        icon: 'cloud-offline-outline' as const,
        text: pendingCount > 0 
          ? `Offline · ${pendingCount} pending` 
          : 'Offline',
        color: colors.semantic.warning,
      };
    }

    if (pendingCount > 0) {
      return {
        icon: 'cloud-upload-outline' as const,
        text: `Syncing ${pendingCount} check-ins...`,
        color: colors.semantic.info,
      };
    }

    return null;
  };

  const content = getContent();
  if (!content) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { 
          backgroundColor: content.color,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Ionicons name={content.icon} size={16} color="white" />
      <Text variant="caption" style={styles.text}>
        {content.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 50, // Clear status bar
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  text: {
    color: 'white',
    fontWeight: '600',
  },
});