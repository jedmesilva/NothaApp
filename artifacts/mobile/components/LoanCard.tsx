/**
 * LoanCard — Card de empréstimo redesenhado do Notha.
 *
 * Adapta os layouts de referência (captação, ativo, vencendo e atrasada) aos
 * tokens de cor, tipografia e modo claro/escuro do app. Tocar no card abre os
 * detalhes completos (/emprestimo-detalhe); nos estados vencendo/atrasada, o
 * botão "Pagar" abre direto a lista de parcelas para pagamento.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import {
  Zap,
  Clock,
  CircleAlert,
  CheckCheck,
  XCircle,
} from 'lucide-react-native';
import {
  CICLO_DIAS,
  addDays,
  formatDataShort,
  parcelasLabel,
  type Emprestimo,
} from '@/data/loans';
import { fonts, fontSize, radii, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from '@/components/ds';

type Props = {
  loan: Emprestimo;
};

type VisualStatus =
  | 'captacao'
  | 'analise'
  | 'ativo'
  | 'vencendo'
  | 'atrasada'
  | 'quitado'
  | 'cancelado';

type DueTone = {
  text: string;
  fill: string;
  onFill: string;
};

const VENCENDO_THRESHOLD_DAYS = 5;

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

function parseLocalDate(isoDate?: string | null): Date | null {
  if (!isoDate) return null;
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function diffCalendarDays(target: Date, base: Date): number {
  const ms = startOfDay(target).getTime() - startOfDay(base).getTime();
  return Math.round(ms / 86_400_000);
}

function formatEndDate(date: Date): string {
  const dia = String(date.getDate()).padStart(2, '0');
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${dia} ${meses[date.getMonth()]} ${date.getFullYear()}`;
}

function formatShortDayMonth(date: Date): string {
  const hoje = new Date();
  if (date.getFullYear() === hoje.getFullYear()) {
    return formatDataShort(date);
  }
  return formatEndDate(date);
}

function tempoRelativo(createdAt?: string | null): string | null {
  if (!createdAt) return null;
  const diff = Math.max(0, Date.now() - new Date(createdAt).getTime());
  const mins  = Math.floor(diff / 60_000);
  const hrs   = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  const weeks = Math.floor(days / 7);
  if (mins < 1)   return 'agora';
  if (mins < 60)  return `há ${mins}min`;
  if (hrs < 24)   return `há ${hrs}h`;
  if (days < 7)   return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  return `há ${weeks} sem.`;
}

function getDueTone(status: VisualStatus, C: AppPalette): DueTone | null {
  if (status === 'vencendo') {
    return {
      text: C.isDark ? '#F5C451' : '#B45309',
      fill: '#F59E0B',
      onFill: '#15301f',
    };
  }
  if (status === 'atrasada') {
    return {
      text: C.isDark ? '#F27C6E' : '#B91C1C',
      fill: '#DC2626',
      onFill: '#FFFFFF',
    };
  }
  return null;
}

export function LoanCard({ loan }: Props) {
  const { colors: C } = useTheme();
  const st = useThemedStyles(makeStyles);

  const hoje = startOfDay(new Date());
  const cicloDias = CICLO_DIAS[loan.ciclo] ?? 30;
  const totalAPagar = Math.round(loan.valor * (1 + loan.taxaJurosTotal / 100) * 100) / 100;
  const valorParcela = loan.parcelasTotal > 0 ? totalAPagar / loan.parcelasTotal : 0;
  const taxaPct = loan.valor > 0 ? ((totalAPagar - loan.valor) / loan.valor) * 100 : loan.taxaJurosTotal;
  const taxaStr = taxaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  const jaConcedido =
    loan.status !== 'analise' && loan.status !== 'captacao' && loan.status !== 'cancelado';

  // Datas reais vindas da API (com fallback derivado quando ausentes)
  const dataConcessao = jaConcedido ? addDays(hoje, -(loan.diasDesdeConcessao ?? 0)) : hoje;
  const nextDue =
    parseLocalDate(loan.proximaData) ??
    (jaConcedido && loan.parcelasPagas < loan.parcelasTotal
      ? addDays(dataConcessao, (loan.parcelasPagas + 1) * cicloDias)
      : null);
  const finalDate =
    parseLocalDate(loan.dataFinal) ??
    (jaConcedido ? addDays(dataConcessao, loan.prazoDias) : null);

  const daysToDue = nextDue ? diffCalendarDays(nextDue, hoje) : null;

  // Determina estado visual do card
  let visualStatus: VisualStatus;
  if (loan.status === 'captacao') {
    visualStatus = 'captacao';
  } else if (loan.status === 'analise') {
    visualStatus = 'analise';
  } else if (loan.status === 'quitado') {
    visualStatus = 'quitado';
  } else if (loan.status === 'cancelado') {
    visualStatus = 'cancelado';
  } else if (loan.status === 'atrasado' || (daysToDue !== null && daysToDue < 0)) {
    visualStatus = 'atrasada';
  } else if (daysToDue !== null && daysToDue >= 0 && daysToDue <= VENCENDO_THRESHOLD_DAYS) {
    visualStatus = 'vencendo';
  } else {
    visualStatus = 'ativo';
  }

  const tone = getDueTone(visualStatus, C);
  const overdueDays =
    loan.diasAtraso != null && loan.diasAtraso > 0
      ? loan.diasAtraso
      : daysToDue !== null && daysToDue < 0
        ? Math.abs(daysToDue)
        : 0;
  const toPay = loan.proximaParcelaValor ?? valorParcela;

  // Progresso pago / captado
  const valorCaptado = loan.valorCaptado ?? 0;
  const rawRaisedPct = loan.valor > 0 ? Math.min(100, Math.max(0, (valorCaptado * 100) / loan.valor)) : 0;
  const raisedPercentLabel = valorCaptado > 0 && rawRaisedPct < 1 ? '<1' : String(Math.floor(rawRaisedPct));

  const valorPago = valorParcela * loan.parcelasPagas;
  const rawPaidPct =
    visualStatus === 'quitado'
      ? 100
      : totalAPagar > 0
        ? Math.min(100, Math.max(0, (valorPago * 100) / totalAPagar))
        : 0;
  const paidPercentLabel = Math.floor(rawPaidPct);
  const dueShare =
    tone && totalAPagar > 0
      ? Math.min(100 - rawPaidPct, Math.max(0, (toPay * 100) / totalAPagar))
      : 0;

  // Textos do cabeçalho
  let statusLabel: string;
  let rightText: string | null = null;
  let statusColor: string = C.ink;

  switch (visualStatus) {
    case 'captacao':
      statusLabel = 'Em captação';
      rightText = tempoRelativo(loan.fundingStartedAt ?? loan.createdAt);
      break;
    case 'analise':
      statusLabel = 'Em análise';
      statusColor = C.amber;
      rightText = tempoRelativo(loan.createdAt);
      break;
    case 'atrasada':
      statusLabel =
        overdueDays > 0
          ? `Atrasada há ${overdueDays} ${overdueDays === 1 ? 'dia' : 'dias'}`
          : 'Atrasada';
      statusColor = tone!.text;
      rightText = nextDue ? `venceu ${formatShortDayMonth(nextDue)}` : null;
      break;
    case 'vencendo':
      if (daysToDue === 0) statusLabel = 'Vence hoje';
      else if (daysToDue === 1) statusLabel = 'Vence amanhã';
      else statusLabel = `Vence em ${daysToDue} dias`;
      statusColor = tone!.text;
      rightText = nextDue ? `dia ${formatShortDayMonth(nextDue)}` : null;
      break;
    case 'quitado':
      statusLabel = 'Quitado';
      statusColor = C.green;
      rightText = finalDate ? `quitado em ${formatEndDate(finalDate)}` : '100% quitado';
      break;
    case 'cancelado':
      statusLabel = 'Cancelado';
      statusColor = C.inkSoft;
      rightText = tempoRelativo(loan.createdAt);
      break;
    default:
      statusLabel = 'Ativo';
      rightText = finalDate ? `termina em ${formatEndDate(finalDate)}` : null;
      break;
  }

  const openDetail = () => {
    router.push({ pathname: '/emprestimo-detalhe', params: { id: String(loan.id) } });
  };

  const openPay = () => {
    router.push({
      pathname: '/emprestimo-detalhe',
      params: { id: String(loan.id), expand: '1' },
    });
  };

  const renderStatusIcon = () => {
    switch (visualStatus) {
      case 'captacao':
        return <View style={st.statusDot} />;
      case 'analise':
        return <Clock size={15} color={statusColor} strokeWidth={2.25} />;
      case 'vencendo':
        return <Clock size={15} color={statusColor} strokeWidth={2.25} />;
      case 'atrasada':
        return <CircleAlert size={15} color={statusColor} strokeWidth={2.25} />;
      case 'quitado':
        return <CheckCheck size={16} color={statusColor} strokeWidth={2.25} />;
      case 'cancelado':
        return <XCircle size={15} color={statusColor} strokeWidth={2.1} />;
      default:
        return <Zap size={15} color={statusColor} strokeWidth={2.25} />;
    }
  };

  const barPct = visualStatus === 'captacao' ? rawRaisedPct : rawPaidPct;
  const showProgress = visualStatus !== 'analise' && visualStatus !== 'cancelado';

  return (
    <ScalePressable
      style={st.card}
      onPress={openDetail}
      accessibilityRole="button"
      accessibilityLabel={`${statusLabel}, ${brl(loan.valor)}`}
    >
      {/* Linha de status e contexto temporal */}
      <View style={st.headerRow}>
        <View style={st.statusWrap}>
          {renderStatusIcon()}
          <Text style={[st.statusText, { color: statusColor }]} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>
        {rightText ? (
          <Text style={st.metaText} numberOfLines={1}>
            {rightText}
          </Text>
        ) : null}
      </View>

      {/* Valor principal */}
      <Text
        style={[st.amount, visualStatus === 'cancelado' && st.amountMuted]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {brl(loan.valor)}
      </Text>

      {/* Parcelas + valor da parcela */}
      <Text style={st.installmentLine}>
        {parcelasLabel(loan.ciclo, loan.parcelasTotal)} de{' '}
        <Text style={st.installmentValue}>{brl(valorParcela)}</Text>
      </Text>

      {/* Total e taxa no período */}
      <Text style={st.totalLine}>
        Total {brl(totalAPagar)} ({taxaStr}% no período)
      </Text>

      {/* Barra de progresso */}
      {showProgress && (
        <>
          <View
            style={st.track}
            accessibilityRole="progressbar"
            accessibilityLabel={visualStatus === 'captacao' ? 'Valor captado' : 'Valor pago'}
            accessibilityValue={{
              min: 0,
              max: 100,
              now: visualStatus === 'captacao' ? Math.floor(rawRaisedPct) : paidPercentLabel,
            }}
          >
            {barPct > 0 && (
              <View
                style={[
                  st.fillPrimary,
                  !tone && st.fillRounded,
                  { width: `${barPct}%` as any },
                ]}
              />
            )}
            {tone && dueShare > 0 && (
              <View
                style={[
                  st.fillDue,
                  { width: `${dueShare}%` as any, backgroundColor: tone.fill },
                ]}
              />
            )}
          </View>

          <Text style={st.progressLabel}>
            {visualStatus === 'captacao'
              ? `${raisedPercentLabel}% captado`
              : `${paidPercentLabel}% pago`}
          </Text>
        </>
      )}

      {/* Rodapé neutro para Em análise */}
      {visualStatus === 'analise' && (
        <View style={st.analiseFooter}>
          <Text style={st.analiseFooterText}>Análise de crédito em andamento</Text>
        </View>
      )}

      {/* CTA direta de pagamento (vencendo / atrasada) */}
      {tone && (
        <ScalePressable
          style={[st.payBtn, { backgroundColor: tone.fill }]}
          onPressIn={(e) => e.stopPropagation?.()}
          onPress={(e) => {
            e.stopPropagation?.();
            openPay();
          }}
          accessibilityRole="button"
          accessibilityLabel={`Pagar ${brl(toPay)}`}
        >
          <Text style={[st.payBtnText, { color: tone.onFill }]}>
            Pagar {brl(toPay)}
          </Text>
        </ScalePressable>
      )}
    </ScalePressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  card: {
    borderRadius: radii.hero,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.isDark ? C.green : C.ink,
  },
  statusText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    lineHeight: 20,
    includeFontPadding: false,
  },
  metaText: {
    fontFamily: fonts.regular,
    fontSize: fontSize.base,
    lineHeight: 20,
    color: C.inkSoft,
    flexShrink: 0,
    includeFontPadding: false,
  },
  amount: {
    fontFamily: fonts.bold,
    fontSize: fontSize.hero,
    lineHeight: 50,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 14,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  amountMuted: {
    color: C.inkSoft,
  },
  installmentLine: {
    fontFamily: fonts.regular,
    fontSize: fontSize['lg+'],
    lineHeight: 24,
    color: C.inkSoft,
    marginTop: 4,
    includeFontPadding: false,
  },
  installmentValue: {
    fontFamily: fonts.bold,
    color: C.ink,
    fontVariant: ['tabular-nums'],
  },
  totalLine: {
    fontFamily: fonts.regular,
    fontSize: fontSize.base,
    lineHeight: 21,
    color: C.inkSoft,
    marginTop: 2,
    includeFontPadding: false,
  },
  track: {
    flexDirection: 'row',
    gap: 2,
    height: 10,
    marginTop: 24,
    borderRadius: radii.full,
    backgroundColor: C.chipMuted,
    overflow: 'hidden',
  },
  fillPrimary: {
    height: '100%',
    backgroundColor: C.isDark ? C.green : C.ink,
  },
  fillRounded: {
    borderRadius: radii.full,
  },
  fillDue: {
    height: '100%',
  },
  progressLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSize['lg+'],
    lineHeight: 22,
    color: C.ink,
    marginTop: 10,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  analiseFooter: {
    marginTop: 22,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  analiseFooterText: {
    fontFamily: fonts.medium,
    fontSize: fontSize.base,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  payBtn: {
    width: '100%',
    height: 52,
    marginTop: 20,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: {
    fontFamily: fonts.bold,
    fontSize: fontSize['lg+'],
    includeFontPadding: false,
  },
});
