import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Zap,
  Users,
  Clock,
  CircleAlert,
  CheckCheck,
  XCircle,
  Info,
  HelpCircle,
} from 'lucide-react-native';
import { CheckIcon } from '@/components/icons/NothaIcons';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CICLO_META,
  formatDataShort,
  parcelasLabel,
} from '@/data/loans';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import {
  ScreenContainer,
  ScreenTopBar,
  FadeScrollView,
  DarkCard,
  LightCard,
  SectionTitle,
  BigValue,
  InfoRows,
  GhostButton,
  ScalePressable,
  DetailScreenSkeleton,
} from '@/components/ds';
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

export default function EmprestimoDetalheScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id: string; expand?: string }>();
  const [showAllInstallments, setShowAllInstallments] = useState(false);

  const { data, isLoading } = useLoan(id ?? '');

  if (isLoading || !data) {
    return (
      <ScreenContainer>
        <ScreenTopBar title="Detalhes do empréstimo" onBack={() => router.back()} />
        <FadeScrollView contentContainerStyle={s.scrollContent}>
          <DetailScreenSkeleton />
        </FadeScrollView>
      </ScreenContainer>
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

  // Cabeçalho do hero card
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
      statusDate = nextItem?.due ? `dia ${formatDueDate(nextItem.due)}` : '';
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
      statusDate = nextItem?.due ? `próxima em ${formatDueDate(nextItem.due)}` : '';
      break;
  }

  const renderStatusIcon = () => {
    const props = { size: 15, color: statusColor, strokeWidth: 2.2 };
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

  // Quando ainda não concedido e há mais de 3 parcelas, recolhe as intermediárias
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

  const markerActiveColor = tone?.fill ?? (C.isDark ? C.green : C.ink);

  return (
    <ScreenContainer>
      <ScreenTopBar
        title="Detalhes do empréstimo"
        onBack={() => router.back()}
      />

      <FadeScrollView
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          {/* Hero Card oficial do Notha DS */}
          <DarkCard style={s.heroCard}>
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

            <BigValue
              context="dark"
              size="hero"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={s.heroAmount}
            >
              {brl(valor)}
            </BigValue>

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
          </DarkCard>

          {/* Parcelas — LightCard oficial do Notha DS */}
          <LightCard style={s.sectionCard}>
            <SectionTitle style={s.cardTitle}>Parcelas</SectionTitle>

            {!jaConcedido && (
              <View style={s.infoRow}>
                <Info size={16} color={C.inkSoft} strokeWidth={2} style={{ marginTop: 2 }} />
                <Text style={s.infoText}>
                  {isFunding
                    ? 'As datas dos vencimentos serão confirmadas após a conclusão da captação.'
                    : 'As datas dos vencimentos serão definidas após a análise e a captação.'}
                </Text>
              </View>
            )}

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
          </LightCard>

          {/* Resumo do empréstimo — LightCard + InfoRows oficiais do Notha DS */}
          <LightCard style={s.conditionsCard}>
            <SectionTitle style={s.conditionsTitle}>Resumo do empréstimo</SectionTitle>
            <InfoRows
              items={[
                { label: 'Total a pagar', value: brl(totalAPagar) },
                { label: 'Taxa no período', value: pctLabel(taxaPct) },
                { label: 'Contrato', value: contratoId ?? `EMP-${id}` },
              ]}
            />
          </LightCard>

          {/* Rodapé com componentes oficiais do Notha DS */}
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

          <GhostButton
            label="Precisa de ajuda?"
            icon={HelpCircle}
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
            style={s.helpBtn}
          />
        </View>
      </FadeScrollView>
    </ScreenContainer>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  scrollContent: {
    paddingTop: spacing[3],
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  // Hero card
  heroCard: {
    marginBottom: spacing[4],
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  statusText: {
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    includeFontPadding: false,
  },
  statusDate: {
    fontFamily: fonts.regular,
    fontSize: fontSize.base,
    color: C.onDarkMid,
    flexShrink: 0,
    includeFontPadding: false,
  },
  heroAmount: {
    marginTop: spacing[4],
    fontVariant: ['tabular-nums'],
  },
  heroSub: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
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
    height: 10,
    marginTop: spacing[6],
    borderRadius: radii.full,
    overflow: 'hidden',
    backgroundColor: C.onDarkTrack,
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
    marginTop: spacing[2.5],
    fontFamily: fonts.bold,
    fontSize: fontSize.md,
    color: '#FFFFFF',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  heroPayBtn: {
    width: '100%',
    height: layout.buttonHeight,
    marginTop: spacing[5],
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPayBtnText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['lg+'],
    includeFontPadding: false,
  },

  // Parcelas card
  sectionCard: {
    marginBottom: spacing[4],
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

  // Condições card
  conditionsCard: {
    marginBottom: spacing[4],
    paddingBottom: spacing[2],
  },
  conditionsTitle: {
    marginBottom: spacing[3],
  },

  // Footer
  activityLink: {
    alignSelf: 'center',
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
    marginTop: spacing[1],
  },
  activityLinkText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.base,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  helpBtn: {
    marginHorizontal: spacing[4],
    marginTop: spacing[2],
  },
});
