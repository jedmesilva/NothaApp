/**
 * Chip — pill-shaped toggle with dynamic light & dark colors.
 */
import React from 'react';
import { Text, StyleSheet, ViewStyle } from 'react-native';
import { radii, fontSize, fonts, type AppPalette } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from './ScalePressable';

type Props = {
  label: string;
  active?: boolean;
  onPress?: () => void;
  variant?: 'default' | 'outlined';
  style?: ViewStyle;
};

export function Chip({ label, active = false, onPress, variant = 'default', style }: Props) {
  const s = useThemedStyles(makeStyles);
  const isOutlined = variant === 'outlined';
  return (
    <ScalePressable
      style={[
        s.chip,
        isOutlined ? s.outlined : s.plain,
        active && s.active,
        style,
      ]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={[s.label, active ? s.labelActive : isOutlined ? s.labelOutlined : s.labelPlain]}>
        {label}
      </Text>
    </ScalePressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain:    { backgroundColor: C.chipMuted },
  outlined: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  active:   { backgroundColor: C.ctaBg, borderWidth: 1, borderColor: C.ctaBg },
  label:    { fontSize: fontSize.base, fontFamily: fonts.semibold, includeFontPadding: false },
  labelPlain:    { color: C.ink },
  labelOutlined: { color: C.ink },
  labelActive:   { color: C.ctaText },
});
