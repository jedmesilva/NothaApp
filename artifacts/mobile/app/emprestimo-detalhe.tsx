import React from 'react';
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
import {
  ScreenContainer,
  ScreenTopBar,
  FadeScrollView,
  DarkCard,
  BigValue,
  GhostButton,
  ScalePressable,
  DetailScreenSkeleton,
} from '@/components/ds';
import LoanSummaryCard from '@/components/LoanSummaryCard';
import LoanInstallmentsCard, {
  buildEstimatedInstallments,
  type LoanInstallmentItem,
} from '@/components/LoanInstallmentsCard';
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

export default function EmprestimoDetalheScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { id } = useLocalSearchParams<{ id: string; expand?: string }>();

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
  const items: LoanInstallmentItem[] = jaConcedido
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
    : buildEstimatedInstallments(parcelasTotal, valorParcela, cicloMeta.dias);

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
              {visualStatus === 'quitado'
                ? 'Você pagou'
                : visualStatus === 'cancelado'
                  ? 'Você pagaria'
                  : visualStatus === 'analise' || visualStatus === 'captacao'
                    ? 'Você pagará'
                    : 'Você paga'}{' '}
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

          {/* Parcelas — componente oficial compartilhado com Revisar e confirmar */}
          <LoanInstallmentsCard
            items={items}
            isGranted={jaConcedido}
            notice={
              isFunding
                ? 'As datas são uma previsão considerando a liberação hoje e podem avançar conforme o tempo de captação.'
                : isAnalise
                  ? 'As datas são uma previsão considerando a liberação hoje e podem avançar conforme o tempo de análise e captação.'
                  : undefined
            }
            nextInstallmentNumber={nextItem?.numero ?? null}
            nextDueTextColor={tone?.text}
            markerActiveColor={markerActiveColor}
            overdue={visualStatus === 'atrasada'}
            hasHeroPayButton={!!tone}
            onPayPress={handlePayPress}
          />

          {/* Resumo do empréstimo — mesmo card oficial de Novo empréstimo e Revisar e confirmar */}
          <LoanSummaryCard
            cicloKey={ciclo}
            numParcelas={parcelasTotal}
            valorParcela={valorParcela}
            taxaPct={taxaPct}
            totalAPagar={totalAPagar}
            contratoId={contratoId ?? `EMP-${id}`}
          />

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
