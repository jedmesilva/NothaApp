/**
 * OfferMetricsRow
 *
 * Linha de três colunas — Investimento | Retorno | Prazo — usada nos cards
 * de oferta, na tela de detalhe e no overlay global.
 *
 * Recebe os valores já formatados para evitar acoplar lógica de negócio.
 *
 * Uso:
 *   <OfferMetricsRow
 *     investimento="R$ 1.000,00"
 *     retorno="R$ 1.120,00"
 *     prazo="90 dias"
 *   />
 *   <OfferMetricsRow ... context="dark" />
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { fonts, fontSize } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { DetailLabel } from '@/components/ds';

type Props = {
  investimento: string;
  retorno: string;
  prazo: string;
  context?: 'light' | 'dark';
  style?: ViewStyle;
};

export function OfferMetricsRow({ investimento, retorno, prazo, context = 'light', style }: Props) {
  const { colors: C } = useTheme();
  const isDark     = context === 'dark';
  const labelColor = isDark ? C.onDarkFaint : C.inkFaint;
  const valueColor = isDark ? '#fff'        : C.ink;

  return (
    <View style={[s.row, style]}>
      <View style={s.colLeft}>
        <DetailLabel style={{ color: labelColor, marginBottom: 4 }} numberOfLines={1}>Investimento</DetailLabel>
        <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {investimento}
        </Text>
      </View>
      <View style={s.colCenter}>
        <DetailLabel style={{ color: labelColor, marginBottom: 4 }} numberOfLines={1}>Retorno</DetailLabel>
        <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {retorno}
        </Text>
      </View>
      <View style={s.colRight}>
        <DetailLabel style={{ color: labelColor, marginBottom: 4 }} numberOfLines={1}>Prazo</DetailLabel>
        <Text style={[s.value, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
          {prazo}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 22,
  },
  colLeft:   { flex: 1.15, minWidth: 0, alignItems: 'flex-start' },
  colCenter: { flex: 1.15, minWidth: 0, alignItems: 'center' },
  colRight:  { flex: 0.75, minWidth: 0, alignItems: 'flex-end' },
  value: {
    fontFamily: fonts.display,
    fontSize: fontSize['2xl'],
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
});
