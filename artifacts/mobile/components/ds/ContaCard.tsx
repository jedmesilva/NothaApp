/**
 * ContaCard — Notha DS v2.1 Dado card.
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { SaldoIcon } from '@/components/icons/NothaIcons';
import { fontSize, fonts, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { LightCard } from './Card';
import { ScalePressable } from './ScalePressable';

export type ContaCardVariant = 'deposito' | 'rendimento' | 'saldo';

export type ContaCardProps = {
  variant: ContaCardVariant;
  valor: number;
  onPress?: () => void;
  style?: ViewStyle;
};

const CONFIG: Record<ContaCardVariant, { sub: string; showPlus?: boolean }> = {
  deposito:   { sub: 'disponível em conta', showPlus: true },
  rendimento: { sub: 'creditado no saldo',  showPlus: true },
  saldo:      { sub: 'disponível no saldo', showPlus: false },
};

export function ContaCard({ variant, valor, onPress, style }: ContaCardProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { sub, showPlus } = CONFIG[variant];
  const formatted = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <ScalePressable style={[s.wrap, style]} onPress={onPress} accessibilityRole="button">
      <LightCard style={s.card}>
        <View style={s.row}>
          <View style={s.iconCircle}>
            <SaldoIcon size={22} color={C.ink} strokeWidth={2} />
          </View>
          <View style={s.left}>
            <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {showPlus ? '+' : ''}R$ {formatted}
            </Text>
            <Text style={s.sub} numberOfLines={1}>{sub}</Text>
          </View>
          <ChevronRight size={20} color={C.ink} strokeWidth={2} style={s.chevron} />
        </View>
      </LightCard>
    </ScalePressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  wrap: {
    marginHorizontal: 16,
    marginBottom: 14,
  },
  card: {
    marginHorizontal: 0,
    marginBottom: 0,
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  left: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  value: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['4xl'],
    color: C.ink,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  sub: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  chevron: {
    flexShrink: 0,
  },
});
