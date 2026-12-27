import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  Zap,
  Users,
  Clock,
  CircleAlert,
  CheckCheck,
  XCircle,
  Check,
  Info,
  HelpCircle,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CICLO_META,
  formatDataShort,
  parcelasLabel,
} from '@/data/loans';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { ScalePressable } from '@/components/ds';
import { useLoan, mapLoan } from '@/hooks/useLoans';

type VisualStatus =
  | 'captacao'
  | 'analise'
  | 'ativo'
  | 'vencendo'
  | 'atrasada'
  | 'quitado'
  | 'cancelado';

type DueTone = {
  fill: string;
  onFill: string;
  onDark: string;
  text: string;
};

type InstallmentRow =
  | {
      kind: 'item';
      numero: number;
      value: number;
      paidOn: Date | null;
      due: Date | null;
      whenEstimated?: string;
    }
  | {
      kind: 'gap';
      count: number;
    };

const VENCENDO_THRESHOLD_DAYS = 5;
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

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

function pctLabel(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

function diasLabel(n: number): string {
  return `${n} ${n === 1 ? 'dia' : 'dias'}`;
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

function formatDueDate(date: Date): string {
  const hoje = new Date();
  if (date.getFullYear() === hoje.getFullYear()) {
    return formatDataShort(date);
  }
  const dia = String(date.getDate()).padStart(2, '0');
  return `${dia} ${MESES_CURTOS[date.getMonth()]} ${date.getFullYear()}`;
}

function tempoRelativo(createdAt?: string | null): string {
  if (!createdAt) return '';
  const diff = Math.max(0, Date.now() - new Date(createdAt).getTime());
  const mins = Math.floor(diff / 60_000);
  const hrs = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  const weeks = Math.floor(days / 7);
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins}min`;
  if (hrs < 24) return `há ${hrs}h`;
  if (days < 7) return `há ${diasLabel(days)}`;
  return `há ${weeks} sem.`;
}

function getDueTone(status: VisualStatus, C: AppPalette): DueTone | null {
  if (status === 'vencendo') {
    return {
      fill: '#F59E0B',
      onFill: '#15301f',
      onDark: '#FBBF24',
      text: C.isDark ? '#F5C451' : '#B45309',
    };
  }
  if (status === 'atrasada') {
    return {
      fill: '#DC2626',
      onFill: '#FFFFFF',
      onDark: '#FCA5A5',
      text: C.isDark ? '#F27C6E' : '#B91C1C',
    };
  }
  return null;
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
        <Check size={12} color={C.isDark ? '#0E1712' : '#FFFFFF'} strokeWidth={2.8} />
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

export default function EmprestimoDetalheScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id: string; expand?: string }>();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;
  const bottomPad = Math.max(insets.bottom, 20) + 20;
  const [showAllInstallments, setShowAllInstallments] = useState(false);

  const { data, isLoading } = useLoan(id ?? '');

  if (isLoading || !data) {
    return (
      <View style={[s.screen, s.loadingWrap, { paddingTop: topPad }]}>
        <ActivityIndicator color={C.ink} />
      </View>
    );
  }

  const emprestimo = mapLoan(data.loan);
  const {
    valor,
    taxaJurosTotal,
    ciclo,
    parcelasTotal,
    status,
    contratoId,
    valorCaptado,
    createdAt,
    fundingStartedAt,
  } = emprestimo;

  const cicloMeta = CICLO_META[ciclo] ?? CICLO_META.mensal;
  const totalAPagar = Math.round(valor * (1 + taxaJurosTotal / 100) * 100) / 100;
  const valorParcela = parcelasTotal > 0 ? totalAPagar / parcelasTotal : 0;
  const taxaPct = valor > 0 ? ((totalAPagar - valor) / valor) * 100 : taxaJurosTotal;

  const hoje = startOfDay(new Date());
  const jaConcedido =
    status !== 'analise' && status !== 'captacao' && status !== 'cancelado';
  const isFunding = status === 'captacao';
  const isAnalise = status === 'analise';

  // Lista real ou estimada de parcelas
  const items: Extract<InstallmentRow, { kind: 'item' }>[] = jaConcedido
    ? [...data.installments]
        .sort((a, b) => a.installmentNumber - b.installmentNumber)
        .map((inst) => ({
          kind: 'item' as const,
          numero: inst.installmentNumber,
          value: inst.amountCents / 100,
          paidOn:
            inst.status === 'paid'
              ? parseLocalDate(inst.paidAt) ?? parseLocalDate(inst.dueDate)
              : null,
          due: parseLocalDate(inst.dueDate),
        }))
    : Array.from({ length: parcelasTotal }, (_, i) => ({
        kind: 'item' as const,
        numero: i + 1,
        value: valorParcela,
        paidOn: null,
        due: null,
        whenEstimated: `~${(i + 1) * cicloMeta.dias} dias após a concessão`,
      }));

  const nextItem = jaConcedido ? items.find((p) => !p.paidOn) ?? null : null;
  const lastItem = items.length > 0 ? items[items.length - 1] : null;
  const daysToDue = nextItem?.due ? diffCalendarDays(nextItem.due, hoje) : null;

  // Estado visual consistente com LoanCard
  let visualStatus: VisualStatus;
  if (isFunding) {
    visualStatus = 'captacao';
  } else if (isAnalise) {
    visualStatus = 'analise';
  } else if (status === 'quitado') {
    visualStatus = 'quitado';
  } else if (status === 'cancelado') {
    visualStatus = 'cancelado';
  } else if (status === 'atrasado' || (daysToDue !== null && daysToDue < 0)) {
    visualStatus = 'atrasada';
  } else if (daysToDue !== null && daysToDue >= 0 && daysToDue <= VENCENDO_THRESHOLD_DAYS) {
    visualStatus = 'vencendo';
  } else {
    visualStatus = 'ativo';
  }

  const tone = getDueTone(visualStatus, C);
  const overdueDays = daysToDue !== null && daysToDue < 0 ? Math.abs(daysToDue) : 0;

  // Progresso pago / captado
  const raised = valorCaptado ?? 0;
  const paidAmount = jaConcedido
    ? items.reduce((sum, p) => (p.paidOn ? sum + p.value : sum), 0)
    : 0;
  const progress =
    visualStatus === 'quitado'
      ? 100
      : isFunding
        ? valor > 0
          ? Math.min(100, Math.max(0, (raised * 100) / valor))
          : 0
        : totalAPagar > 0
          ? Math.min(100, Math.max(0, (paidAmount * 100) / totalAPagar))
          : 0;

  const dueShare =
    tone && nextItem && totalAPagar > 0
      ? Math.min(100 - progress, Math.max(0, (nextItem.value * 100) / totalAPagar))
      : 0;

  const percentText =
    isFunding && raised > 0 && progress < 1 ? '<1' : String(Math.floor(progress));
  const toPay = nextItem?.value ?? valorParcela;

  // Cabeçalho do hero
  let statusTitle = 'Ativo';
  let statusDate = '';
  let statusColor = '#FFFFFF';

  switch (visualStatus) {
    case 'captacao':
      statusTitle = 'Em captação';
      statusDate = tempoRelativo(fundingStartedAt ?? createdAt);
      break;
    case 'analise':
      statusTitle = 'Em análise';
      statusColor = '#FBBF24';
      statusDate = tempoRelativo(createdAt);
      break;
    case 'vencendo':
      statusTitle =
        daysToDue === 0
          ? 'Vence hoje'
          : daysToDue === 1
            ? 'Vence amanhã'
            : `Vence em ${diasLabel(daysToDue ?? 0)}`;
      statusColor = tone!.onDark;
      statusDate = nextItem?.due ? formatDueDate(nextItem.due) : '';
      break;
    case 'atrasada':
      statusTitle = overdueDays > 0 ? `Atrasada há ${diasLabel(overdueDays)}` : 'Atrasada';
      statusColor = tone!.onDark;
      statusDate = nextItem?.due ? `venceu ${formatDueDate(nextItem.due)}` : '';
      break;
    case 'quitado':
      statusTitle = 'Quitado';
      statusColor = '#6ED197';
      statusDate = lastItem?.paidOn
        ? `quitado em ${formatDueDate(lastItem.paidOn)}`
        : '100% quitado';
      break;
    case 'cancelado':
      statusTitle = 'Cancelado';
      statusColor = C.onDarkMid;
      statusDate = tempoRelativo(createdAt);
      break;
    default:
      statusTitle = 'Ativo';
      statusDate = nextItem?.due ? `próxima ${formatDueDate(nextItem.due)}` : '';
      break;
  }

  const renderStatusIcon = () => {
    const props = { size: 14, color: statusColor, strokeWidth: 2.25 };
    switch (visualStatus) {
      case 'captacao':
        return <Users {...props} />;
      case 'analise':
      case 'vencendo':
        return <Clock {...props} />;
      case 'atrasada':
        return <CircleAlert {...props} />;
      case 'quitado':
        return <CheckCheck {...props} />;
      case 'cancelado':
        return <XCircle {...props} />;
      default:
        return <Zap {...props} />;
    }
  };

  // Quando ainda não concedido e há mais de 3 parcelas, mostra 1ª + atalho + última
  const rows: InstallmentRow[] =
    !jaConcedido && !showAllInstallments && items.length > 3
      ? [items[0], { kind: 'gap', count: items.length - 2 }, items[items.length - 1]]
      : items;

  const showProgressBar = visualStatus !== 'analise' && visualStatus !== 'cancelado';

  const handlePayPress = (installmentNumber?: number) => {
    showToast({
      title: 'Pagamento em breve',
      subtitle: installmentNumber
        ? `Parcela ${installmentNumber} selecionada.`
        : 'O fluxo de pagamento estará disponível em breve.',
      duration: 2600,
    });
  };

  const conditions = [
    { label: 'Valor total', value: brl(totalAPagar) },
    { label: 'Taxa no período', value: pctLabel(taxaPct) },
    { label: 'Contrato', value: contratoId ?? `EMP-${id}` },
  ];

  const markerActiveColor = tone?.fill ?? (C.isDark ? C.green : C.ink);

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      <ScrollView
        style={s.scroll}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: bottomPad }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        {/* Hero escuro de ponta a ponta */}
        <View style={[s.hero, { paddingTop: topPad + 12 }]}>
          <View style={s.heroInner}>
            <View style={s.header}>
              <ScalePressable
                variant="small"
                style={s.backBtn}
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel="Voltar"
              >
                <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
              </ScalePressable>
              <Text style={s.headerTitle} numberOfLines={1}>
                Detalhes do empréstimo
              </Text>
            </View>

            <View style={s.statusRow}>
              <View style={s.statusLeft}>
                {renderStatusIcon()}
                <Text style={[s.statusText, { color: statusColor }]} numberOfLines={1}>
                  {statusTitle}
                </Text>
              </View>
              {statusDate ? (
                <Text style={s.statusDate} numberOfLines={1}>
                  {statusDate}
                </Text>
              ) : null}
            </View>

            <Text
              style={s.heroAmount}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {brl(valor)}
            </Text>
            <Text style={s.heroSub}>
              {parcelasLabel(ciclo, parcelasTotal)} de{' '}
              <Text style={s.heroSubStrong}>{brl(valorParcela)}</Text>
            </Text>

            {showProgressBar && (
              <>
                <View
                  style={s.heroTrack}
                  accessibilityRole="progressbar"
                  accessibilityLabel={isFunding ? 'Valor captado' : 'Valor pago'}
                  accessibilityValue={{ min: 0, max: 100, now: Math.floor(progress) }}
                >
                  {progress > 0 && (
                    <View
                      style={[
                        s.heroFill,
                        !tone && s.heroFillRounded,
                        { width: `${progress}%` as any },
                      ]}
                    />
                  )}
                  {tone && dueShare > 0 && (
                    <View
                      style={[
                        s.heroFillDue,
                        { width: `${dueShare}%` as any, backgroundColor: tone.fill },
                      ]}
                    />
                  )}
                </View>

                <Text style={s.heroPct}>
                  {percentText}% {isFunding ? 'captado' : 'pago'}
                </Text>
              </>
            )}

            {tone && nextItem && (
              <ScalePressable
                style={[s.heroPayBtn, { backgroundColor: tone.fill }]}
                onPress={() => handlePayPress(nextItem.numero)}
                accessibilityRole="button"
                accessibilityLabel={`Pagar ${brl(toPay)}`}
              >
                <Text style={[s.heroPayBtnText, { color: tone.onFill }]}>
                  Pagar {brl(toPay)}
                </Text>
              </ScalePressable>
            )}
          </View>
        </View>

        {/* Sheet arredondado que sobe sobre o hero */}
        <View style={s.sheet}>
          <View style={s.sheetInner}>
            {/* Parcelas */}
            <View style={s.block}>
              <Text style={s.blockTitle}>Parcelas</Text>

              {!jaConcedido && (
                <View style={s.infoRow}>
                  <Info size={16} color={C.inkSoft} strokeWidth={2} style={{ marginTop: 1 }} />
                  <Text style={s.infoText}>
                    {isFunding
                      ? 'As datas dos vencimentos serão confirmadas após a conclusão da captação.'
                      : 'As datas dos vencimentos serão definidas após a análise e a captação.'}
                  </Text>
                </View>
              )}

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
                          onPress={() => setShowAllInstallments(true)}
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
                const isNext = jaConcedido && row === nextItem;
                const whenText = !jaConcedido
                  ? row.whenEstimated ?? ''
                  : isPaid
                    ? `Pago em ${formatDueDate(row.paidOn!)}`
                    : row.due
                      ? `${isNext && visualStatus === 'atrasada' ? 'Venceu' : 'Vence'} em ${formatDueDate(row.due)}`
                      : 'Vencimento previsto';

                const showInlinePay = jaConcedido && !isPaid && !(tone && isNext);

                return (
                  <View key={row.numero} style={s.timelineRow}>
                    <View style={s.timelineRail}>
                      <TimelineMarker
                        paid={isPaid}
                        next={isNext}
                        color={markerActiveColor}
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
                              isNext && tone && { color: tone.text },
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
                            onPress={() => handlePayPress(row.numero)}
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

            {/* Condições */}
            <View style={s.block}>
              <Text style={[s.blockTitle, { marginBottom: 6 }]}>Condições</Text>
              {conditions.map((item, idx) => (
                <View
                  key={item.label}
                  style={[s.conditionRow, idx > 0 && s.conditionDivider]}
                >
                  <Text style={s.conditionLabel}>{item.label}</Text>
                  <Text style={s.conditionValue}>{item.value}</Text>
                </View>
              ))}
            </View>

            {/* Rodapé */}
            <View style={s.footer}>
              <ScalePressable
                style={s.activityLink}
                onPress={() =>
                  router.push({
                    pathname: '/emprestimo-atividades',
                    params: { id: id ?? '' },
                  })
                }
                accessibilityRole="button"
              >
                <Text style={s.activityLinkText}>Registro de atividades</Text>
              </ScalePressable>

              <ScalePressable
                style={s.helpBtn}
                onPress={() =>
                  router.push({
                    pathname: '/emprestimo-ajuda',
                    params: {
                      id: id ?? '',
                      status,
                      contratoId: contratoId ?? '',
                      valor: String(Math.round(valor)),
                    },
                  })
                }
                accessibilityRole="button"
              >
                <HelpCircle size={20} color={C.ink} strokeWidth={2} />
                <Text style={s.helpBtnText}>Precisa de ajuda com esse empréstimo?</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },

  // Hero
  hero: {
    backgroundColor: C.heroBg,
    paddingHorizontal: spacing[5],
    paddingBottom: 48,
  },
  heroInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    marginLeft: -9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: fontSize.lg,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 22,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  statusText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.sm,
    includeFontPadding: false,
  },
  statusDate: {
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.onDarkMid,
    flexShrink: 0,
    includeFontPadding: false,
  },
  heroAmount: {
    marginTop: 8,
    fontFamily: fonts.bold,
    fontSize: fontSize.display,
    lineHeight: 48,
    letterSpacing: -0.6,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  heroSub: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: fontSize.base,
    lineHeight: 20,
    color: C.onDarkMid,
    includeFontPadding: false,
  },
  heroSubStrong: {
    fontFamily: fonts.bold,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroTrack: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 24,
    borderRadius: radii.full,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  heroFillRounded: {
    borderRadius: radii.full,
  },
  heroFillDue: {
    height: '100%',
  },
  heroPct: {
    marginTop: 8,
    fontFamily: fonts.bold,
    fontSize: fontSize.sm,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  heroPayBtn: {
    width: '100%',
    height: 48,
    marginTop: 20,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPayBtnText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    includeFontPadding: false,
  },

  // Overlapping sheet
  sheet: {
    flex: 1,
    marginTop: -24,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    backgroundColor: C.bg,
    borderTopWidth: C.isDark ? 1 : 0,
    borderTopColor: C.heroBorder,
  },
  sheetInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  // Card blocks
  block: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: radii.xl,
    padding: spacing[4],
    marginTop: spacing[3],
  },
  blockTitle: {
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    color: C.ink,
    marginBottom: 14,
    includeFontPadding: false,
  },

  // Info banner in funding/review
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: -4,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    lineHeight: 18,
    color: C.inkSoft,
  },

  // Timeline
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineRail: {
    width: 20,
    alignItems: 'center',
  },
  marker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.card,
    borderWidth: 2,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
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
    paddingBottom: 20,
  },
  expandBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  expandBtnText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  installmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  installmentMeta: {
    flex: 1,
    minWidth: 0,
  },
  installmentWhen: {
    fontFamily: fonts.medium,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  installmentWhenNext: {
    fontFamily: fonts.bold,
  },
  installmentAmount: {
    marginTop: 2,
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  installmentAmountNext: {
    fontSize: 17,
  },
  installmentAmountPaid: {
    color: C.inkSoft,
  },
  inlinePayBtn: {
    height: 40,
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
    borderWidth: 1.5,
    borderColor: C.line,
  },
  inlinePayText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.sm,
    includeFontPadding: false,
  },
  inlinePayTextPrimary: {
    color: C.ctaText,
  },
  inlinePayTextGhost: {
    color: C.ink,
  },

  // Conditions
  conditionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  conditionDivider: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  conditionLabel: {
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  conditionValue: {
    fontFamily: fonts.bold,
    fontSize: fontSize.base,
    color: C.ink,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },

  // Footer
  footer: {
    marginTop: 28,
    alignItems: 'center',
  },
  activityLink: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  activityLinkText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.base,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  helpBtn: {
    width: '100%',
    minHeight: 56,
    marginTop: 16,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  helpBtnText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
});
