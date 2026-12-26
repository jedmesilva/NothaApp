import React, { useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronUp, ChevronDown, Info, Check, HelpCircle } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CICLO_META, formatBRL, addDays, formatData, formatDataShort } from '@/data/loans';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { BackButton, FadeScrollView, StatusBadge, PoolBar, DetailGrid, InstallmentBadge, AlertBanner, DetailLabel, ScalePressable } from '@/components/ds';
import { PaymentProgress } from '@/components/PaymentProgress';
import { OfferPaymentHint } from '@/components/OfferPaymentHint';
import type { LoanStatus } from '@/components/ds';
import { useLoan, mapLoan } from '@/hooks/useLoans';

export default function EmprestimoDetalheScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id, expand } = useLocalSearchParams<{ id: string; expand?: string }>();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;
  const [showVencimentos, setShowVencimentos] = useState(expand === '1');

  const { data, isLoading } = useLoan(id ?? '');

  if (isLoading || !data) {
    return (
      <View style={[s.screen, { paddingTop: topPad, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={C.ink} />
      </View>
    );
  }

  const emprestimo = mapLoan(data.loan);
  const { valor, taxaJurosTotal, prazoDias, ciclo, parcelasTotal, status, contratoId, diasDesdeConcessao, valorCaptado, createdAt, fundingStartedAt } = emprestimo;
  const cicloMeta    = CICLO_META[ciclo];
  const totalAPagar  = valor * (1 + taxaJurosTotal / 100);
  const valorParcela = totalAPagar / parcelasTotal;

  const hoje = new Date();

  // Datas derivadas
  const dataBase = diasDesdeConcessao != null
    ? addDays(hoje, -diasDesdeConcessao)
    : hoje;
  const dataConcessao         = dataBase;
  const dataSolicitacao       = addDays(dataConcessao, -3);
  const dataCaptacaoIniciada  = addDays(dataSolicitacao, 1);
  const dataCaptacaoConcluida = addDays(dataConcessao, -1);
  const dataVencimentoFinal   = addDays(dataConcessao, prazoDias);

  const jaConcedido        = status !== 'analise' && status !== 'captacao' && status !== 'cancelado';
  const jaCaptacaoIniciada = status !== 'analise';

  // ── Parcelas ──────────────────────────────────────────────────────────────
  // Quando ainda não concedido (análise/captação), mostra previsão relativa
  // à concessão em vez de datas fictícias.
  const parcelasPrevisao = !jaConcedido
    ? Array.from({ length: parcelasTotal }, (_, i) => ({
        numero:         i + 1,
        diasAposConcessao: (i + 1) * cicloMeta.dias,
        amountCents:    Math.round(valorParcela * 100),
      }))
    : null;

  // Quando concedido, os vencimentos vêm sempre do banco de dados.
  const parcelas = jaConcedido
    ? data.installments.map((inst) => ({
        numero:      inst.installmentNumber,
        data:        new Date(inst.dueDate),
        status:      inst.status === 'paid' ? 'paga' : inst.status === 'overdue' ? 'atrasada' : 'pendente',
        paidAt:      inst.paidAt ? new Date(inst.paidAt) : null,
        amountCents: inst.amountCents,
      }))
    : [];

  const pagas             = parcelas.filter((p) => p.status === 'paga').length;
  const parcelasAtrasadas = parcelas.filter((p) => p.status === 'atrasada');
  const parcelasRestantes = parcelasTotal - pagas;
  const percentPago       = parcelasTotal > 0 ? Math.round((pagas / parcelasTotal) * 100) : 0;
  const valorPago         = pagas * valorParcela;
  const todosPagesPagos   = pagas >= parcelasTotal;

  const maisAntiga = parcelasAtrasadas.length > 0
    ? parcelasAtrasadas.reduce((ant, p) => p.data < ant.data ? p : ant)
    : null;
  const diasEmAtraso = maisAntiga
    ? Math.round((hoje.getTime() - maisAntiga.data.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const percentCaptado = valorCaptado && valor > 0
    ? Math.round((valorCaptado / valor) * 100)
    : 0;

  return (
    <View style={[s.screen, { paddingTop: topPad }]}>
      {/* Header */}
      <View style={s.header}>
        <BackButton onPress={() => router.back()} />
        <Text style={s.title}>Detalhes do empréstimo</Text>
      </View>

      <FadeScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        {/* Alerta de atraso */}
        {parcelasAtrasadas.length > 0 && maisAntiga && (
          <AlertBanner
            style={{ marginHorizontal: spacing[4], marginTop: spacing[4], marginBottom: 2 }}
            title={parcelasAtrasadas.length === 1 ? '1 vencimento em atraso' : `${parcelasAtrasadas.length} vencimentos em atraso`}
            message={`${parcelasAtrasadas.length === 1 ? 'Venceu' : 'O mais antigo venceu'} em ${formatData(maisAntiga.data)} · há ${diasEmAtraso} ${diasEmAtraso === 1 ? 'dia' : 'dias'}`}
          />
        )}

        {/* Hero dark card */}
        <View style={s.heroCard}>
          <View style={s.heroTopRow}>
            <Text style={s.heroEyebrow}>Valor do empréstimo</Text>
            <StatusBadge
              status={status as LoanStatus}
              context="dark"
              createdAt={status === 'captacao' ? fundingStartedAt : createdAt}
            />
          </View>

          <Text style={s.heroValue}>R$ {formatBRL(valor)}</Text>
          <Text style={s.heroSub}>R$ {formatBRL(Math.round(valorParcela))}/{cicloMeta.unidade}</Text>

          {status === 'captacao' && <View style={s.heroDivider} />}
          {status === 'captacao' && (
            <PoolBar
              label="Captação"
              headLeft={`${percentCaptado}% captado`}
              headRight={`R$ ${formatBRL(Math.round(valorCaptado ?? 0))} de R$ ${formatBRL(valor)}`}
              segments={[{ pct: percentCaptado, variant: 'primary' }]}
              context="dark"
              style={{ marginBottom: 22 }}
            />
          )}

          {(status === 'ativo' || status === 'atrasado' || status === 'quitado') && (
            <PoolBar
              label="Pagamento"
              headLeft={`${percentPago}% pago`}
              headRight={`R$ ${formatBRL(Math.round(valorPago))} de R$ ${formatBRL(Math.round(totalAPagar))}`}
              segments={[{ pct: percentPago, variant: 'primary' }]}
              context="dark"
              style={{ marginBottom: 22 }}
            />
          )}

          <DetailGrid
            context="dark"
            items={[
              { label: 'Parcelas',   value: `${parcelasTotal} ${parcelasTotal === 1 ? cicloMeta.unidade : cicloMeta.unidadePlural}`, sub: jaConcedido ? `vence ${formatDataShort(dataVencimentoFinal)}` : undefined },
              { label: 'Ciclo',      value: cicloMeta.label },
              { label: 'Taxa total', value: `${taxaJurosTotal}%` },
              { label: status === 'quitado' ? 'Total pago' : 'Total a pagar', value: `R$ ${formatBRL(Math.round(totalAPagar))}` },
            ]}
          />
        </View>

        {/* ── Pagamento (colapsável) ── */}
        <View style={s.vencimentosCard}>
          <ScalePressable
            style={s.sectionHeaderPressable}
            scaleTo={0.99}
            onPress={() => setShowVencimentos((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showVencimentos }}
          >
            <View style={s.sectionHeader}>
              <DetailLabel style={{ marginBottom: 0 }}>Pagamento</DetailLabel>
              {showVencimentos
                ? <ChevronUp size={18} color={C.inkFaint} strokeWidth={2} />
                : <ChevronDown size={18} color={C.inkFaint} strokeWidth={2} />}
            </View>

            {/* Barra de progresso — sempre visível quando concedido */}
            {jaConcedido && (
              <PaymentProgress
                ciclo={ciclo}
                parcelasTotal={parcelasTotal}
                pctPago={percentPago}
                valorPago={valorPago}
                valorTotal={totalAPagar}
                style={s.paymentBarContainer}
              />
            )}

            {/* Hint de ciclo para captação/análise */}
            {!jaConcedido && (
              <OfferPaymentHint
                ciclo={ciclo}
                parcelasTotal={parcelasTotal}
                style={s.paymentBarContainer}
              />
            )}
          </ScalePressable>

          {/* Lista expandida */}
          {showVencimentos && (
            <View style={s.expandedContent}>
              {/* Aviso de datas estimadas */}
              {!jaConcedido && (
                <View style={s.previsaoAviso}>
                  <Info size={13} color={C.inkFaint} strokeWidth={2} style={{ marginTop: 1 }} />
                  <Text style={s.previsaoAvisoText}>
                    As datas dos vencimentos serão confirmadas após a conclusão da captação.
                  </Text>
                </View>
              )}

              {/* Parcelas reais */}
              {jaConcedido && parcelas.map((p) => {
                const isPaga     = p.status === 'paga';
                const isAtrasada = p.status === 'atrasada';
                const valorParcelaDisplay = p.amountCents ? p.amountCents / 100 : Math.round(valorParcela);
                return (
                  <View
                    key={p.numero}
                    style={[s.parcelaCard, isAtrasada && s.parcelaCardAtrasada, isPaga && s.parcelaCardRecebida]}
                  >
                    <InstallmentBadge
                      variant={isPaga ? 'paid' : isAtrasada ? 'overdue' : 'default'}
                      label={String(p.numero)}
                    />
                    <View style={s.parcelaInfo}>
                      <Text
                        style={[s.parcelaLabel, isAtrasada && s.parcelaLabelAtrasada]}
                        numberOfLines={1}
                      >
                        {isPaga
                          ? `Pago em ${formatDataShort(p.paidAt ?? p.data)}`
                          : isAtrasada
                            ? `Venceu em ${formatDataShort(p.data)}`
                            : `Vence em ${formatDataShort(p.data)}`}
                      </Text>
                      <Text style={s.parcelaValue}>R$ {formatBRL(Math.round(valorParcelaDisplay))}</Text>
                    </View>
                    {isPaga ? (
                      <View style={s.statusTag}>
                        <Check size={14} color={C.inkSoft} strokeWidth={2.2} />
                        <Text style={s.statusTagText}>Pago</Text>
                      </View>
                    ) : (
                      <ScalePressable style={[s.payBtn, isAtrasada && s.payBtnAtrasado]}>
                        <Text style={s.payBtnText}>Pagar</Text>
                      </ScalePressable>
                    )}
                  </View>
                );
              })}

              {/* Parcelas estimadas (captação/análise) */}
              {!jaConcedido && (parcelasPrevisao ?? []).map((p) => (
                <View key={p.numero} style={s.parcelaCard}>
                  <InstallmentBadge variant="default" label={String(p.numero)} />
                  <View style={s.parcelaInfo}>
                    <Text style={s.parcelaLabel}>~{p.diasAposConcessao} dias após a concessão</Text>
                    <Text style={s.parcelaValue}>R$ {formatBRL(Math.round(p.amountCents / 100))}</Text>
                  </View>
                  <View style={s.statusTag}>
                    <Text style={[s.statusTagText, s.statusTagPrevisto]}>À pagar</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <Text style={s.contratoId}>Contrato Nº {contratoId ?? `EMP-${id}`}</Text>

        <ScalePressable
          style={s.atividadesBtn}
          onPress={() => router.push({ pathname: '/emprestimo-atividades', params: { id: id ?? '' } })}
        >
          <Text style={s.atividadesBtnText}>Registro de atividades</Text>
        </ScalePressable>

        <ScalePressable
          style={s.helpBtn}
          onPress={() => router.push({
            pathname: '/emprestimo-ajuda',
            params: {
              id: id ?? '',
              status,
              contratoId: contratoId ?? '',
              valor: String(Math.round(valor)),
            },
          })}
        >
          <HelpCircle size={16} color={C.inkSoft} strokeWidth={2} />
          <Text style={s.helpText}>Precisa de ajuda com esse empréstimo?</Text>
        </ScalePressable>
      </FadeScrollView>

    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing[5], paddingBottom: spacing[3] },
  title:  { fontFamily: fonts.display, fontSize: fontSize['3xl'], color: C.ink, letterSpacing: -0.2 },
  heroCard: { borderRadius: radii.hero, marginHorizontal: spacing[4], marginTop: 18, marginBottom: 14, padding: spacing[6], backgroundColor: C.heroBg, borderWidth: C.isDark ? 1 : 0, borderColor: C.heroBorder },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 },
  heroEyebrow: { fontSize: fontSize.sm, fontFamily: fonts.semibold, letterSpacing: 0.3, color: C.onDarkSoft, marginBottom: 10 },
  heroValue: { fontFamily: fonts.display, fontSize: fontSize['7xl'], color: '#fff', letterSpacing: -1, lineHeight: 44, marginBottom: 6 },
  heroSub:      { fontSize: fontSize.base, color: C.onDarkSoft, fontFamily: fonts.regular, marginBottom: 20 },
  heroDivider:  { height: 1, backgroundColor: C.onDarkBorder, marginBottom: 20 },
  atividadesBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4, marginBottom: 4, paddingVertical: 10 },
  atividadesBtnText: { fontSize: fontSize.sm, fontFamily: fonts.semibold, color: C.inkFaint },

  vencimentosCard:      { marginHorizontal: spacing[4], marginBottom: spacing[4], borderRadius: radii.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  sectionHeaderPressable: { width: '100%' },
  sectionHeader:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[4] + 2, paddingTop: spacing[3] + 2, paddingBottom: spacing[2] },
  paymentBarContainer:  { paddingHorizontal: spacing[4] + 2, paddingBottom: spacing[4] },
  expandedContent:      {},
  parcelaCard:          { flexDirection: 'row', alignItems: 'center', gap: 14, padding: spacing[4], borderTopWidth: 1, borderTopColor: C.line },
  parcelaCardAtrasada:  { backgroundColor: C.redBg },
  parcelaCardRecebida:  { opacity: 0.55 },
  parcelaInfo:          { flex: 1, minWidth: 0 },
  parcelaLabel:         { fontSize: fontSize['sm+'], color: C.inkFaint, fontFamily: fonts.regular, marginBottom: 2, includeFontPadding: false },
  parcelaLabelAtrasada: { color: C.red, fontFamily: fonts.bold },
  parcelaValue:         { fontFamily: fonts.display, fontSize: fontSize.base, color: C.ink, includeFontPadding: false },
  payBtn:              { paddingHorizontal: 18, paddingVertical: 10, borderRadius: radii.full, backgroundColor: C.ctaBg },
  payBtnAtrasado:      { backgroundColor: C.dangerSolidBg },
  payBtnText:          { fontSize: fontSize.base, fontFamily: fonts.semibold, color: C.ctaText },
  statusTag:           { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  statusTagText:       { fontSize: fontSize['sm+'], fontFamily: fonts.bold, color: C.inkSoft },
  statusTagPrevisto:   { color: C.inkFaint },
  previsaoAviso:       { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginHorizontal: spacing[4], marginBottom: spacing[2], marginTop: -2 },
  previsaoAvisoText:   { flex: 1, fontSize: fontSize.xs, color: C.inkFaint, fontFamily: fonts.regular, lineHeight: 16 },

  contratoId: { fontSize: fontSize.sm, color: C.inkFaint, fontFamily: fonts.regular, textAlign: 'center', marginTop: 20, marginHorizontal: spacing[5] },
  helpBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: spacing[4], marginTop: 18, minHeight: 54, paddingHorizontal: 20, borderRadius: radii.full, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  helpText:   { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.ink },
});
