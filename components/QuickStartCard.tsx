import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from './Text';
import { HabitTemplate } from '../lib/habitTemplates';
import { haptics } from '../lib/haptics';

type Props = {
  template: HabitTemplate;
};

export default function QuickStartCard({ template }: Props) {
  const router = useRouter();

  const handlePress = () => {
    haptics.medium();
    
    // Navigate to create-duel with pre-filled data
    router.push({
      pathname: '/create-duel',
      params: {
        habitName: template.name,
        duration: template.suggestedDuration.toString(),
        wager: template.suggestedWager,
        templateId: template.id,
      },
    });
  };

  return (
    <TouchableOpacity 
      style={styles.container}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[`${template.color}20`, `${template.color}10`]}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.content}>
          {/* Icon */}
          <View style={[styles.iconContainer, { backgroundColor: template.color }]}>
            <Ionicons name={template.icon as any} size={28} color="white" />
          </View>

          {/* Content */}
          <View style={styles.textContent}>
            <Text variant="body" weight="semibold" numberOfLines={1}>
              {template.name}
            </Text>
            <Text variant="caption" color="secondary" numberOfLines={1}>
              {template.suggestedDuration} days • {template.suggestedWager}
            </Text>
          </View>

          {/* Arrow */}
          <Ionicons name="chevron-forward" size={20} color="#666" />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  gradient: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  textContent: {
    flex: 1,
    gap: 4,
  },
});