import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from './Text';
import { HABIT_TEMPLATES, HabitTemplate } from '../lib/habitTemplates';
import { haptics } from '../lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function HabitTemplatesBrowser({ visible, onClose }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Reset category when modal closes
  useEffect(() => {
    if (!visible) {
      setSelectedCategory(null);
    }
  }, [visible]);

  const categories = [
    { id: 'all', name: 'All', icon: 'apps', color: '#F97316' },
    { id: 'sports', name: 'Sports', icon: 'trophy', color: '#F97316' },
    { id: 'fitness', name: 'Fitness', icon: 'barbell', color: '#EF4444' },
    { id: 'health', name: 'Health', icon: 'heart', color: '#22C55E' },
    { id: 'productivity', name: 'Productivity', icon: 'briefcase', color: '#3B82F6' },
    { id: 'learning', name: 'Learning', icon: 'book', color: '#8B5CF6' },
    { id: 'lifestyle', name: 'Lifestyle', icon: 'sunny', color: '#F59E0B' },
  ];

  const filteredTemplates = selectedCategory && selectedCategory !== 'all'
    ? HABIT_TEMPLATES.filter(t => t.category === selectedCategory)
    : HABIT_TEMPLATES;

  const handleTemplatePress = (template: HabitTemplate) => {
    haptics.medium();
    
    // Close modal first
    onClose();
    
    // Then navigate after a short delay to ensure modal is closed
    setTimeout(() => {
      router.push({
        pathname: '/create-duel',
        params: {
          habitName: template.name,
          duration: template.suggestedDuration.toString(),
          wager: template.suggestedWager,
          templateId: template.id,
        },
      });
    }, 50);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={28} color="white" />
          </TouchableOpacity>
          <Text variant="heading" weight="bold">Habit Templates</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Category Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoriesScroll}
          contentContainerStyle={styles.categoriesContent}
        >
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryChip,
                selectedCategory === category.id && { 
                  backgroundColor: category.color,
                  borderColor: category.color,
                }
              ]}
              onPress={() => {
                haptics.light();
                setSelectedCategory(category.id === selectedCategory ? null : category.id);
              }}
            >
              <Ionicons 
                name={category.icon as any} 
                size={18} 
                color={selectedCategory === category.id ? 'white' : category.color} 
              />
              <Text 
                variant="body" 
                weight="semibold" 
                style={{ 
                  marginLeft: 6,
                  color: selectedCategory === category.id ? 'white' : category.color 
                }}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Templates List */}
        <ScrollView 
          style={styles.templatesList}
          contentContainerStyle={styles.templatesContent}
          showsVerticalScrollIndicator={false}
        >
          <Text variant="caption" color="secondary" style={{ marginBottom: 16, paddingHorizontal: 20 }}>
            {filteredTemplates.length} template{filteredTemplates.length !== 1 ? 's' : ''}
          </Text>
          
          <View style={styles.templatesGrid}>
            {filteredTemplates.map((template) => (
              <TouchableOpacity 
                key={template.id} 
                style={styles.templateCard}
                activeOpacity={0.8}
                onPress={() => handleTemplatePress(template)}
              >
                <LinearGradient
                  colors={[`${template.color}20`, `${template.color}10`]}
                  style={styles.cardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <View style={styles.cardContent}>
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
            ))}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  closeButton: {
    padding: 4,
  },
  categoriesScroll: {
    flexGrow: 0,
    marginTop: 16,
  },
  categoriesContent: {
    paddingHorizontal: 20,
    gap: 10,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  templatesList: {
    flex: 1,
    marginTop: 20,
  },
  templatesContent: {
    paddingBottom: 20,
  },
  templatesGrid: {
    gap: 0,
  },
  templateCard: {
    marginBottom: 12,
    marginHorizontal: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardGradient: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardContent: {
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