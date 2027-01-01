import React from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FileText, Download, ChevronRight } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { fonts, fontSize, layout, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ScreenTopBar,
  FadeScrollView,
  DarkCard,
  LightCard,
  SectionTitle,
  Eyebrow,
  BigValue,
  ScalePressable,
} from '@/components/ds';
import LoanSummaryCard from '@/components/LoanSummaryCard';
import LoanInstallmentsCard, { buildEstimatedInstallments } from '@/components/LoanInstallmentsCard';
import { CICLO_META, parcelasLabel } from '@/data/loans';
import { useCreateLoan } from '@/hooks/useLoans';
import type { CreateLoanInput } from '@/hooks/useLoans';

const fmtBRL = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CONTRATO_PREVIEW =
  'Este instrumento formaliza o empréstimo entre o tomador identificado nesta plataforma e o(s) credor(es) que fizerem o aporte do valor solicitado, nas condições descritas no resumo acima.';

export default function AceiteContratoScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const params = useLocalSearchParams<{
    valorCentavos: string;
    cicloKey: string;
    numPeriodos: string;
    prazoDias: string;
    taxaTotal: string;
    valorParcela: string;
    totalAPagar: string;
    primeiraParcela: string;
    vencimentoFinal: string;
  }>();

  const valorCentavos = parseInt(params.valorCentavos ?? '50000', 10);
  const valorReais = valorCentavos / 100;
  const cicloKey = params.cicloKey ?? 'semanal';
  const numPeriodos = parseInt(params.numPeriodos ?? '8', 10);
  const prazoDias = parseInt(params.prazoDias ?? '56', 10);
  const taxaTotal = parseFloat(params.taxaTotal ?? '14.3');
  const valorParcela = parseFloat(params.valorParcela ?? '114.33');
  const totalAPagar = parseFloat(params.totalAPagar ?? '914.67');
  const cicloMeta = CICLO_META[cicloKey] ?? CICLO_META.semanal;
  const estimatedInstallments = buildEstimatedInstallments(
    numPeriodos,
    valorParcela,
    cicloMeta.dias,
  );

  const createLoan = useCreateLoan();

  const handleConfirmar = async () => {
    const input: CreateLoanInput = {
      amountCents: parseInt(params.valorCentavos ?? '50000', 10),
      cicloKey: cicloKey as CreateLoanInput['cicloKey'],
      numPeriodos,
      prazoDias,
      taxaTotal,
    };

    try {
      const result = await createLoan.mutateAsync(input);
      router.dismissAll();
      router.push({ pathname: '/emprestimo-detalhe', params: { id: result.loan.id } });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao criar solicitação. Tente novamente.';
      Alert.alert('Erro', message);
    }
  };

  const handleLerContrato = () => {
    router.push({
      pathname: '/contrato-leitura',
      params: {
        valorCentavos: params.valorCentavos,
        cicloKey,
        numPeriodos: params.numPeriodos,
        prazoDias: params.prazoDias,
        taxaTotal: params.taxaTotal,
        valorParcela: params.valorParcela,
        totalAPagar: params.totalAPagar,
        primeiraParcela: params.primeiraParcela,
        vencimentoFinal: params.vencimentoFinal,
      },
    });
  };

  return (
    <View style={[s.screen, { paddingTop: topPad }]}>
      {/* Header */}
      <ScreenTopBar title="Revisar e confirmar" onBack={() => router.back()} />

      <FadeScrollView
        contentContainerStyle={{ paddingTop: spacing[3], paddingBottom: 110 + insets.bottom }}
      >
        <View style={s.inner}>
          {/* ── Hero dark card: valor solicitado ── */}
          <DarkCard style={s.heroCard}>
            <Eyebrow context="dark" style={s.heroEyebrow}>Valor solicitado</Eyebrow>
            <BigValue
              context="dark"
              size="hero"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={s.heroAmount}
            >
              R$ {fmtBRL(valorReais)}
            </BigValue>
            <Text style={s.heroSub}>
              Você pagará {parcelasLabel(cicloKey, numPeriodos)} de{' '}
              <Text style={s.heroSubStrong}>R$ {fmtBRL(valorParcela)}</Text>
            </Text>
          </DarkCard>

          {/* ── Parcelas (previsão) ── */}
          <LoanInstallmentsCard
            items={estimatedInstallments}
            isGranted={false}
            notice="As datas são uma previsão considerando a liberação hoje e podem avançar conforme o tempo de análise e captação."
          />

          {/* ── Resumo ── */}
          <LoanSummaryCard
            cicloKey={cicloKey}
            numParcelas={numPeriodos}
            valorParcela={valorParcela}
            taxaPct={taxaTotal}
            totalAPagar={totalAPagar}
          />

          {/* ── Contrato ── */}
          <LightCard style={s.contractCard}>
            <SectionTitle style={s.cardTitle}>Contrato de empréstimo</SectionTitle>
            <View style={s.contractTopRow}>
              <View style={s.contractTitleGroup}>
                <View style={s.contractIconBadge}>
                  <FileText size={15} color={C.ink} strokeWidth={2} />
                </View>
                <Text style={s.contractTitle}>Termos e condições</Text>
              </View>
              <ScalePressable variant="small" style={s.downloadBtn}>
                <Download size={14} color={C.inkSoft} strokeWidth={2} />
                <Text style={s.downloadText}>PDF</Text>
              </ScalePressable>
            </View>

            <Text style={s.contractPreview} numberOfLines={2}>
              {CONTRATO_PREVIEW}
            </Text>

            <ScalePressable
              style={s.contractNavRow}
              onPress={handleLerContrato}
            >
              <Text style={s.contractNavText}>Ler contrato completo</Text>
              <ChevronRight size={16} color={C.inkFaint} strokeWidth={2} />
            </ScalePressable>
          </LightCard>
        </View>
      </FadeScrollView>

      {/* Fixed CTA */}
      <View style={[s.ctaBar, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <ScalePressable
          style={[s.ctaButton, createLoan.isPending && s.ctaButtonDisabled]}
          onPress={handleConfirmar}
          disabled={createLoan.isPending}
        >
          {createLoan.isPending ? (
            <ActivityIndicator color={C.ctaText} />
          ) : (
            <Text style={s.ctaText}>Confirmar e solicitar</Text>
          )}
        </ScalePressable>
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  // Hero dark card
  heroCard: {
    marginBottom: 14,
  },
  heroEyebrow: {
    marginBottom: 8,
  },
  heroAmount: {
    marginBottom: 6,
  },
  heroSub: {
    fontSize: fontSize.base,
    fontFamily: fonts.regular,
    color: C.onDarkSoft,
  },
  heroSubStrong: {
    fontFamily: fonts.semibold,
    color: '#fff',
  },

  // Contract card
  contractCard: {
    marginBottom: spacing[4],
  },
  cardTitle: {
    marginBottom: spacing[3],
  },
  contractTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  contractTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  contractIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contractTitle:   { fontSize: fontSize.md, fontFamily: fonts.bold, color: C.ink },
  downloadBtn:     { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 4 },
  downloadText:    { fontSize: fontSize['sm+'], fontFamily: fonts.semibold, color: C.inkSoft },
  contractPreview: {
    fontSize: fontSize.base,
    lineHeight: 20,
    color: C.inkSoft,
    fontFamily: fonts.regular,
    marginBottom: 14,
  },
  contractNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    backgroundColor: C.chipMuted,
    borderRadius: radii.full,
    paddingHorizontal: 18,
  },
  contractNavText: {
    fontSize: fontSize['base+'],
    lineHeight: 18,
    fontFamily: fonts.semibold,
    color: C.ink,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },

  // CTA
  ctaBar: {
    paddingHorizontal: spacing[4],
    paddingTop: 14,
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  ctaButton: {
    backgroundColor: C.ctaBg,
    borderRadius: radii.full,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonDisabled: {
    opacity: 0.45,
  },
  ctaText: { fontFamily: fonts.semibold, fontSize: fontSize['lg+'], color: C.ctaText, letterSpacing: 0.1 },
});
