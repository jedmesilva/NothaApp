/**
 * LoanSummaryCard — bloco oficial "Resumo do empréstimo" compartilhado entre
 * Novo empréstimo, Revisar e confirmar e Detalhes do empréstimo.
 *
 * Mantém exatamente a mesma ordem, hierarquia e formatação pt-BR em todo o fluxo:
 *  1. Título interno: "Resumo do empréstimo"
 *  2. Valor da parcela em destaque ("Você pagará R$ X,XX /semana durante N semanas")
 *  3. Linhas de detalhe: Vencimentos -> Taxa no período -> Contrato (quando existir)
 *  4. Rodapé destacado: "Total a pagar"
 */
import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, fontSize, spacing, type AppPalette } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/ThemeContext';
import { LightCard, SectionTitle, InfoRows, type InfoRowItem } from '@/components/ds';
import { CICLO_META } from '@/data/loans';

const VENCIMENTOS_LABEL: Record<string, string> = {
  diario: 'Vencimentos diários',
  semanal: 'Vencimentos semanais',
  mensal: 'Vencimentos mensais',
};

function fmtBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtPct(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export interface LoanSummaryCardProps {
  cicloKey: string;
  numParcelas: number;
  valorParcela: number;
  taxaPct: number;
  totalAPagar: number;
  contratoId?: string;
  onRateInfo?: () => void;
  style?: StyleProp<ViewStyle>;
}

export default function LoanSummaryCard({
  cicloKey,
  numParcelas,
  valorParcela,
  taxaPct,
  totalAPagar,
  contratoId,
  onRateInfo,
  style,
}: LoanSummaryCardProps) {
  const s = useThemedStyles(makeStyles);
  const ciclo = CICLO_META[cicloKey] ?? CICLO_META.mensal;
  const unidade = numParcelas === 1 ? ciclo.unidade : ciclo.unidadePlural;

  const items: InfoRowItem[] = [
    {
      label: VENCIMENTOS_LABEL[cicloKey] ?? 'Vencimentos',
      value: `${numParcelas}`,
    },
    {
      label: 'Taxa no período',
      value: fmtPct(taxaPct),
      ...(onRateInfo ? { onInfo: onRateInfo } : null),
    },
  ];

  if (contratoId) {
    items.push({
      label: 'Contrato',
      value: contratoId,
    });
  }

  return (
    <LightCard style={[s.card, style]}>
      <SectionTitle style={s.title}>Resumo do empréstimo</SectionTitle>
      <Text style={s.eyebrow}>Você pagará</Text>
      <View style={s.valueRow}>
        <Text style={s.value}>R$ {fmtBRL(valorParcela)}</Text>
        <Text style={s.unit}>/{ciclo.unidade}</Text>
      </View>
      <Text style={s.cycles}>
        durante {numParcelas} {unidade}
      </Text>

      <InfoRows items={items} />

      <View style={s.totalRow}>
        <Text style={s.totalLabel}>Total a pagar</Text>
        <Text style={s.totalValue}>R$ {fmtBRL(totalAPagar)}</Text>
      </View>
    </LightCard>
  );
}

const makeStyles = (C: AppPalette) =>
  StyleSheet.create({
    card: {
      marginBottom: 14,
      paddingBottom: spacing[2],
    },
    title: {
      marginBottom: spacing[3],
    },
    eyebrow: {
      fontSize: fontSize.xs,
      fontFamily: fonts.bold,
      color: C.inkFaint,
      letterSpacing: 0.3,
      textTransform: 'uppercase',
      marginBottom: 10,
    },
    valueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 5,
      marginBottom: 6,
    },
    value: {
      fontFamily: fonts.display,
      fontSize: fontSize['6xl'],
      color: C.ink,
      letterSpacing: -0.5,
    },
    unit: {
      fontSize: fontSize.lg,
      fontFamily: fonts.semibold,
      color: C.inkFaint,
    },
    cycles: {
      fontFamily: fonts.display,
      fontSize: fontSize.lg,
      color: C.ink,
      marginBottom: 18,
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 14,
      borderTopWidth: 1,
      borderTopColor: C.line,
    },
    totalLabel: {
      fontSize: fontSize['base+'],
      fontFamily: fonts.semibold,
      color: C.inkSoft,
      includeFontPadding: false,
    },
    totalValue: {
      fontFamily: fonts.display,
      fontSize: fontSize.xl,
      color: C.ink,
      includeFontPadding: false,
    },
  });
