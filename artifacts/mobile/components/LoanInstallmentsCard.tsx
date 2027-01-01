/**
 * LoanInstallmentsCard — card oficial "Parcelas" compartilhado entre
 * Revisar e confirmar (previsão) e Detalhes do empréstimo (cronograma real).
 *
 * Mantém a mesma linha do tempo, aviso de datas estimadas e colapso automático
 * quando ainda não foi concedido e há mais de 3 parcelas.
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Info } from 'lucide-react-native';
import { CheckIcon } from '@/components/icons/NothaIcons';
import { formatDataShort } from '@/data/loans';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { LightCard, SectionTitle, ScalePressable } from '@/components/ds';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export type LoanInstallmentItem = {
  kind: 'item';
  numero: number;
  value: number;
  paidOn: Date | null;
  due: Date | null;
  whenEstimated?: string;
};

type InstallmentRow =
  | LoanInstallmentItem
  | {
      kind: 'gap';
      count: number;
    };

export function buildEstimatedInstallments(
  parcelasTotal: number,
  valorParcela: number,
  cicloDias: number,
  baseDate: Date = new Date(),
): LoanInstallmentItem[] {
  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
  );
  return Array.from({ length: Math.max(0, parcelasTotal) }, (_, i) => {
    const projected = new Date(start);
    projected.setDate(start.getDate() + (i + 1) * cicloDias);
    return {
      kind: 'item' as const,
      numero: i + 1,
      value: valorParcela,
      paidOn: null,
      due: projected,
      whenEstimated: `Previsto para ${formatDueDate(projected)}`,
    };
  });
}

function brl(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return (
    'R$\u00a0' +
    (isInt ? Math.round(rounded) : rounded).toLocaleString('pt-BR', {
      minimumFractionDigits: isInt ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatDueDate(date: Date): string {
  const hoje = new Date();
  if (date.getFullYear() === hoje.getFullYear()) {
    return formatDataShort(date);
  }
  const dia = String(date.getDate()).padStart(2, '0');
  return `${dia} ${MESES_CURTOS[date.getMonth()]} ${date.getFullYear()}`;
}

function TimelineMarker({
  paid,
  next,
  color,
}: {
  paid: boolean;
  next: boolean;
  color: string;
}) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const filledColor = C.isDark ? C.green : C.ink;

  if (paid) {
    return (
      <View style={[s.marker, { backgroundColor: filledColor, borderColor: filledColor }]}>
        <CheckIcon size={13} color={C.isDark ? '#0E1712' : '#FFFFFF'} strokeWidth={2.8} />
      </View>
    );
  }
  if (next) {
    return (
      <View style={[s.marker, { borderColor: color }]}>
        <View style={[s.markerDot, { backgroundColor: color }]} />
      </View>
    );
  }
  return <View style={s.marker} />;
}

export interface LoanInstallmentsCardProps {
  items: LoanInstallmentItem[];
  isGranted: boolean;
  notice?: string;
  nextInstallmentNumber?: number | null;
  nextDueTextColor?: string;
  markerActiveColor?: string;
  overdue?: boolean;
  hasHeroPayButton?: boolean;
  onPayPress?: (installmentNumber: number) => void;
  style?: StyleProp<ViewStyle>;
}

export default function LoanInstallmentsCard({
  items,
  isGranted,
  notice,
  nextInstallmentNumber = null,
  nextDueTextColor,
  markerActiveColor,
  overdue = false,
  hasHeroPayButton = false,
  onPayPress,
  style,
}: LoanInstallmentsCardProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const [showAll, setShowAll] = useState(false);

  const activeColor = markerActiveColor ?? (C.isDark ? C.green : C.ink);

  const rows: InstallmentRow[] =
    !isGranted && !showAll && items.length > 3
      ? [items[0], { kind: 'gap', count: items.length - 2 }, items[items.length - 1]]
      : items;

  return (
    <LightCard style={[s.sectionCard, style]}>
      <SectionTitle style={s.cardTitle}>Parcelas</SectionTitle>

      {notice ? (
        <View style={s.infoRow}>
          <Info size={16} color={C.inkSoft} strokeWidth={2} style={{ marginTop: 2 }} />
          <Text style={s.infoText}>{notice}</Text>
        </View>
      ) : null}

      <View style={s.timelineList}>
        {rows.map((row, idx) => {
          const isLast = idx === rows.length - 1;

          if (row.kind === 'gap') {
            return (
              <View key="gap" style={s.timelineRow}>
                <View style={s.timelineRail}>
                  <View style={[s.railLine, s.railLineDashed]} />
                </View>
                <View style={[s.timelineContent, !isLast && s.timelineGapBottom]}>
                  <ScalePressable
                    onPress={() => setShowAll(true)}
                    accessibilityRole="button"
                    style={s.expandBtn}
                  >
                    <Text style={s.expandBtnText}>
                      Mais {row.count} {row.count === 1 ? 'parcela' : 'parcelas'} (ver todas)
                    </Text>
                  </ScalePressable>
                </View>
              </View>
            );
          }

          const isPaid = !!row.paidOn;
          const isNext = isGranted && nextInstallmentNumber === row.numero;
          const whenText = !isGranted
            ? row.whenEstimated ?? ''
            : isPaid
              ? `Pago em ${formatDueDate(row.paidOn!)}`
              : row.due
                ? `${isNext && overdue ? 'Venceu' : 'Vence'} em ${formatDueDate(row.due)}`
                : 'Vencimento previsto';

          const showInlinePay =
            isGranted && !!onPayPress && !isPaid && !(hasHeroPayButton && isNext);

          return (
            <View key={row.numero} style={s.timelineRow}>
              <View style={s.timelineRail}>
                <TimelineMarker
                  paid={isPaid}
                  next={isNext}
                  color={activeColor}
                />
                {!isLast && <View style={s.railLine} />}
              </View>

              <View style={[s.timelineContent, !isLast && s.timelineGapBottom]}>
                <View style={s.installmentRow}>
                  <View style={s.installmentMeta}>
                    <Text
                      style={[
                        s.installmentWhen,
                        isNext && s.installmentWhenNext,
                        isNext && nextDueTextColor ? { color: nextDueTextColor } : null,
                      ]}
                      numberOfLines={1}
                    >
                      {whenText}
                    </Text>
                    <Text
                      style={[
                        s.installmentAmount,
                        isNext && s.installmentAmountNext,
                        isPaid && s.installmentAmountPaid,
                      ]}
                    >
                      {brl(row.value)}
                    </Text>
                  </View>

                  {showInlinePay && (
                    <ScalePressable
                      style={[
                        s.inlinePayBtn,
                        isNext ? s.inlinePayBtnPrimary : s.inlinePayBtnGhost,
                      ]}
                      onPress={() => onPayPress(row.numero)}
                      accessibilityRole="button"
                      accessibilityLabel={`Pagar parcela ${row.numero}`}
                    >
                      <Text
                        style={[
                          s.inlinePayText,
                          isNext ? s.inlinePayTextPrimary : s.inlinePayTextGhost,
                        ]}
                      >
                        Pagar
                      </Text>
                    </ScalePressable>
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </LightCard>
  );
}

const makeStyles = (C: AppPalette) =>
  StyleSheet.create({
    sectionCard: {
      marginBottom: 14,
    },
    cardTitle: {
      marginBottom: spacing[4],
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing[2],
      marginBottom: spacing[4],
      padding: spacing[3],
      borderRadius: radii.md,
      backgroundColor: C.chipMuted,
    },
    infoText: {
      flex: 1,
      fontFamily: fonts.regular,
      fontSize: fontSize['sm+'],
      lineHeight: 19,
      color: C.inkSoft,
    },
    timelineList: {
      marginTop: 2,
    },
    timelineRow: {
      flexDirection: 'row',
      gap: spacing[3],
    },
    timelineRail: {
      width: 24,
      alignItems: 'center',
    },
    marker: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: C.card,
      borderWidth: 2,
      borderColor: C.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markerDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    railLine: {
      flex: 1,
      width: 0,
      borderLeftWidth: 2,
      borderLeftColor: C.line,
    },
    railLineDashed: {
      borderStyle: 'dashed',
    },
    timelineContent: {
      flex: 1,
      minWidth: 0,
    },
    timelineGapBottom: {
      paddingBottom: spacing[5],
    },
    expandBtn: {
      alignSelf: 'flex-start',
      paddingVertical: 2,
    },
    expandBtnText: {
      fontFamily: fonts.semibold,
      fontSize: fontSize.base,
      color: C.inkSoft,
      includeFontPadding: false,
    },
    installmentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing[3],
    },
    installmentMeta: {
      flex: 1,
      minWidth: 0,
    },
    installmentWhen: {
      fontFamily: fonts.regular,
      fontSize: fontSize['sm+'],
      color: C.inkSoft,
      includeFontPadding: false,
    },
    installmentWhenNext: {
      fontFamily: fonts.semibold,
    },
    installmentAmount: {
      marginTop: 2,
      fontFamily: fonts.semibold,
      fontSize: fontSize.lg,
      color: C.ink,
      includeFontPadding: false,
      fontVariant: ['tabular-nums'],
    },
    installmentAmountNext: {
      fontFamily: fonts.bold,
      fontSize: fontSize.xl,
    },
    installmentAmountPaid: {
      color: C.inkSoft,
    },
    inlinePayBtn: {
      minHeight: 40,
      paddingHorizontal: 18,
      borderRadius: radii.full,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    inlinePayBtnPrimary: {
      backgroundColor: C.ctaBg,
    },
    inlinePayBtnGhost: {
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.line,
    },
    inlinePayText: {
      fontFamily: fonts.semibold,
      fontSize: fontSize.base,
      includeFontPadding: false,
    },
    inlinePayTextPrimary: {
      color: C.ctaText,
    },
    inlinePayTextGhost: {
      color: C.ink,
    },
  });
