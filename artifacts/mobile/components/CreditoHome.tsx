import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Calendar, Landmark, TriangleAlert, CircleAlert, CircleCheck } from 'lucide-react-native';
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

const CICLO_DIAS: Record<string, number> = { diario: 1, semanal: 7, mensal: 30 };

export default function CreditoHome() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: walletData, isLoading: walletLoading } = useWallet();
  const { data: borrowerData, isLoading: borrowerLoading } = useBorrowerProfile();
  const { data: allLoans } = useLoans();

  const bottomPadCredito = Math.max(insets.bottom, 16) + spacing[6];
  const hoje = useMemo(() => new Date(), []);

  const borrowerProfile  = borrowerData?.profile ?? null;
  const limiteTotal      = (borrowerProfile?.creditLimitCents ?? 0) / 100;
  const limiteUsado      = (borrowerProfile?.usedCreditCents  ?? 0) / 100;
  const limiteDisponivel = Math.max(0, limiteTotal - limiteUsado);
  const percentUsado     = limiteTotal > 0 ? Math.round((limiteUsado / limiteTotal) * 100) : 0;
  const saldoConta       = walletData ? walletData.wallet.balanceCents / 100 : 0;

  const activeLoans = (allLoans ?? []).filter(
    (e) => e.status === 'ativo' || e.status === 'atrasado',
  );
  const pendingLoans = (allLoans ?? []).filter(
    (e) => e.status === 'analise' || e.status === 'captacao',
  );
  const openLoans = (allLoans ?? []).filter(
    (e) => e.status === 'ativo' || e.status === 'atrasado' || e.status === 'analise' || e.status === 'captacao',
  );

  const totalLoans = openLoans.length;
  const hasAnyLoan = totalLoans > 0;
  const hasActive  = activeLoans.length > 0;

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

  const totalVencimentosAtrasados = activeLoans.reduce((soma, loan) => {
    const cicloDias     = CICLO_DIAS[loan.ciclo] ?? 30;
    const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
    let atrasados = 0;
    for (let i = loan.parcelasPagas + 1; i <= loan.parcelasTotal; i++) {
      if (addDays(dataConcessao, i * cicloDias) < hoje) atrasados++;
    }
    return soma + atrasados;
  }, 0);

  const hasAnyPastDueDate = activeLoans.some((loan) => {
    const cicloDias = CICLO_DIAS[loan.ciclo] ?? 30;
    const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
    const primeiroVencimento = addDays(dataConcessao, cicloDias);
    return primeiroVencimento < hoje;
  });

  const proximoVencimentoGeral = proximasParcelas.find((p) => p.diasParaVencer >= 0) ?? null;
  const totalEmAberto = proximasParcelas.reduce((sum, p) => sum + p.saldoDevedor, 0);

  const hour = hoje.getHours();
  const saudacao = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  return (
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
          ) : limiteTotal <= 0 ? (
            <>
              <Eyebrow context="dark">Limite</Eyebrow>
              <Text style={s.semLimiteTitle}>Sem limite disponível</Text>
              <Text style={s.semLimiteSub}>
                Ainda não há um limite liberado para você.
              </Text>
            </>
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
              {limiteDisponivel <= 0 ? (
                <View style={s.limitWarnRow}>
                  <CircleAlert size={18} color={C.redLight} strokeWidth={2} />
                  <Text style={[s.limitWarnText, { color: C.redLight }]}>
                    Você usou todo o seu limite
                  </Text>
                </View>
              ) : percentUsado >= 80 ? (
                <View style={s.limitWarnRow}>
                  <TriangleAlert size={18} color={C.amberLight} strokeWidth={2} />
                  <Text style={[s.limitWarnText, { color: C.amberLight }]}>
                    Limite quase atingido
                  </Text>
                </View>
              ) : null}
              <PrimaryButton
                label={limiteDisponivel > 0 ? 'Pedir empréstimo' : 'Limite esgotado'}
                disabled={limiteDisponivel <= 0}
                onPress={() => router.push('/novo-emprestimo')}
                style={limiteDisponivel <= 0 || percentUsado >= 80 ? { marginTop: 16 } : undefined}
              />
            </>
          )}
        </DarkCard>

        {/* Saldo / depósito em conta */}
        {!walletLoading && walletData && (
          <ContaCard variant="saldo" valor={saldoConta} onPress={() => router.push('/conta' as any)} />
        )}

        {/* Meus Empréstimos */}
        <SectionTitle style={s.sectionTitle}>Meus Empréstimos</SectionTitle>

        <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/emprestimos' as any)}>
          <LightCard style={s.loansDadoCard}>
            <View style={s.heroTopRow}>
              <View style={s.loansIconCircle}>
                <Landmark size={22} color={C.ink} strokeWidth={2} />
              </View>
              <View style={s.heroTextWrap}>
                <Text style={s.loansDadoValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  R$ {formatBRL(Math.round(totalEmAberto))}
                </Text>
                <BodyText color={C.inkSoft} size={fontSize['sm+']} style={{ marginTop: 2 }}>
                  {!hasAnyLoan
                    ? 'Nenhum empréstimo ativo'
                    : !hasActive
                      ? `${pendingLoans.length} ${pendingLoans.length === 1 ? 'empréstimo' : 'empréstimos'} em análise`
                      : pendingLoans.length > 0
                        ? `${activeLoans.length} em aberto · ${pendingLoans.length} em análise`
                        : `${activeLoans.length} ${activeLoans.length === 1 ? 'empréstimo' : 'empréstimos'} em aberto`}
                </BodyText>
              </View>
              <ChevronRight size={20} color={C.ink} strokeWidth={2} style={s.heroChevron} />
            </View>

            {proximoVencimentoGeral && (
              <View style={s.proximoVencRow}>
                <Calendar size={14} color={C.inkFaint} strokeWidth={2} />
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
                  <CircleCheck size={14} color={C.green} strokeWidth={2.2} />
                  <Text style={s.statusEmDiaText}>Em dia</Text>
                </View>
              ) : null
            )}
          </LightCard>
        </TouchableOpacity>

        {openLoans.length > 0 && (
          <View style={s.loanList}>
            {openLoans.map((loan) => (
              <LoanCard key={loan.id} loan={loan} />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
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
  semLimiteTitle: {
    fontFamily: fonts.semibold,
    fontSize: 28,
    color: '#fff',
    letterSpacing: -0.5,
    marginTop: 4,
    marginBottom: 6,
  },
  semLimiteSub: {
    fontSize: fontSize.base,
    color: C.onDarkMid,
    fontFamily: fonts.regular,
  },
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
    marginBottom: 20,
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
  limitWarnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: -4,
    marginBottom: 2,
  },
  limitWarnText: {
    fontSize: fontSize.base,
    fontFamily: fonts.semibold,
  },

  sectionTitle: { marginHorizontal: spacing[4], marginTop: 14, marginBottom: 12 },

  loansDadoCard: {
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  loansIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  heroTextWrap: { flex: 1, minWidth: 0 },
  loansDadoValue: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['4xl'],
    color: C.ink,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  heroChevron: { flexShrink: 0 },
  proximoVencRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },

  statusEmDia: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
    height: 28,
    paddingLeft: 9,
    paddingRight: 12,
    borderRadius: radii.full,
    backgroundColor: C.greenBg,
  },
  statusEmDiaText: { fontSize: fontSize.sm, fontFamily: fonts.semibold, color: C.green },

  loanList: { paddingHorizontal: spacing[4], gap: 12, marginTop: 4 },
});
