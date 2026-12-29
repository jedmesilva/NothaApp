import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { router } from 'expo-router';
import { AjustesIcon, FecharIcon } from '@/components/icons/NothaIcons';
import { formatBRL } from '@/data/loans';
import { useInvestorPositions, getPosStatus } from '@/hooks/useInvestorPositions';
import type { InvestorPosition } from '@/hooks/useInvestorPositions';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  StatusBadge,
  PoolBar,
  Chip,
  ModalSheet,
  Eyebrow,
  DetailLabel,
  ScreenTitle,
  ScalePressable,
  PositionCardSkeleton,
  type LoanStatus,
} from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchBar } from '@/components/SearchBar';
import { PaymentProgress } from '@/components/PaymentProgress';
import { OfferPaymentHint } from '@/components/OfferPaymentHint';
import { OfferMetricsRow } from '@/components/OfferMetricsRow';
import { useTabContentInsets } from '@/contexts/AreaContext';

const FILTERS = [
  { key: 'todas',    label: 'Todos' },
  { key: 'ativo',    label: 'Ativos' },
  { key: 'atrasado', label: 'Atrasados' },
  { key: 'captacao', label: 'Em captação' },
  { key: 'quitado',  label: 'Quitados' },
];

function buildCardData(pos: InvestorPosition) {
  const posStatus  = getPosStatus(pos);
  const original   = pos.originalPrincipalCents / 100;
  const investido  = pos.principalBalanceCents / 100;
  const taxa       = pos.ratePct / 100;
  const totalComRetorno = original * (1 + taxa / 100);
  const retornoTotal    = totalComRetorno - original;
  const prazoDias  = pos.loan.termDays;
  const ciclo      = pos.loan.cycle;
  const isCaptacao = posStatus === 'captacao';

  const parcelasTotal  = pos.loan.installmentsTotal;
  const parcelasPagas  = pos.installments.filter((i) => i.status === 'paid').length;
  const recebido       = pos.totalReturnedCents / 100;
  const pctRecebido    = parcelasTotal > 0
    ? Math.round((parcelasPagas / parcelasTotal) * 100)
    : 0;

  const valorTotalPedido = pos.loan.amountCents / 100;
  const fundedOutros     = Math.max(0, pos.loan.fundedAmountCents - pos.principalBalanceCents) / 100;
  const pctCaptado       = valorTotalPedido > 0
    ? Math.round((fundedOutros / valorTotalPedido) * 100)
    : 0;
  const pctPos           = valorTotalPedido > 0
    ? Math.round((investido / valorTotalPedido) * 100)
    : 0;
  const pctPosClamped    = Math.min(pctPos, Math.max(0, 100 - pctCaptado));

  return {
    posStatus, taxa, original, investido, totalComRetorno, retornoTotal,
    prazoDias, ciclo, isCaptacao,
    parcelasTotal, parcelasPagas, recebido, pctRecebido,
    valorTotalPedido, fundedOutros, pctCaptado, pctPosClamped,
  };
}

export default function MeusAtivosView() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { contentTopInset, contentBottomInset } = useTabContentInsets();

  const [activeFilter, setActiveFilter] = useState('todas');
  const [busca, setBusca]               = useState('');
  const [modalOpen, setModalOpen]       = useState(false);
  const [draftFilter, setDraftFilter]   = useState('todas');

  const { data: posData, isLoading, isError, refetch } = useInvestorPositions();
  const positions = posData?.positions ?? [];

  const filtered = positions.filter((p) => {
    const statusOk = activeFilter === 'todas' || getPosStatus(p) === activeFilter;
    const buscaOk  = busca.trim() === ''
      || p.loan.contractId.toLowerCase().includes(busca.trim().toLowerCase());
    return statusOk && buscaOk;
  });

  const filtersActive = activeFilter !== 'todas';
  const openModal = () => { setDraftFilter(activeFilter); setModalOpen(true); };

  return (
    <View style={s.container}>
      <ScrollView
        style={s.scroll}
        contentContainerStyle={[
          s.scrollContent,
          { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <View style={s.inner}>
          <ScreenHeader title="Posições" />

          <View style={s.searchRow}>
            <SearchBar
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar por número do contrato"
              style={s.searchField}
            />
            <ScalePressable
              variant="small"
              style={[s.filterBtn, filtersActive && s.filterBtnActive]}
              onPress={openModal}
              accessibilityRole="button"
              accessibilityLabel="Filtrar posições"
            >
              <AjustesIcon size={18} color={filtersActive ? C.ctaText : C.ink} strokeWidth={2} />
              {filtersActive && <View style={s.filterBadge} />}
            </ScalePressable>
          </View>

          <View style={s.cardsList}>
            {isLoading && (
              <>
                <PositionCardSkeleton />
                <PositionCardSkeleton />
              </>
            )}

            {!isLoading && isError && (
              <View style={s.errorWrap}>
                <Text style={s.errorText}>Não foi possível carregar suas posições.</Text>
                <ScalePressable style={s.retryBtn} onPress={() => refetch()} accessibilityRole="button">
                  <Text style={s.retryBtnText}>Tentar novamente</Text>
                </ScalePressable>
              </View>
            )}

            {!isLoading && !isError && filtered.length === 0 && (
              <Text style={s.emptyState}>
                {positions.length === 0
                  ? 'Você ainda não tem posições.'
                  : 'Nenhuma posição nessa categoria.'}
              </Text>
            )}

            {!isLoading && !isError && filtered.map((pos) => {
              const {
                posStatus, taxa, investido, totalComRetorno, retornoTotal,
                prazoDias, ciclo, isCaptacao,
                parcelasTotal, pctRecebido, recebido,
                valorTotalPedido, fundedOutros, pctCaptado, pctPosClamped,
              } = buildCardData(pos);

              const isAtrasado = posStatus === 'atrasado';

              return (
                <ScalePressable
                  key={pos.id}
                  style={[
                    s.posCard,
                    isAtrasado && s.posCardAtrasado,
                    isCaptacao && s.posCardCaptacao,
                  ]}
                  onPress={() => router.push(`/ativo-detalhe?id=${pos.id}` as any)}
                >
                  <View style={s.posTopRow}>
                    <Eyebrow style={{ marginBottom: 0 }}>Rendimento</Eyebrow>
                    <StatusBadge
                      status={posStatus as LoanStatus}
                      createdAt={isCaptacao ? pos.loan.fundingStartedAt : undefined}
                    />
                  </View>

                  <Text style={s.heroValue}>
                    <Text style={s.heroSign}>+</Text>{taxa}%
                  </Text>
                  <Text style={s.heroCaption}>
                    R$ {formatBRL(Math.round(retornoTotal))} em {prazoDias} dias
                  </Text>

                  <View style={s.divider} />

                  <OfferMetricsRow
                    investimento={`R$ ${formatBRL(investido)}`}
                    retorno={`R$ ${formatBRL(Math.round(totalComRetorno))}`}
                    prazo={`${prazoDias} dias`}
                  />

                  {isCaptacao && <View style={s.divider} />}

                  {isCaptacao && (
                    <PoolBar
                      label="Captação"
                      headLeft={`${pctCaptado + (valorTotalPedido > 0 ? Math.round((investido / valorTotalPedido) * 100) : 0)}% captado`}
                      headRight={`R$ ${formatBRL(Math.round(fundedOutros + investido))} de R$ ${formatBRL(valorTotalPedido)}`}
                      segments={[
                        { pct: pctCaptado,    variant: 'primary' },
                        { pct: pctPosClamped, variant: 'secondary' },
                      ]}
                      style={{ marginBottom: 18 }}
                      footer={
                        <View style={s.legend}>
                          <View style={s.legendItem}><View style={[s.legendDot, { backgroundColor: C.ink }]}     /><Text style={s.legendText}>outros credores</Text></View>
                          <View style={s.legendItem}><View style={[s.legendDot, { backgroundColor: C.inkFaint }]} /><Text style={s.legendText}>Minha participação</Text></View>
                        </View>
                      }
                    />
                  )}

                  <View style={s.divider} />

                  <DetailLabel>Pagamento</DetailLabel>

                  {isCaptacao ? (
                    <OfferPaymentHint
                      ciclo={ciclo}
                      parcelasTotal={parcelasTotal}
                    />
                  ) : (
                    <PaymentProgress
                      ciclo={ciclo}
                      parcelasTotal={parcelasTotal}
                      pctPago={pctRecebido}
                      valorPago={recebido}
                      valorTotal={totalComRetorno}
                    />
                  )}
                </ScalePressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        bgColor={C.bg}
        style={{ padding: 20, paddingTop: 14 }}
      >
        <View style={s.modalHeader}>
          <ScreenTitle style={{ letterSpacing: -0.3 }}>Filtrar posições</ScreenTitle>
          <ScalePressable variant="small" style={s.modalClose} onPress={() => setModalOpen(false)}>
            <FecharIcon size={16} color={C.ink} strokeWidth={2} />
          </ScalePressable>
        </View>

        <DetailLabel>Status</DetailLabel>
        <View style={s.pillsWrap}>
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              variant="outlined"
              active={draftFilter === f.key}
              onPress={() => setDraftFilter(f.key)}
            />
          ))}
        </View>

        <View style={s.modalFooter}>
          <ScalePressable
            style={s.footerBtnGhost}
            onPress={() => setDraftFilter('todas')}
          >
            <Text style={s.footerBtnGhostText}>Limpar</Text>
          </ScalePressable>
          <ScalePressable
            style={s.footerBtnSolid}
            onPress={() => { setActiveFilter(draftFilter); setModalOpen(false); }}
          >
            <Text style={s.footerBtnSolidText}>Aplicar filtros</Text>
          </ScalePressable>
        </View>
      </ModalSheet>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  container:     { flex: 1, backgroundColor: C.bg },
  scroll:        { flex: 1, width: '100%' },
  scrollContent: { flexGrow: 1, paddingBottom: spacing[6] },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  searchRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: spacing[4], marginBottom: spacing[4] },
  searchField:     { flex: 1, minWidth: 0 },
  filterBtn:       { width: 46, height: 46, borderRadius: radii.full, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  filterBtnActive: { backgroundColor: C.ctaBg, borderColor: C.ctaBg },
  filterBadge:     { position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: C.ctaText, borderWidth: 1.5, borderColor: C.ctaBg },

  cardsList:       { paddingHorizontal: spacing[4], gap: 12 },
  emptyState:      { textAlign: 'center', paddingVertical: 60, color: C.inkFaint, fontSize: fontSize.md, fontFamily: fonts.regular },
  errorWrap:       { alignItems: 'center', paddingVertical: 48, gap: 12 },
  errorText:       { textAlign: 'center', color: C.inkSoft, fontSize: fontSize.md, fontFamily: fonts.regular },
  retryBtn:        { minHeight: layout.minTouchTarget, paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg, alignItems: 'center', justifyContent: 'center' },
  retryBtnText:    { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ctaText },
  posCard:         { borderRadius: radii.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 22 },
  posCardAtrasado: { borderWidth: 1.5, borderColor: C.red },
  posCardCaptacao: { borderWidth: 1.5, borderColor: C.inkFaint, borderStyle: 'dashed' },
  posTopRow:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 },
  heroValue:       { fontFamily: fonts.display, fontSize: fontSize.mega, color: C.ink, letterSpacing: -1.1, lineHeight: 50, marginBottom: 8 },
  heroSign:        { fontSize: 24, fontFamily: fonts.display },
  heroCaption:     { fontSize: fontSize['base+'], color: C.inkSoft, fontFamily: fonts.regular, marginBottom: 14 },
  divider:         { height: 1, backgroundColor: C.line, marginBottom: 18 },
  legend:          { flexDirection: 'row', gap: 16, marginTop: 4 },
  legendItem:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot:       { width: 8, height: 8, borderRadius: 2 },
  legendText:      { fontSize: fontSize.xs, color: C.inkSoft, fontFamily: fonts.medium },

  modalHeader:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  modalClose:         { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  pillsWrap:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 26 },
  modalFooter:        { flexDirection: 'row', gap: 10, marginTop: 6 },
  footerBtnGhost:     { flex: 1, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  footerBtnGhostText: { fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ink },
  footerBtnSolid:     { flex: 2, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ctaBg },
  footerBtnSolidText: { fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ctaText },
});
