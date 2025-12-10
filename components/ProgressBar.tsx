import { View, StyleSheet } from 'react-native';

type Props = {
  progress: number;
  color: string;
};

export default function ProgressBar({ progress, color }: Props) {
  const clampedProgress = Math.min(Math.max(progress, 0), 100);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.bar,
          { width: `${clampedProgress}%`, backgroundColor: color }
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 12,
    backgroundColor: '#1a1a1a',
    borderRadius: 6,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 6,
  },
});