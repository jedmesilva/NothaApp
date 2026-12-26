/**
 * InfoRows — lista vertical de linhas label/valor separadas por divisórias.
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Info } from 'lucide-react-native';
import { fontSize, fonts, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from './ScalePressable';

export type InfoRowItem = {
  label: string;
  value: string;
  sub?: string;
  onInfo?: () => void;
};

type Props = {
  items: InfoRowItem[];
  style?: ViewStyle;
};

export function InfoRows({ items, style }: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.container, style]}>
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={s.divider} />}
          <View style={s.row}>
            <View style={s.labelGroup}>
              <Text style={s.label}>{item.label}</Text>
              {item.onInfo != null && (
                <ScalePressable
                  variant="small"
                  onPress={item.onInfo}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                >
                  <Info size={14} color={C.inkFaint} strokeWidth={2} />
                </ScalePressable>
              )}
            </View>

            {item.sub != null ? (
              <View style={s.valueGroup}>
                <Text style={s.value} numberOfLines={1} ellipsizeMode="middle">{item.value}</Text>
                <Text style={s.sub}>{item.sub}</Text>
              </View>
            ) : (
              <Text style={s.value} numberOfLines={1} ellipsizeMode="middle">{item.value}</Text>
            )}
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
  },
  divider: { height: 1, backgroundColor: C.line },
  labelGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  label: { fontSize: fontSize.sm, fontFamily: fonts.semibold, color: C.inkFaint, includeFontPadding: false },
  valueGroup: { alignItems: 'flex-end', flexShrink: 1, minWidth: 0 },
  value: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ink, flexShrink: 1, textAlign: 'right', includeFontPadding: false },
  sub: { fontSize: fontSize.xs, fontFamily: fonts.regular, color: C.inkFaint, marginTop: 2, includeFontPadding: false },
});
