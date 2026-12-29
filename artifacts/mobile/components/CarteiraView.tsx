import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, ChevronRight } from 'lucide-react-native';
import { InvestimentoIcon } from '@/components/icons/NothaIcons';
import Svg, { Path, Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { formatBRL } from '@/data/loans';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { DarkCard, LightCard, ThinBar, Chip, SectionTitle, Eyebrow, BigValue, ScalePressable, CarteiraSkeleton, Skeleton } from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useArea, useTabContentInsets } from '@/contexts/AreaContext';
import { useInvestorPositions } from '@/hooks/useInvestorPositions';
import { useInvestorProfile, useActivateInvestorProfile } from '@/hooks/useInvestorProfile';
import { useInvestorCashflows } from '@/hooks/useInvestorCashflows';
import { xirr, totalInterestCents } from '@/lib/xirr';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function buildSmoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]; const p1 = pts[i + 1];
    const cpx = (p0.x + p1.x) / 2;
    d += ` C ${cpx} ${p0.y}, ${cpx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

const CHIPS = [
  { key: '7d', label: '7 dias' }, { key: '1m', label: '1 mês' },
  { key: '1a', label: '1 ano' },  { key: 'custom', label: 'Personalizado' },
];

function parseDateBR(s: string): Date | null {
  const parts = s.split('/');
  if (parts.length !== 3) return null;
  const [d, m, y] = parts.map(Number);
  if (!d || !m || !y || y < 2020 || y > 2100) return null;
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
}
function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export default function CarteiraView() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const g = useThemedStyles(makeGateStyles);
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [chartBoxW, setChartBoxW]   = useState(0);
  const [periodo, setPeriodo]       = useState('7d');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim]       = useState('');
  const { setInvestirTab } = useArea();
  const { contentTopInset, contentBottomInset } = useTabContentInsets();

  const handleChartLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 0 && w !== chartBoxW) setChartBoxW(w);
  }, [chartBoxW]);

  const {
    data: profileData,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useInvestorProfile();
  const activateMutation = useActivateInvestorProfile();
  const isInvestorActive = profileData?.profile?.status === 'active';

  const hoje = useMemo(() => new Date(), []);

  const {
    data: posData,
    isLoading: posLoading,
    isError: posError,
    refetch: refetchPos,
  } = useInvestorPositions(isInvestorActive);
  const summary   = posData?.summary;
  const positions = posData?.positions ?? [];

  const toDate = (s: string) => new Date(s + 'T00:00:00');

  const periodDates = useMemo(() => {
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    if (periodo === '7d') {
      const s = new Date(hoje); s.setDate(s.getDate() - 6);
      return { start: fmt(s), end: fmt(hoje) };
    }
    if (periodo === '1m') {
      const s = new Date(hoje); s.setMonth(s.getMonth() - 1);
      return { start: fmt(s), end: fmt(hoje) };
    }
    if (periodo === '1a') {
      const s = new Date(hoje); s.setFullYear(s.getFullYear() - 1);
      return { start: fmt(s), end: fmt(hoje) };
    }
    if (periodo === 'custom') {
      const inicio = parseDateBR(dataInicio); const fim = parseDateBR(dataFim);
      if (!inicio || !fim || fim <= inicio) return null;
      return { start: fmt(inicio), end: fmt(fim) };
    }
    return null;
  }, [periodo, dataInicio, dataFim, hoje]);

  const {
    data: cashflowData,
    isLoading: cashflowLoading,
    isError: cashflowError,
    refetch: refetchCashflows,
  } = useInvestorCashflows(
    periodDates?.start ?? null,
    periodDates?.end ?? null,
    isInvestorActive,
  );

  const investido       = (summary?.principalBalanceCents  ?? 0) / 100;
  const recebido        = (summary?.totalReturnedCents     ?? 0) / 100;
  const original        = (summary?.originalPrincipalCents ?? 0) / 100;
  const ativosCount     = summary?.activeCount ?? 0;

  const totalAReceber   = investido > 0 ? investido * 1.02 : 0;
  const aReceber        = Math.max(0, totalAReceber - recebido);
  const percentRecebido = totalAReceber > 0
    ? Math.round((recebido / totalAReceber) * 100)
    : 0;

  const hasInvestments  = investido > 0 || original > 0;

  const xirrRate = useMemo(() => {
    const cfs = cashflowData?.cashflows ?? [];
    if (cfs.length < 2) return null;
    return xirr(
      cfs.map((cf) => ({ date: new Date(cf.date + 'T12:00:00Z'), amountCents: cf.amountCents })),
    );
  }, [cashflowData]);

  const interestInPeriodCents = useMemo(
    () => totalInterestCents(cashflowData?.cashflows ?? []),
    [cashflowData],
  );

  const chartW = Math.max(120, chartBoxW > 0 ? chartBoxW : Math.round(windowWidth) - 76);
  const chartH = 120; const padTop = 10; const padBot = 6;

  const { labels, valores } = useMemo(() => {
    if (!periodDates) return { labels: [] as string[], valores: [] as number[] };

    const allCfs = (cashflowData?.cashflows ?? [])
      .map((cf) => ({ ms: new Date(cf.date + 'T12:00:00Z').getTime(), amountCents: cf.amountCents }))
      .sort((a, b) => a.ms - b.ms);

    if (allCfs.length === 0) return { labels: [] as string[], valores: [] as number[] };

    const inicio = new Date(periodDates.start + 'T00:00:00Z');
    const fim    = new Date(periodDates.end   + 'T00:00:00Z');
    const diffDays = Math.round((fim.getTime() - inicio.getTime()) / 86400000);

    type Bucket = { label: string; startMs: number; endMs: number };
    let buckets: Bucket[] = [];

    if (diffDays <= 14) {
      buckets = Array.from({ length: diffDays + 1 }, (_, i) => {
        const d = new Date(inicio); d.setDate(d.getDate() + i);
        const nx = new Date(d);    nx.setDate(nx.getDate() + 1);
        return { label: `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`, startMs: d.getTime(), endMs: nx.getTime() - 1 };
      });
    } else if (diffDays <= 60) {
      const weeks = Math.ceil(diffDays / 7);
      buckets = Array.from({ length: weeks }, (_, i) => {
        const d = new Date(inicio); d.setDate(d.getDate() + i * 7);
        const nx = new Date(d);    nx.setDate(nx.getDate() + 7);
        return { label: `Sem ${i + 1}`, startMs: d.getTime(), endMs: nx.getTime() - 1 };
      });
    } else {
      const months = Math.ceil(diffDays / 30);
      buckets = Array.from({ length: months }, (_, i) => {
        const d  = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + i, 1));
        const nx = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + i + 1, 1));
        return { label: MESES[d.getUTCMonth()], startMs: d.getTime(), endMs: nx.getTime() - 1 };
      });
    }

    let cumulative = 0;
    const vals = buckets.map((b) => {
      cumulative += allCfs
        .filter((cf) => cf.ms >= b.startMs && cf.ms <= b.endMs)
        .reduce((acc, cf) => acc + cf.amountCents, 0);
      return cumulative / 100;
    });

    return { labels: buckets.map((b) => b.label), valores: vals };
  }, [cashflowData, periodDates]);

  const padH    = 8;
  const maxVal  = valores.length > 0 ? Math.max(...valores) : 0;
  const minVal  = valores.length > 0 ? Math.min(...valores) : 0;
  const span    = Math.max(1, maxVal - minVal);
  const points  = valores.map((v, i) => ({
    x: valores.length > 1 ? padH + (i / (valores.length - 1)) * (chartW - padH * 2) : chartW / 2,
    y: maxVal === minVal
      ? chartH / 2
      : chartH - padBot - ((v - minVal) / span) * (chartH - padTop - padBot),
  }));
  const linePath = buildSmoothPath(points);
  const areaPath = points.length > 1
    ? `${linePath} L ${points[points.length - 1].x} ${chartH} L ${points[0].x} ${chartH} Z`
    : '';
  const step     = Math.max(1, Math.ceil(labels.length / 6));
  const visLabels = labels.filter((_, i) => i % step === 0 || i === labels.length - 1);

  if (profileLoading || (isInvestorActive && posLoading)) {
    return (
      <View style={s.screen}>
        <ScrollView
          style={s.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            s.scrollContent,
            { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
          ]}
        >
          <View style={s.innerContainer}>
            <ScreenHeader title="Investimento" />
            <CarteiraSkeleton />
          </View>
        </ScrollView>
      </View>
    );
  }

  if (profileError) {
    return (
      <View
        style={[
          g.wrap,
          { paddingTop: contentTopInset, paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <Text style={g.title}>Não foi possível carregar</Text>
        <Text style={g.body}>
          Verifique sua conexão e tente novamente para acessar seus investimentos.
        </Text>
        <ScalePressable style={g.btn} onPress={() => refetchProfile()}>
          <Text style={g.btnText}>Tentar novamente</Text>
        </ScalePressable>
      </View>
    );
  }

  const investorProfile = profileData?.profile;

  if (!investorProfile) {
    return (
      <View
        style={[
          g.wrap,
          { paddingTop: contentTopInset, paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <View style={g.iconWrap}>
          <InvestimentoIcon size={28} color={C.ink} strokeWidth={2} />
        </View>
        <Text style={g.title}>Ative o modo investimento</Text>
        <Text style={g.body}>
          Quando ativado, você libera o painel de investimentos, recebe ofertas
          de empréstimo e acompanha seus retornos por aqui.
        </Text>
        <ScalePressable
          style={[g.btn, activateMutation.isPending && g.btnDisabled]}
          onPress={() => activateMutation.mutate()}
          disabled={activateMutation.isPending}
        >
          {activateMutation.isPending
            ? <ActivityIndicator size="small" color={C.ctaText} />
            : <Text style={g.btnText}>Ativar modo investimento</Text>
          }
        </ScalePressable>
        {activateMutation.isError && (
          <Text style={g.errorText}>Não foi possível ativar. Tente novamente.</Text>
        )}
      </View>
    );
  }

  if (investorProfile.status === 'pending_review') {
    return (
      <View
        style={[
          g.wrap,
          { paddingTop: contentTopInset, paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <View style={[g.iconWrap, { backgroundColor: C.chipMuted }]}>
          <Clock size={28} color={C.inkSoft} strokeWidth={2} />
        </View>
        <Text style={g.title}>Perfil em análise</Text>
        <Text style={g.body}>
          Seu modo investimento está sendo analisado. Assim que for aprovado,
          as abas e ofertas serão liberadas aqui.
        </Text>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.scrollContent,
          { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
        ]}
        nestedScrollEnabled
      >
        <View style={s.innerContainer}>
          <ScreenHeader title="Investimento" />

          {posError ? (
            <LightCard>
              <Text style={s.errorTitle}>Não foi possível carregar seus investimentos</Text>
              <Text style={s.errorSub}>Verifique sua conexão e tente novamente.</Text>
              <ScalePressable style={s.retryBtn} onPress={() => refetchPos()} accessibilityRole="button">
                <Text style={s.retryBtnText}>Tentar novamente</Text>
              </ScalePressable>
            </LightCard>
          ) : (
          <>

          <ScalePressable
            style={s.heroCardWrap}
            onPress={() => setInvestirTab('ativos')}
            accessibilityRole="button"
          >
            <DarkCard style={s.heroCard}>
              <View style={s.heroTopRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Eyebrow context="dark">Total investido</Eyebrow>
                  <BigValue context="dark" numberOfLines={1} adjustsFontSizeToFit>
                    R$ {formatBRL(investido)}
                  </BigValue>
                  <Text style={s.ativosInlineLabel}>
                    {ativosCount} {ativosCount === 1 ? 'posição' : 'posições'}
                  </Text>
                </View>
                <ChevronRight size={22} color="rgba(255,255,255,0.45)" strokeWidth={2} style={{ flexShrink: 0, marginLeft: 8 }} />
              </View>

              {hasInvestments && (
                <>
                  <View style={s.heroDivider} />

                  <Eyebrow context="dark" style={{ marginBottom: 10 }}>Recebido</Eyebrow>
                  <View style={s.capitalPctRow}>
                    <Text style={s.capitalPct}>{percentRecebido}</Text>
                    <Text style={s.capitalPctSign}>%</Text>
                    <Text style={s.capitalPctLabel}>já retornou</Text>
                  </View>

                  <ThinBar pct={percentRecebido} context="dark" style={{ marginTop: 2, marginBottom: 18 }} />

                  <View style={s.receivedValuesRow}>
                    <Text style={s.receivedValue} numberOfLines={1} adjustsFontSizeToFit>
                      R$ {formatBRL(recebido)}
                    </Text>
                    <Text style={[s.receivedValue, { textAlign: 'right' }]} numberOfLines={1} adjustsFontSizeToFit>
                      R$ {formatBRL(aReceber)}
                    </Text>
                  </View>
                </>
              )}
            </DarkCard>
          </ScalePressable>

          <SectionTitle style={s.sectionTitle}>Rentabilidade</SectionTitle>
          <LightCard>
            <Text style={s.statLabel}>Período</Text>
            <View style={s.periodChips}>
              {CHIPS.map((c) => (
                <Chip key={c.key} label={c.label} active={periodo === c.key} onPress={() => setPeriodo(c.key)} />
              ))}
            </View>

            {periodo === 'custom' && (
              <View style={s.dateRangeRow}>
                <View style={s.dateInputWrap}>
                  <Text style={s.dateInputLabel}>Início</Text>
                  <TextInput style={s.dateInput} placeholder="DD/MM/AAAA" placeholderTextColor={C.inkFaint} keyboardType="numeric" value={dataInicio} onChangeText={(t) => setDataInicio(formatDateInput(t))} maxLength={10} multiline={false} numberOfLines={1} />
                </View>
                <View style={s.dateRangeSep} />
                <View style={s.dateInputWrap}>
                  <Text style={s.dateInputLabel}>Fim</Text>
                  <TextInput style={s.dateInput} placeholder="DD/MM/AAAA" placeholderTextColor={C.inkFaint} keyboardType="numeric" value={dataFim} onChangeText={(t) => setDataFim(formatDateInput(t))} maxLength={10} multiline={false} numberOfLines={1} />
                </View>
              </View>
            )}

            {!hasInvestments ? (
              <Text style={s.customEmptyHint}>Nenhum investimento no período</Text>
            ) : cashflowLoading ? (
              <View style={{ paddingTop: 4, gap: 12 }}>
                <View style={{ gap: 6 }}>
                  <Skeleton width="42%" height={28} radius={radii.sm} />
                  <Skeleton width="62%" height={14} radius={radii.full} />
                </View>
                <Skeleton width="100%" height={140} radius={radii.md} />
              </View>
            ) : cashflowError ? (
              <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                <Text style={s.errorSub}>Não foi possível carregar a rentabilidade.</Text>
                <ScalePressable style={s.retryBtn} onPress={() => refetchCashflows()} accessibilityRole="button">
                  <Text style={s.retryBtnText}>Tentar novamente</Text>
                </ScalePressable>
              </View>
            ) : xirrRate !== null || valores.length > 0 ? (
              <>
                <View style={{ marginBottom: 16 }}>
                  <Text style={s.chartReturnValue} numberOfLines={1} adjustsFontSizeToFit>
                    {xirrRate !== null ? (() => {
                      const pct = xirrRate * 100;
                      const rounded = Math.round(pct * 10) / 10;
                      const sign = rounded > 0 ? '+' : '';
                      return `${sign}${rounded === 0 ? '0.0' : pct.toFixed(1)}% a.a.`;
                    })() : '—'}
                  </Text>
                  <Text style={s.chartReturnSub}>
                    {interestInPeriodCents > 0
                      ? `R$ ${formatBRL(interestInPeriodCents / 100)} em juros no período`
                      : 'Sem rendimentos no período'}
                  </Text>
                </View>
                {valores.length > 1 && (
                  <View style={s.chartBox} onLayout={handleChartLayout}>
                    <Svg width={chartW} height={chartH}>
                      <Defs>
                        <SvgLinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%"   stopColor={C.chartFill} stopOpacity={C.isDark ? '0.24' : '0.16'} />
                          <Stop offset="100%" stopColor={C.chartFill} stopOpacity="0" />
                        </SvgLinearGradient>
                      </Defs>
                      <Path d={areaPath} fill="url(#fill)" />
                      <Path d={linePath} fill="none" stroke={C.chartStroke} strokeWidth="2.5" strokeLinecap="round" />
                      {points.length > 0 && (
                        <Circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={4} fill={C.chartStroke} stroke={C.card} strokeWidth={2} />
                      )}
                    </Svg>
                    <View style={s.axisLabels}>
                      {visLabels.map((l, i) => <Text key={i} style={s.axisLabel}>{l}</Text>)}
                    </View>
                  </View>
                )}
              </>
            ) : periodo === 'custom' && !periodDates ? (
              <Text style={s.customEmptyHint}>Preencha as duas datas para ver o rendimento do período</Text>
            ) : (
              <Text style={s.customEmptyHint}>Nenhum rendimento registrado neste período ainda</Text>
            )}
          </LightCard>
          </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const makeGateStyles = (C: AppPalette) => StyleSheet.create({
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  wrap:       { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, backgroundColor: C.bg },
  iconWrap:   { width: 64, height: 64, borderRadius: 32, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center', marginBottom: spacing[5] },
  title:      { fontFamily: fonts.display, fontSize: fontSize['3xl'], color: C.ink, letterSpacing: -0.2, marginBottom: 10, textAlign: 'center' },
  body:       { fontSize: fontSize['base+'], color: C.inkSoft, fontFamily: fonts.regular, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  btn:        { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg, height: layout.buttonHeight },
  btnDisabled:{ opacity: 0.45 },
  btnText:    { fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ctaText },
  errorText:  { marginTop: spacing[3], fontSize: fontSize.sm, color: C.red, fontFamily: fonts.regular, textAlign: 'center' },
});

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: { flex: 1, width: '100%', backgroundColor: C.bg, overflow: 'hidden' },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { flexGrow: 1 },
  innerContainer: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  sectionTitle: { marginHorizontal: spacing[4], marginTop: 4, marginBottom: 10 },
  capitalPctRow:  { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 4 },
  capitalPct:     { fontFamily: fonts.display, fontSize: 52, color: '#fff', letterSpacing: -1.5, lineHeight: 52, includeFontPadding: false },
  capitalPctSign: { fontFamily: fonts.display, fontSize: fontSize['4xl'], color: 'rgba(255,255,255,0.55)', lineHeight: 52, includeFontPadding: false },
  capitalPctLabel:{ fontFamily: fonts.medium, fontSize: fontSize.md, color: 'rgba(255,255,255,0.40)', marginLeft: 4 },
  statLabel:   { fontSize: fontSize.xs, color: C.inkFaint, fontFamily: fonts.semibold, letterSpacing: 0.2, textTransform: 'uppercase', marginBottom: 5 },
  heroCardWrap:     { marginHorizontal: spacing[4], marginBottom: 14 },
  heroCard:         { marginHorizontal: 0, marginBottom: 0 },
  heroTopRow:       { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  ativosInlineLabel:{ fontSize: fontSize['sm+'], color: 'rgba(255,255,255,0.5)', fontFamily: fonts.medium, marginTop: 6 },
  heroDivider:      { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 20 },
  receivedValuesRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  receivedValue: { flex: 1, minWidth: 0, fontFamily: fonts.display, fontSize: fontSize['2xl'], color: '#fff', letterSpacing: -0.3 },
  periodChips:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  chartBox: { width: '100%', overflow: 'hidden' },
  chartReturnValue: { fontFamily: fonts.display, fontSize: fontSize['7xl'], color: C.ink, letterSpacing: -0.6 },
  chartReturnSub:   { fontSize: fontSize.base, color: C.inkSoft, fontFamily: fonts.medium, marginTop: 4, marginBottom: 12 },
  axisLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisLabel:  { fontSize: 10.5, color: C.inkFaint, fontFamily: fonts.medium },
  dateRangeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, gap: 10 },
  dateInputWrap:  { flex: 1, minWidth: 0 },
  dateInputLabel: { fontSize: fontSize['2xs'], fontFamily: fonts.semibold, color: C.inkFaint, letterSpacing: 0.2, textTransform: 'uppercase', marginBottom: 6 },
  dateInput:      { height: 46, borderRadius: radii.full, backgroundColor: C.inputBg, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 0, margin: 0, fontSize: fontSize.md, fontFamily: fonts.medium, color: C.ink, includeFontPadding: false, textAlignVertical: 'center', outlineWidth: 0 } as any,
  dateRangeSep:   { width: 12, height: 1.5, backgroundColor: C.line, marginTop: 18 },
  customEmptyHint: { fontSize: fontSize.base, color: C.inkFaint, fontFamily: fonts.regular, textAlign: 'center', paddingVertical: 24 },
  errorTitle: { fontFamily: fonts.semibold, fontSize: fontSize.md, color: C.ink, textAlign: 'center', marginBottom: 6 },
  errorSub: { fontFamily: fonts.regular, fontSize: fontSize.sm, color: C.inkSoft, textAlign: 'center' },
  retryBtn: { marginTop: 14, alignSelf: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg, alignItems: 'center', justifyContent: 'center' },
  retryBtnText: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ctaText },
});
