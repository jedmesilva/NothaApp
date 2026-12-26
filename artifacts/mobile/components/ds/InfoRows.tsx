/**
 * InfoRows — lista vertical de linhas label/valor separadas por divisórias.
 *
 * Cada item tem:
 *   - label    — texto à esquerda (ex: "Taxa total")
 *   - value    — texto à direita (ex: "14.3%")
 *   - sub?     — sub-texto abaixo do valor, alinhado à direita
 *   - onInfo?  — quando presente, exibe ícone ⓘ ao lado do label
 *
 * Uso:
 *   <InfoRows
 *     items={[
 *       { label: 'Prazo',      value: '56 dias', sub: 'vence 14 out' },
 *       { label: 'Taxa total', value: '14.3%',   onInfo: () => setModalVisible(true) },
 *     ]}
 *   />
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Info } from 'lucide-react-native';
import { palette as C, fontSize, fonts } from '@/constants/theme';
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
  return (
    <View style={[s.container, style]}>
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={s.divider} />}
          <View style={s.row}>
            {/* Label (+ optional info icon) */}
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

            {/* Value (+ optional sub) */}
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

const s = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 18,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
  },
  divider: { height: 1, backgroundColor: C.line },
  labelGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  label: { fontSize: fontSize.sm, fontFamily: fonts.semibold, color: C.inkFaint, includeFontPadding: false },
  valueGroup: { alignItems: 'flex-end', flexShrink: 1, minWidth: 0 },
  value: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ink, flexShrink: 1, textAlign: 'right', includeFontPadding: false },
  sub: { fontSize: fontSize.xs, fontFamily: fonts.regular, color: C.inkFaint, marginTop: 2, includeFontPadding: false },
});
