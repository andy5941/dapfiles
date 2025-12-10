import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { emptyState, getButtonStyle, getButtonTextColor, text } from '../lib/designSystem';
import { ColorScheme } from '../lib/ThemeContext';

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onActionPress?: () => void;
  themeColor: ColorScheme;
}

export default function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onActionPress,
  themeColor
}: EmptyStateProps) {
  return (
    <View style={emptyState.container}>
      <Ionicons 
        name={icon} 
        size={80} 
        color="#636366" 
        style={emptyState.icon}
      />
      
      <Text style={emptyState.title}>
        {title}
      </Text>
      
      <Text style={emptyState.subtitle}>
        {subtitle}
      </Text>
      
      {actionLabel && onActionPress && (
        <TouchableOpacity
          style={getButtonStyle(themeColor, 'primary')}
          onPress={onActionPress}
          activeOpacity={0.7}
        >
          <Text style={text.body(getButtonTextColor(themeColor, 'primary'))}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}