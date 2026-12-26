/**
 * DetailGrid — 2-column data grid used on loan and asset cards.
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { fontSize, fonts } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';

export type DetailItem = {
  label: string;
  value: string;
  sub?: string;
};

type Props = {
  items: DetailItem[];
  context?: 'light' | 'dark';
  style?: ViewStyle;
};

export function DetailGrid({ items, context = 'light', style }: Props) {
  const { colors: C } = useTheme();
  const dark = context === 'dark';

  const labelColor = dark ? C.onDarkMid  : C.inkFaint;
  const valueColor = dark ? '#fff'        : C.ink;
  const subColor   = dark ? C.onDarkMid  : C.inkFaint;
  const borderColor = dark ? C.onDarkBorder : C.line;

  return (
    <View style={[s.grid, { borderTopColor: borderColor }, style]}>
      {items.map((item, i) => (
        <View key={i} style={s.block}>
          <Text style={[s.label, { color: labelColor }]}>{item.label}</Text>
          <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {item.value}
          </Text>
          {item.sub != null && (
            <Text style={[s.sub, { color: subColor }]} numberOfLines={1}>{item.sub}</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    paddingTop: 18,
    rowGap: 16,
    columnGap: 12,
  },
  block: { flexBasis: '44%', flexGrow: 1, minWidth: 118 },
  label: {
    fontSize: fontSize.xs,
    fontFamily: fonts.semibold,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
    marginBottom: 3,
    includeFontPadding: false,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: fontSize.xl,
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
  sub: {
    fontSize: fontSize.xs,
    fontFamily: fonts.regular,
    marginTop: 2,
    includeFontPadding: false,
  },
});
