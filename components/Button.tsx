import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle, ActivityIndicator, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { haptics } from '../lib/haptics';

// Inline styles
const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, '2xl': 24 };
const colors = {
  primary: { DEFAULT: '#BE5103' },
  background: { secondary: '#2C2C2E' },
  text: { primary: '#FFFFFF' },
};
const borderRadius = { md: 12 };
const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
};
const typography = {
  sizes: { sm: 13, md: 17, lg: 20 },
  weights: { semibold: '600' as const },
};

type ButtonProps = {
  onPress: () => void;
  text: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
  haptic?: boolean;
  // Accessibility
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export default function Button({
  onPress,
  text,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  disabled = false,
  loading = false,
  style,
  textStyle,
  fullWidth = false,
  haptic = true,
  accessibilityLabel,
  accessibilityHint,
}: ButtonProps) {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled || loading) return;
    if (haptic) {
      haptics.light();
    }
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 8,
    }).start();
  };

  const handlePress = () => {
    if (disabled || loading) return;
    onPress();
  };

  const getButtonStyle = () => {
    const base = [styles.button, styles[`button_${size}`]];
    
    if (variant === 'primary') base.push(styles.button_primary);
    if (variant === 'secondary') base.push(styles.button_secondary);
    if (variant === 'ghost') base.push(styles.button_ghost);
    if (fullWidth) base.push(styles.button_fullWidth);
    if (disabled) base.push(styles.button_disabled);
    
    return base;
  };

  const getTextStyle = () => {
    const base = [styles.text, styles[`text_${size}`]];
    
    if (variant === 'primary') base.push(styles.text_primary);
    if (variant === 'secondary') base.push(styles.text_secondary);
    if (variant === 'ghost') base.push(styles.text_ghost);
    
    return base;
  };

  const getIconSize = () => {
    if (size === 'sm') return 18;
    if (size === 'lg') return 28;
    return 22;
  };

  const getIconColor = () => {
    if (variant === 'primary') return colors.text.primary;
    if (variant === 'secondary') return colors.text.primary;
    return colors.primary.DEFAULT;
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={[...getButtonStyle(), style]}
        activeOpacity={0.9}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || text}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: disabled || loading }}
      >
        {loading ? (
          <ActivityIndicator color={getIconColor()} />
        ) : (
          <>
            {icon && iconPosition === 'left' && (
              <Ionicons 
                name={icon} 
                size={getIconSize()} 
                color={getIconColor()}
                style={{ marginRight: spacing.sm }}
              />
            )}
            <Text style={[...getTextStyle(), textStyle]}>{text}</Text>
            {icon && iconPosition === 'right' && (
              <Ionicons 
                name={icon} 
                size={getIconSize()} 
                color={getIconColor()}
                style={{ marginLeft: spacing.sm }}
              />
            )}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
  },
  
  // Sizes
  button_sm: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  button_md: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  button_lg: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing['2xl'],
  },
  
  // Variants
  button_primary: {
    backgroundColor: colors.primary.DEFAULT,
    ...shadows.md,
  },
  button_secondary: {
    backgroundColor: colors.background.secondary,
    ...shadows.sm,
  },
  button_ghost: {
    backgroundColor: 'transparent',
  },
  
  // States
  button_disabled: {
    opacity: 0.5,
  },
  button_fullWidth: {
    width: '100%',
  },
  
  // Text
  text: {
    fontWeight: typography.weights.semibold,
  },
  text_sm: {
    fontSize: typography.sizes.sm,
  },
  text_md: {
    fontSize: typography.sizes.md,
  },
  text_lg: {
    fontSize: typography.sizes.lg,
  },
  text_primary: {
    color: colors.text.primary,
  },
  text_secondary: {
    color: colors.text.primary,
  },
  text_ghost: {
    color: colors.primary.DEFAULT,
  },
});