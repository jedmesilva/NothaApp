import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TriangleAlert, CircleAlert } from 'lucide-react-native';
import { useArea, useTabContentInsets } from '@/contexts/AreaContext';
import { useWallet } from '@/hooks/useWallet';
import { useLoans } from '@/hooks/useLoans';
import { useBorrowerProfile } from '@/hooks/useBorrowerProfile';
import { formatBRL, addDays } from '@/data/loans';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  DarkCard,
  PrimaryButton,
  ThinBar,
  Eyebrow,
  BigValue,
  SectionTitle,
  ContaCard,
  HeroLimitSkeleton,
  ResumoEmprestimosSkeleton,
  ScalePressable,
} from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ResumoEmprestimos } from '@/components/ResumoEmprestimos';
import { LoanCard } from '@/components/LoanCard';

const CICLO_DIAS: Record<string, number> = { diario: 1, semanal: 7, mensal: 30 };

function LoanGroupHeader({ titulo, quantidade }: { titulo: string; quantidade: number }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={s.groupHeader}>
      <Text style={s.groupTitle}>{titulo}</Text>
      <View style={s.groupCountBadge}>
        <Text style={s.groupCountText}>{quantidade}</Text>
      </View>
    </View>
  );
}

export default function CreditoHome() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { setCreditoTab, openEmprestimos, scrollToArea } = useArea();
  const { contentTopInset, contentBottomInset } = useTabContentInsets();
  const { data: walletData, isLoading: walletLoading } = useWallet();
  const {
    data: borrowerData,
    isLoading: borrowerLoading,
    isError: borrowerError,
    refetch: refetchBorrower,
  } = useBorrowerProfile();
  const {
    data: allLoans,
    isLoading: loansLoading,
    isError: loansError,
    refetch: refetchLoans,
  } = useLoans();

  const hoje = useMemo(() => new Date(), []);

  const borrowerProfile  = borrowerData?.profile ?? null;
  const limiteTotal      = (borrowerProfile?.creditLimitCents ?? 0) / 100;
  const limiteUsado      = (borrowerProfile?.usedCreditCents  ?? 0) / 100;
  const limiteDisponivel = Math.max(0, limiteTotal - limiteUsado);
  const percentUsado     = limiteTotal > 0 ? Math.round((limiteUsado / limiteTotal) * 100) : 0;
  const saldoConta       = walletData ? walletData.wallet.balanceCents / 100 : 0;

  const loansList = allLoans ?? [];
  const overdueLoans    = loansList.filter((e) => e.status === 'atrasado');
  const activeOnlyLoans = loansList.filter((e) => e.status === 'ativo');
  const fundingLoans    = loansList.filter((e) => e.status === 'captacao');
  const reviewLoans     = loansList.filter((e) => e.status === 'analise');

  const activeLoans = [...overdueLoans, ...activeOnlyLoans];

  const proximasParcelas = activeLoans
    .map((loan) => {
      const cicloDias     = CICLO_DIAS[loan.ciclo] ?? 30;
      const totalAPagar   = loan.valor * (1 + loan.taxaJurosTotal / 100);
      const valorParcela  = loan.parcelasTotal > 0 ? totalAPagar / loan.parcelasTotal : 0;
      const saldoDevedor  = Math.max(0, (loan.parcelasTotal - loan.parcelasPagas) * valorParcela);
      const dataConcessao = addDays(hoje, -(loan.diasDesdeConcessao ?? 0));
      const dataProxima   = addDays(dataConcessao, (loan.parcelasPagas + 1) * cicloDias);
      return { loanId: loan.id, valorParcela, saldoDevedor, data: dataProxima };
    })
    .sort((a, b) => a.data.getTime() - b.data.getTime());

  const parcelaPrincipal = proximasParcelas[0] ?? null;
  const totalEmAberto = proximasParcelas.reduce((sum, p) => sum + p.saldoDevedor, 0);

  const handleVerCaptacao = () => openEmprestimos('captacao');
  const handleVerAnalise  = () => openEmprestimos('analise');

  return (
    <ScrollView
      style={s.pageScroll}
      contentContainerStyle={[
        s.pageScrollContent,
        { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
      ]}
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
    >
      <View style={s.innerContainer}>
        <ScreenHeader title="Crédito" />

        {/* Limite disponível */}
        <DarkCard>
          {borrowerLoading ? (
            <HeroLimitSkeleton />
          ) : borrowerError ? (
            <>
              <Eyebrow context="dark">Limite</Eyebrow>
              <Text style={s.semLimiteTitle}>Não foi possível carregar</Text>
              <Text style={s.semLimiteSub}>
                Verifique sua conexão e tente novamente.
              </Text>
              <PrimaryButton
                label="Tentar novamente"
                onPress={() => refetchBorrower()}
                style={{ marginTop: 18 }}
              />
            </>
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
          <ContaCard variant="saldo" valor={saldoConta} onPress={() => scrollToArea('saldo')} />
        )}

        {/* Meus Empréstimos (Resumo + Grupos por status conforme DS v2.4) */}
        <SectionTitle style={s.sectionTitle}>Meus Empréstimos</SectionTitle>

        {loansLoading ? (
          <ResumoEmprestimosSkeleton />
        ) : loansError ? (
          <View style={s.errorCard}>
            <Text style={s.errorTitle}>Não foi possível carregar seus empréstimos</Text>
            <Text style={s.errorSub}>Verifique sua conexão e tente novamente.</Text>
            <ScalePressable
              style={s.retryBtn}
              onPress={() => refetchLoans()}
              accessibilityRole="button"
            >
              <Text style={s.retryBtnText}>Tentar novamente</Text>
            </ScalePressable>
          </View>
        ) : (
          <>
            <ResumoEmprestimos
              total={totalEmAberto}
              parcela={parcelaPrincipal?.valorParcela ?? 0}
              vencimento={parcelaPrincipal?.data ?? null}
              ativos={activeLoans.length}
              emCaptacao={fundingLoans.length}
              emAnalise={reviewLoans.length}
              hoje={hoje}
              onAbrir={() => setCreditoTab('emprestimos')}
              onPagar={() => {
                if (parcelaPrincipal) {
                  router.push({
                    pathname: '/emprestimo-detalhe',
                    params: { id: String(parcelaPrincipal.loanId), expand: '1' },
                  });
                }
              }}
              onVerCaptacao={handleVerCaptacao}
              onVerAnalise={handleVerAnalise}
            />

            {overdueLoans.length > 0 && (
              <View style={s.loanGroup}>
                <LoanGroupHeader titulo="Atrasado" quantidade={overdueLoans.length} />
                <View style={s.loanList}>
                  {overdueLoans.map((loan) => (
                    <LoanCard key={loan.id} loan={loan} />
                  ))}
                </View>
              </View>
            )}

            {activeOnlyLoans.length > 0 && (
              <View style={s.loanGroup}>
                <LoanGroupHeader titulo="Ativo" quantidade={activeOnlyLoans.length} />
                <View style={s.loanList}>
                  {activeOnlyLoans.map((loan) => (
                    <LoanCard key={loan.id} loan={loan} />
                  ))}
                </View>
              </View>
            )}

            {fundingLoans.length > 0 && (
              <View style={s.loanGroup}>
                <LoanGroupHeader titulo="Em captação" quantidade={fundingLoans.length} />
                <View style={s.loanList}>
                  {fundingLoans.map((loan) => (
                    <LoanCard key={loan.id} loan={loan} />
                  ))}
                </View>
              </View>
            )}

            {reviewLoans.length > 0 && (
              <View style={s.loanGroup}>
                <LoanGroupHeader titulo="Em análise" quantidade={reviewLoans.length} />
                <View style={s.loanList}>
                  {reviewLoans.map((loan) => (
                    <LoanCard key={loan.id} loan={loan} />
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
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
  sectionTitle: {
    marginHorizontal: spacing[4],
    marginTop: 14,
    marginBottom: 12,
  },
  loanGroup: {
    paddingHorizontal: spacing[4],
    marginTop: 2,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 12,
  },
  groupTitle: {
    fontSize: fontSize.md,
    fontFamily: fonts.bold,
    color: C.ink,
    includeFontPadding: false,
  },
  groupCountBadge: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCountText: {
    fontSize: fontSize.xs,
    fontFamily: fonts.bold,
    color: C.ink,
    includeFontPadding: false,
  },
  loanList: {
    gap: spacing[4],
    marginBottom: 8,
  },
  errorCard: {
    marginHorizontal: spacing[4],
    marginBottom: 14,
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  errorTitle: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.ink,
    textAlign: 'center',
  },
  errorSub: {
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: C.inkSoft,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 10,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    backgroundColor: C.ctaBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.base,
    color: C.ctaText,
  },
});
