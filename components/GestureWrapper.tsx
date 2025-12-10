import React from 'react';
import { View, StyleSheet, Platform, PanResponder, Animated } from 'react-native';
import { useRouter } from 'expo-router';

type Props = {
  children: React.ReactNode;
};

/**
 * Wrapper that adds swipe-to-go-back gesture to any screen
 * Works on iOS with left-edge swipe
 */
export default function GestureWrapper({ children }: Props) {
  const router = useRouter();
  const translateX = React.useRef(new Animated.Value(0)).current;
  const [isPanning, setIsPanning] = React.useState(false);

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
        // Only trigger if swipe starts from left edge (within 20px)
        return Platform.OS === 'ios' && evt.nativeEvent.pageX < 20;
      },
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only trigger for horizontal swipes from left edge
        return (
          Platform.OS === 'ios' &&
          evt.nativeEvent.pageX < 20 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) &&
          gestureState.dx > 0
        );
      },
      onPanResponderGrant: () => {
        setIsPanning(true);
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dx > 0) {
          translateX.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        setIsPanning(false);
        
        // If swiped more than 50% of screen width, go back
        if (gestureState.dx > 150 || gestureState.vx > 0.5) {
          Animated.timing(translateX, {
            toValue: 400,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            router.back();
            translateX.setValue(0);
          });
        } else {
          // Snap back
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 10,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        setIsPanning(false);
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <Animated.View
        style={[
          styles.content,
          {
            transform: [{ translateX }],
          },
        ]}
      >
        {children}
      </Animated.View>
      {isPanning && (
        <View style={styles.previousScreenPeek} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  previousScreenPeek: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 20,
    backgroundColor: '#000',
  },
});