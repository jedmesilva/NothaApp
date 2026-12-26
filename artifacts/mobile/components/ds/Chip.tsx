/**
 * Chip — pill-shaped toggle (Notha DS v2.1: #15301f active, #d3d6d5 border inactive).
 */
import React from 'react';
import { Text, StyleSheet, ViewStyle } from 'react-native';
import { palette as C, radii, fontSize, fonts } from '@/constants/theme';
import { ScalePressable } from './ScalePressable';

type Props = {
  label: string;
  active?: boolean;
  onPress?: () => void;
  variant?: 'default' | 'outlined';
  style?: ViewStyle;
};

export function Chip({ label, active = false, onPress, variant = 'default', style }: Props) {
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

const s = StyleSheet.create({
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
  active:   { backgroundColor: C.dark, borderWidth: 1, borderColor: C.dark },
  label:    { fontSize: fontSize.base, fontFamily: fonts.semibold, includeFontPadding: false },
  labelPlain:    { color: C.ink },
  labelOutlined: { color: C.ink },
  labelActive:   { color: '#fff' },
});
