import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedScrollHandler } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useArea, type Area } from '@/contexts/AreaContext';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/hooks/useWallet';
import { useLoans } from '@/hooks/useLoans';
import { useBorrowerProfile } from '@/hooks/useBorrowerProfile';
import { formatBRL, addDays, formatRelativeDueDate } from '@/data/loans';
import { palette as C, fonts, fontSize, radii, spacing, layout } from '@/constants/theme';
import {
  DarkCard, LightCard,
  PrimaryButton,
  ThinBar,
  Eyebrow, BigValue, SectionTitle, BodyText,
  ContaCard,
  AlertBanner,
} from '@/components/ds';
import { LoanCard } from '@/components/LoanCard';
import CarteiraScreen from './carteira';

const CICLO_DIAS: Record<string, number> = { diario: 1, semanal: 7, mensal: 30 };

export default function HomeScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { area, scrollProgress, commitArea, registerScrollTo } = useArea();
  const { user } = useAuth();
  const { data: walletData, isLoading: walletLoading } = useWallet();
  const { data: borrowerData, isLoading: borrowerLoading } = useBorrowerProfile();
  const { data: allLoans } = useLoans();

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth);

  const scrollRef = useRef<Animated.ScrollView>(null);
  const areaRef = useRef<Area>(area);
  const pageWidthRef = useRef<number>(pageWidth);
  const pageWidthSV = useSharedValue<number>(pageWidth);
  const isProgrammaticRef = useRef(false);
  const progTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSyncedInitialRef = useRef(false);

  areaRef.current = area;
  pageWidthRef.current = pageWidth;

  useEffect(() => {
    pageWidthSV.value = pageWidth;
  }, [pageWidth, pageWidthSV]);

  const bottomPadCredito = Math.max(insets.bottom, 16) + spacing[6];

  const scrollToPage = useCallback((target: Area, animated: boolean) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    if (progTimerRef.current) clearTimeout(progTimerRef.current);
    isProgrammaticRef.current = true;
    if (!animated) {
      scrollProgress.value = target === 'investir' ? 1 : 0;
    }
    scrollRef.current?.scrollTo({ x: target === 'investir' ? w : 0, animated });
    progTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, animated ? 450 : 60);
  }, [scrollProgress]);

  useEffect(() => {
    registerScrollTo((target) => {
      scrollToPage(target, true);
    });
    return () => {
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
    };
  }, [registerScrollTo, scrollToPage]);

  // Snap cleanly to the active area when returning to this tab (without re-running mid-swipe)
  useFocusEffect(
    useCallback(() => {
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      const id = requestAnimationFrame(() => {
        scrollToPage(target, false);
      });
      return () => cancelAnimationFrame(id);
    }, [scrollToPage, scrollProgress])
  );

  // Keep current page aligned whenever measured viewport width settles or rotates
  useEffect(() => {
    if (pageWidth <= 0) return;
    if (!hasSyncedInitialRef.current) {
      hasSyncedInitialRef.current = true;
    }
    const id = requestAnimationFrame(() => {
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      scrollRef.current?.scrollTo({
        x: target === 'investir' ? pageWidth : 0,
        animated: false,
      });
    });
    return () => cancelAnimationFrame(id);
  }, [pageWidth, scrollProgress]);

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextW = Math.round(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== pageWidthRef.current) {
      setMeasuredWidth(nextW);
    }
  }, []);

  const syncAreaFromOffset = useCallback((offsetX: number) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    const index = Math.round(offsetX / w);
    const nextArea: Area = index >= 1 ? 'investir' : 'credito';
    scrollProgress.value = nextArea === 'investir' ? 1 : 0;
    if (nextArea !== areaRef.current) {
      commitArea(nextArea);
    }
  }, [commitArea, scrollProgress]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      const w = pageWidthSV.value;
      if (w > 0) {
        const raw = event.contentOffset.x / w;
        scrollProgress.value = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      }
    },
  });

  const handleMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticRef.current) {
      isProgrammaticRef.current = false;
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
    }
    syncAreaFromOffset(e.nativeEvent.contentOffset.x);
  }, [syncAreaFromOffset]);

  const handleScrollEndDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS === 'web') {
      syncAreaFromOffset(e.nativeEvent.contentOffset.x);
    }
  }, [syncAreaFromOffset]);

  const hoje = useMemo(() => new Date(), []);

  const borrowerProfile  = borrowerData?.profile ?? null;
  const limiteTotal      = (borrowerProfile?.creditLimitCents ?? 0) / 100;
  const limiteUsado      = (borrowerProfile?.usedCreditCents  ?? 0) / 100;
  const limiteDisponivel = Math.max(0, limiteTotal - limiteUsado);
  const percentUsado     = limiteTotal > 0 ? Math.round((limiteUsado / limiteTotal) * 100) : 0;
  const saldoConta       = walletData ? walletData.wallet.balanceCents / 100 : 0;

  // Empréstimos com parcelas em aberto (ativo + atrasado)
  const activeLoans = (allLoans ?? []).filter(
    (e) => e.status === 'ativo' || e.status === 'atrasado'
  );

  // Empréstimos ainda em processo (análise ou captação)
  const pendingLoans = (allLoans ?? []).filter(
    (e) => e.status === 'analise' || e.status === 'captacao'
  );

  // Apenas empréstimos "em aberto" — exclui cancelados e quitados da home
  const openLoans = (allLoans ?? []).filter(
    (e) => e.status === 'ativo' || e.status === 'atrasado' || e.status === 'analise' || e.status === 'captacao'
  );

  const totalLoans = openLoans.length;
  const hasAnyLoan = totalLoans > 0;
  const hasActive  = activeLoans.length > 0;

  // Próxima parcela de cada empréstimo ativo
  const proximasParcelas = activeLoans.map((loan) => {
    const cicloDias     = CICLO_DIAS[loan.ciclo] ?? 30;
    const totalAPagar   = loan.valor * (1 + loan.taxaJurosTotal / 100);
    const valorParcela  = loan.parcelasTotal > 0 ? totalAPagar / loan.parcelasTotal : 0;
    const saldoDevedor  = (loan.parcelasTotal - loan.parcelasPagas) * valorParcela;
    const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
    const dataProxima   = addDays(dataConcessao, (loan.parcelasPagas + 1) * cicloDias);
    const diasParaVencer = Math.round((dataProxima.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
    return { loanId: loan.id, valorParcela, saldoDevedor, data: dataProxima, diasParaVencer };
  }).sort((a, b) => a.data.getTime() - b.data.getTime());

  // Contagem de vencimentos já atrasados (passado de hoje)
  const totalVencimentosAtrasados = activeLoans.reduce((soma, loan) => {
    const cicloDias     = CICLO_DIAS[loan.ciclo] ?? 30;
    const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
    let atrasados = 0;
    for (let i = loan.parcelasPagas + 1; i <= loan.parcelasTotal; i++) {
      if (addDays(dataConcessao, i * cicloDias) < hoje) atrasados++;
    }
    return soma + atrasados;
  }, 0);

  // Pelo menos um vencimento de qualquer empréstimo ativo já passou?
  const hasAnyPastDueDate = activeLoans.some((loan) => {
    const cicloDias = CICLO_DIAS[loan.ciclo] ?? 30;
    const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
    const primeiroVencimento = addDays(dataConcessao, cicloDias);
    return primeiroVencimento < hoje;
  });

  const proximoVencimentoGeral = proximasParcelas.find((p) => p.diasParaVencer >= 0) ?? null;
  const totalEmAberto = proximasParcelas.reduce((s, p) => s + p.saldoDevedor, 0);

  const hour = hoje.getHours();
  const saudacao = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <View style={s.screen} onLayout={handleContainerLayout}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        snapToInterval={pageWidth}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        onScrollEndDrag={handleScrollEndDrag}
        style={s.pager}
        contentContainerStyle={[s.pagerContent, { width: pageWidth * 2 }]}
      >
        {/* ── Page 1: Crédito ───────────────────────────────────────── */}
        <View style={[s.page, { width: pageWidth }]}>
          <ScrollView
            style={s.pageScroll}
            contentContainerStyle={[s.pageScrollContent, { paddingBottom: bottomPadCredito }]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <View style={s.innerContainer}>
              <Text style={s.greeting} numberOfLines={1}>
                {saudacao}, <Text style={s.greetingName}>{user?.name ?? ''}</Text>
              </Text>

              {/* Limite disponível */}
              <DarkCard>
                {borrowerLoading ? (
                  <ActivityIndicator color="#fff" style={{ marginVertical: 32 }} />
                ) : (
                  <>
                    <Eyebrow context="dark">Limite disponível</Eyebrow>
                    <BigValue context="dark" numberOfLines={1} adjustsFontSizeToFit>
                      R$ {formatBRL(limiteDisponivel)}
                    </BigValue>
                    <Text style={s.totalText}>de R$ {formatBRL(limiteTotal)}</Text>
                    <ThinBar pct={percentUsado} context="dark" style={{ marginBottom: 0 }} />
                    <View style={s.progressCaption}>
                      <Text style={s.progressCaptionText} numberOfLines={1}>
                        R$ {formatBRL(limiteUsado)} utilizados
                      </Text>
                      <Text style={s.progressCaptionPct}>{percentUsado}%</Text>
                    </View>
                    <PrimaryButton
                      label={limiteDisponivel > 0 ? 'Solicitar empréstimo' : 'Limite esgotado'}
                      disabled={limiteDisponivel <= 0}
                      onPress={() => router.push('/novo-emprestimo')}
                    />
                  </>
                )}
              </DarkCard>

              {/* Saldo / depósito em conta */}
              {!walletLoading && walletData && (
                <ContaCard variant="saldo" valor={saldoConta} onPress={() => router.push('/conta' as any)} />
              )}

              {/* ── Meus Empréstimos ──────────────────────────────────── */}
              <SectionTitle style={s.sectionTitle}>Meus Empréstimos</SectionTitle>

              <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/emprestimos' as any)}>
                <LightCard>
                  <View style={s.heroTopRow}>
                    <View style={s.heroTextWrap}>
                      <BigValue
                        context="light"
                        size="display"
                        style={{ lineHeight: 38 }}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        R$ {formatBRL(Math.round(totalEmAberto))}
                      </BigValue>
                      <BodyText color={C.inkSoft} style={{ marginTop: 4 }}>
                        {!hasAnyLoan
                          ? 'Nenhum empréstimo ativo'
                          : !hasActive
                            ? `${pendingLoans.length} ${pendingLoans.length === 1 ? 'empréstimo' : 'empréstimos'} em análise`
                            : pendingLoans.length > 0
                              ? `${activeLoans.length} em aberto · ${pendingLoans.length} em análise`
                              : `${activeLoans.length} ${activeLoans.length === 1 ? 'empréstimo' : 'empréstimos'} em aberto`}
                      </BodyText>
                    </View>
                    <Feather name="chevron-right" size={20} color={C.inkFaint} style={s.heroChevron} />
                  </View>

                  {proximoVencimentoGeral && (
                    <View style={s.proximoVencRow}>
                      <Feather name="calendar" size={14} color={C.inkFaint} />
                      <BodyText color={C.inkSoft} style={{ flex: 1, flexShrink: 1 }}>
                        Próximo vencimento{' '}
                        <Text style={{ fontFamily: fonts.bold, color: C.ink }}>
                          {formatRelativeDueDate(proximoVencimentoGeral.data)}
                        </Text>
                        {' · '}R$ {formatBRL(Math.round(proximoVencimentoGeral.valorParcela))}
                      </BodyText>
                    </View>
                  )}

                  {hasAnyLoan && (
                    totalVencimentosAtrasados > 0 ? (
                      <AlertBanner
                        variant="error"
                        message={`${totalVencimentosAtrasados} ${totalVencimentosAtrasados === 1 ? 'vencimento em atraso' : 'vencimentos em atraso'}`}
                        style={{ marginTop: 12 }}
                      />
                    ) : hasActive && hasAnyPastDueDate ? (
                      <View style={s.statusEmDia}>
                        <Feather name="check" size={14} color={C.ink} />
                        <Text style={s.statusEmDiaText}>Em dia</Text>
                      </View>
                    ) : null
                  )}
                </LightCard>
              </TouchableOpacity>

              {/* Lista de empréstimos em aberto (exclui cancelados e quitados) */}
              {openLoans.length > 0 && (
                <View style={s.loanList}>
                  {openLoans.map((loan) => (
                    <LoanCard key={loan.id} loan={loan} />
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        </View>

        {/* ── Page 2: Carteira (início da área Investir) ────────────── */}
        <View style={[s.page, { width: pageWidth }]}>
          <CarteiraScreen />
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  pager: {
    flex: 1,
    width: '100%',
  },
  pagerContent: {
    flexDirection: 'row',
    flexGrow: 0,
  },
  page: {
    flexGrow: 0,
    flexShrink: 0,
    height: '100%',
    overflow: 'hidden',
    backgroundColor: C.bg,
  },
  pageScroll: {
    flex: 1,
    width: '100%',
  },
  pageScrollContent: {
    flexGrow: 1,
  },
  innerContainer: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  greeting: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[4],
    fontSize: fontSize.lg,
    color: C.inkSoft,
    fontFamily: fonts.regular,
  },
  greetingName: { color: C.ink, fontFamily: fonts.bold },
  totalText: {
    fontSize: fontSize.md,
    color: C.onDarkMid,
    fontFamily: fonts.medium,
    marginBottom: 16,
    marginTop: 6,
  },
  progressCaption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 9,
    marginBottom: 22,
  },
  progressCaptionText: {
    flex: 1,
    flexShrink: 1,
    fontSize: fontSize['sm+'],
    color: C.onDarkFaint,
    fontFamily: fonts.regular,
  },
  progressCaptionPct: {
    flexShrink: 0,
    fontSize: fontSize['sm+'],
    color: C.onDarkFaint,
    fontFamily: fonts.regular,
  },

  sectionTitle: { marginHorizontal: spacing[4], marginTop: 14, marginBottom: 12 },

  // Hero card
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTextWrap: { flex: 1, minWidth: 0 },
  heroChevron: { marginTop: 4, flexShrink: 0 },
  proximoVencRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },

  // Status "Em dia"
  statusEmDia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: '#ECECEF',
  },
  statusEmDiaText: { fontSize: fontSize['sm+'], fontFamily: fonts.bold, color: C.ink },

  // Lista de loan cards
  loanList: { paddingHorizontal: spacing[4], gap: 12, marginTop: 4 },
});
