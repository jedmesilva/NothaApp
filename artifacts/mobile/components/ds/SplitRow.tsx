/**
 * SplitRow — two-column metric row (label above value, left and right-aligned).
 *
 * Used on offer cards and asset cards to show e.g.:
 *   "VALOR PEDIDO / R$ 5.000"   |   "DISPONÍVEL / R$ 1.900"
 *
 * context="light" (default) — ink palette
 * context="dark"             — on-dark white palette
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { palette as C, fontSize, fonts } from '@/constants/theme';

export type SplitCol = {
  label: string;
  value: string;
};

type Props = {
  left: SplitCol;
  right: SplitCol;
  context?: 'light' | 'dark';
  style?: ViewStyle;
};

export function SplitRow({ left, right, context = 'light', style }: Props) {
  const dark = context === 'dark';
  const labelColor = dark ? C.onDarkFaint : C.inkFaint;
  const valueColor = dark ? '#fff' : C.ink;

  return (
    <View style={[s.row, style]}>
      <View style={s.colLeft}>
        <Text style={[s.label, { color: labelColor }]} numberOfLines={1}>{left.label}</Text>
        <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {left.value}
        </Text>
      </View>
      <View style={s.colRight}>
        <Text style={[s.label, { color: labelColor }]} numberOfLines={1}>{right.label}</Text>
        <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {right.value}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 22 },
  colLeft: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  colRight: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  label: {
    fontSize: fontSize.xs,
    fontFamily: fonts.semibold,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    marginBottom: 4,
    includeFontPadding: false,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: fontSize['5xl'],
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
});
