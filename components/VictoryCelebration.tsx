import React, { useEffect, useRef } from 'react';
import { 
  View, 
  Modal, 
  StyleSheet, 
  Animated, 
  Easing,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import Button from './Button';
import { haptics } from '../lib/haptics';
import ConfettiCannon from 'react-native-confetti-cannon';

const { width, height } = Dimensions.get('window');

type VictoryCelebrationProps = {
  visible: boolean;
  onClose: () => void;
  habitName: string;
  opponentName: string;
  wager?: string;
  isWin: boolean; // true = you won, false = draw
};

export default function VictoryCelebration({ 
  visible, 
  onClose, 
  habitName, 
  opponentName,
  wager,
  isWin 
}: VictoryCelebrationProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const trophyBounce = useRef(new Animated.Value(0)).current;
  const confettiRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      // Haptic celebration
      haptics.success();
      
      // Delayed haptic pattern for extra celebration feel
      setTimeout(() => haptics.heavy(), 200);
      setTimeout(() => haptics.medium(), 400);
      setTimeout(() => haptics.light(), 600);

      // Modal scale in
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();

      // Trophy rotation
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.back(2)),
        useNativeDriver: true,
      }).start();

      // Trophy bounce loop
      const bounce = Animated.loop(
        Animated.sequence([
          Animated.timing(trophyBounce, {
            toValue: -10,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(trophyBounce, {
            toValue: 0,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      bounce.start();

      // Shoot confetti
      setTimeout(() => {
        confettiRef.current?.start();
      }, 300);

      return () => bounce.stop();
    } else {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
    }
  }, [visible]);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-30deg', '0deg'],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Confetti */}
        <ConfettiCannon
          ref={confettiRef}
          count={150}
          origin={{ x: width / 2, y: -20 }}
          fadeOut
          autoStart={false}
          colors={['#F97316', '#22C55E', '#FFD700', '#EF4444', '#3B82F6', '#8B5CF6']}
          explosionSpeed={400}
          fallSpeed={3000}
        />

        <Animated.View 
          style={[
            styles.modal,
            { transform: [{ scale: scaleAnim }] }
          ]}
        >
          {/* Trophy Icon */}
          <Animated.View 
            style={[
              styles.trophyContainer,
              { 
                transform: [
                  { rotate },
                  { translateY: trophyBounce }
                ] 
              }
            ]}
          >
            <View style={styles.trophyGlow} />
            <Ionicons 
              name={isWin ? "trophy" : "hand-left"} 
              size={80} 
              color="#FFD700" 
            />
          </Animated.View>

          {/* Title */}
          <Text variant="display" weight="bold" center style={styles.title}>
            {isWin ? '🎉 VICTORY! 🎉' : '🤝 DRAW!'}
          </Text>

          {/* Subtitle */}
          <Text variant="heading" color="secondary" center style={styles.subtitle}>
            {isWin 
              ? `You defeated @${opponentName}!` 
              : `You and @${opponentName} tied!`
            }
          </Text>

          {/* Habit completed */}
          <View style={styles.habitBadge}>
            <Text variant="body" weight="semibold" center>
              {habitName}
            </Text>
          </View>

          {/* Wager won */}
          {wager && isWin && (
            <View style={styles.wagerWon}>
              <Ionicons name="gift" size={24} color="#F97316" />
              <Text variant="body" weight="bold" style={{ color: '#F97316' }}>
                You won: {wager}
              </Text>
            </View>
          )}

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text variant="display" weight="bold" style={{ color: '#22C55E' }}>
                +1
              </Text>
              <Text variant="caption" color="secondary">Win</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text variant="display" weight="bold" style={{ color: '#F97316' }}>
                🔥
              </Text>
              <Text variant="caption" color="secondary">Streak</Text>
            </View>
          </View>

          {/* Close Button */}
          <Button 
            title="Continue" 
            onPress={onClose}
            style={styles.continueButton}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modal: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    padding: 32,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  trophyContainer: {
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  title: {
    marginBottom: 8,
  },
  subtitle: {
    marginBottom: 16,
  },
  habitBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginBottom: 16,
  },
  wagerWon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  stat: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  continueButton: {
    width: '100%',
  },
});