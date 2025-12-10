import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Easing, ViewStyle } from 'react-native';

type SkeletonProps = {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
};

export function Skeleton({ 
  width = '100%', 
  height = 20, 
  borderRadius = 8,
  style 
}: SkeletonProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1500,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    shimmer.start();
    return () => shimmer.stop();
  }, []);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200],
  });

  return (
    <View 
      style={[
        styles.skeleton, 
        { width: width as any, height, borderRadius },
        style
      ]}
    >
      <Animated.View
        style={[
          styles.shimmer,
          { transform: [{ translateX }] },
        ]}
      />
    </View>
  );
}

// Pre-built skeleton layouts
export function DuelCardSkeleton() {
  return (
    <View style={styles.duelCard}>
      <View style={styles.duelHeader}>
        <Skeleton width={200} height={22} />
        <Skeleton width={80} height={24} borderRadius={12} />
      </View>
      <Skeleton width={150} height={28} style={{ marginVertical: 12 }} />
      <View style={{ gap: 8 }}>
        <View style={styles.progressRow}>
          <Skeleton width={60} height={16} />
          <Skeleton width={40} height={16} />
        </View>
        <Skeleton height={6} borderRadius={3} />
        <View style={[styles.progressRow, { marginTop: 8 }]}>
          <Skeleton width={80} height={16} />
          <Skeleton width={40} height={16} />
        </View>
        <Skeleton height={6} borderRadius={3} />
      </View>
    </View>
  );
}

export function FeedItemSkeleton() {
  return (
    <View style={styles.feedItem}>
      <View style={styles.feedHeader}>
        <Skeleton width={40} height={40} borderRadius={20} />
        <View style={{ flex: 1, gap: 6 }}>
          <Skeleton width="80%" height={16} />
          <Skeleton width={100} height={14} />
        </View>
      </View>
      <Skeleton height={250} borderRadius={12} style={{ marginVertical: 12 }} />
      <View style={styles.feedActions}>
        <Skeleton width={50} height={24} borderRadius={12} />
        <Skeleton width={50} height={24} borderRadius={12} />
      </View>
    </View>
  );
}

export function ProfileSkeleton() {
  return (
    <View style={styles.profile}>
      {/* Avatar */}
      <Skeleton width={100} height={100} borderRadius={50} style={{ alignSelf: 'center' }} />
      <Skeleton width={120} height={24} style={{ alignSelf: 'center', marginTop: 16 }} />
      <Skeleton width={180} height={16} style={{ alignSelf: 'center', marginTop: 8 }} />
      
      {/* Stats */}
      <View style={styles.statsRow}>
        <Skeleton width="48%" height={90} borderRadius={16} />
        <Skeleton width="48%" height={90} borderRadius={16} />
      </View>
      <Skeleton height={50} borderRadius={12} style={{ marginTop: 12 }} />
      
      {/* Achievements */}
      <Skeleton width={150} height={24} style={{ marginTop: 28 }} />
      <View style={styles.achievementsRow}>
        <Skeleton width={70} height={90} borderRadius={12} />
        <Skeleton width={70} height={90} borderRadius={12} />
        <Skeleton width={70} height={90} borderRadius={12} />
        <Skeleton width={70} height={90} borderRadius={12} />
      </View>
    </View>
  );
}

export function NotificationSkeleton() {
  return (
    <View style={styles.notification}>
      <Skeleton width={44} height={44} borderRadius={22} />
      <View style={{ flex: 1, gap: 6 }}>
        <Skeleton width="70%" height={16} />
        <Skeleton width="90%" height={14} />
      </View>
    </View>
  );
}

export function AchievementSkeleton() {
  return (
    <View style={styles.achievement}>
      <Skeleton width={60} height={60} borderRadius={30} />
      <Skeleton width={70} height={14} style={{ marginTop: 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: '#1A1A1A',
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  duelCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  duelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  feedItem: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  feedHeader: {
    flexDirection: 'row',
    gap: 12,
  },
  feedActions: {
    flexDirection: 'row',
    gap: 16,
  },
  profile: {
    paddingHorizontal: 20,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  achievementsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  notification: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  achievement: {
    alignItems: 'center',
    width: 80,
  },
});

export default Skeleton;