import React from 'react';
import { Text as RNText, TextProps as RNTextProps, TextStyle } from 'react-native';
import { typography, colors } from '../lib/designSystem';

type TypographyVariant = 'display' | 'heading' | 'body' | 'caption';
type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';
type TextColor = 'primary' | 'secondary' | 'tertiary' | 'inverse';

interface CustomTextProps extends RNTextProps {
  variant?: TypographyVariant;
  weight?: FontWeight;
  color?: TextColor;
  center?: boolean;
}

/**
 * Standardized Text component using design system typography
 * 
 * Usage:
 *   <Text variant="display" weight="bold">Title</Text>
 *   <Text variant="body" color="secondary">Subtitle</Text>
 *   <Text variant="caption">Metadata</Text>
 */
export default function Text({
  variant = 'body',
  weight = 'regular',
  color = 'primary',
  center = false,
  style,
  children,
  ...props
}: CustomTextProps) {
  const variantStyle = typography[variant];
  
  // Get font family based on weight
  const getFontFamily = (w: FontWeight): TextStyle['fontFamily'] => {
    switch (w) {
      case 'regular': return 'Inter_400Regular';
      case 'medium': return 'Inter_500Medium';
      case 'semibold': return 'Inter_600SemiBold';
      case 'bold': return 'Inter_700Bold';
      default: return 'Inter_400Regular';
    }
  };

  const getTextColor = (c: TextColor): string => {
    switch (c) {
      case 'primary': return colors.text.primary;
      case 'secondary': return colors.text.secondary;
      case 'tertiary': return colors.text.tertiary;
      case 'inverse': return colors.text.inverse;
      default: return colors.text.primary;
    }
  };

  const combinedStyle: TextStyle = {
    ...variantStyle,
    color: getTextColor(color), // Apply default color first
    fontFamily: getFontFamily(weight),
    ...(center && { textAlign: 'center' }),
    ...(typeof style === 'object' ? style : {}), // Apply custom styles last (can override color)
  };

  return (
    <RNText style={combinedStyle} {...props}>
      {children}
    </RNText>
  );
}