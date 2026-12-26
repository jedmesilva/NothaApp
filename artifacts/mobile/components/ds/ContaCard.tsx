/**
 * ContaCard — compact account notification row.
 *
 * Discreet by design: small label, modest value, chevron on the right.
 * Renders nothing when `valor` is 0 or negative.
 *
 * Variants:
 *   deposito   — loan was deposited into the account
 *   rendimento — investment return was credited
 *   saldo      — current available balance
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { palette as C, radii, fontSize, fonts } from '@/constants/theme';
import { LightCard } from './Card';

export type ContaCardVariant = 'deposito' | 'rendimento' | 'saldo';

export type ContaCardProps = {
  variant: ContaCardVariant;
  valor: number;
  onPress?: () => void;
  style?: ViewStyle;
};

const CONFIG: Record<ContaCardVariant, { sub: string; showPlus?: boolean; cta: string }> = {
  deposito:   { sub: 'disponível no saldo',  showPlus: true,  cta: 'Ver saldo' },
  rendimento: { sub: 'creditado no saldo',   showPlus: true,  cta: 'Ver saldo' },
  saldo:      { sub: 'saldo disponível',     showPlus: false, cta: 'Ver saldo' },
};

export function ContaCard({ variant, valor, onPress, style }: ContaCardProps) {
  const { sub, showPlus, cta } = CONFIG[variant];
  const formatted = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <LightCard style={[s.card, style ?? {}]}>
      <TouchableOpacity style={s.row} onPress={onPress} activeOpacity={0.7}>
        <View style={s.left}>
          <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {showPlus ? '+' : ''}R$ {formatted}
          </Text>
          <Text style={s.sub} numberOfLines={1}>{sub}</Text>
        </View>
        <View style={s.ctaWrap}>
          <Text style={s.ctaText} numberOfLines={1}>{cta}</Text>
          <ChevronRight size={14} color={C.inkSoft} strokeWidth={2} />
        </View>
      </TouchableOpacity>
    </LightCard>
  );
}

const s = StyleSheet.create({
  card: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: fontSize['4xl'], // 20px
    color: C.ink,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  sub: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkFaint,
    includeFontPadding: false,
  },
  ctaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  ctaText: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.semibold,
    color: C.inkSoft,
    includeFontPadding: false,
  },
});
