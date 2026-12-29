import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AjustesIcon, CheckIcon, FecharIcon } from '@/components/icons/NothaIcons';
import { router } from 'expo-router';
import { formatBRL } from '@/data/loans';
import type { Oferta } from '@/data/ofertas';
import { useInvestorOffers, useRespondToOffer } from '@/hooks/useInvestorOffers';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { PoolBar, PoolLegend, Chip, ModalSheet, DarkButton, GhostButton, Eyebrow, DetailLabel, StatusBadge, ScalePressable, OfferCardSkeleton } from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchBar } from '@/components/SearchBar';
import { useToast } from '@/contexts/ToastContext';
import { useArea, useTabContentInsets } from '@/contexts/AreaContext';
import { useAdjustedAmounts } from '@/contexts/AdjustedAmountsContext';
import { OfferMetricsBlock } from '@/components/OfferMetricsBlock';
import { OfferPaymentHint } from '@/components/OfferPaymentHint';

const CLASSIFICACOES = [
  { key: 'todos', label: 'Todas' },
  { key: 'A', label: 'A' }, { key: 'B', label: 'B' }, { key: 'C', label: 'C' },
  { key: 'D', label: 'D' }, { key: 'E', label: 'E' }, { key: 'F', label: 'F' },
];

const CICLOS_FILTRO = [
  { key: 'todos', label: 'Todos' },
  { key: 'Diário',  label: 'Diário'  },
  { key: 'Semanal', label: 'Semanal' },
  { key: 'Mensal',  label: 'Mensal'  },
];

const CICLO_KEY: Record<string, string> = {
  Diário: 'diario', Semanal: 'semanal', Mensal: 'mensal',
};

export default function OfertasView() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { showToast } = useToast();
  const { setInvestirTab } = useArea();
  const { contentTopInset, contentBottomInset } = useTabContentInsets();

  const [classificacaoFilter, setClassificacaoFilter] = useState('todos');
  const [cicloFilter,         setCicloFilter]         = useState('todos');
  const [busca,               setBusca]               = useState('');
  const [modalOpen,           setModalOpen]           = useState(false);
  const [aceitas,             setAceitas]             = useState<string[]>([]);
  const { getAmount } = useAdjustedAmounts();

  const { mutateAsync: respond, isPending: isResponding } = useRespondToOffer();

  const [draftClassificacao, setDraftClassificacao] = useState(classificacaoFilter);
  const [draftCiclo,         setDraftCiclo]         = useState(cicloFilter);

  const { data: offersData, isLoading: offersLoading, isError: offersError, refetch: refetchOffers } = useInvestorOffers();

  const CICLO_API: Record<string, Oferta['ciclo']> = {
    diario: 'Diário', semanal: 'Semanal', mensal: 'Mensal',
  };

  const apiOfertas: Oferta[] = (offersData?.offers ?? []).map((o) => ({
    id:                    o.id,
    ofertaId:              o.loan.contractId,
    valor:                 o.maxAmountCents / 100,
    taxaRetorno:           o.ratePct / 100,
    prazoDias:             o.loan.termDays,
    parcelasTotal:         o.loan.installmentsTotal,
    ciclo:                 CICLO_API[o.loan.cycle] ?? 'Mensal',
    risco:                 'N/D',
    tomadorScore:          'N/D',
    valorTotalPedido:      o.loan.amountCents / 100,
    jaCaptado:             o.loan.fundedAmountCents / 100,
    emprestimosAnteriores: 0,
    valorTotalTomado:      0,
    cidade:                '—',
    proposito:             '—',
    fundingStartedAt:      o.loan.fundingStartedAt ?? undefined,
  }));

  const filtersActive = classificacaoFilter !== 'todos' || cicloFilter !== 'todos';

  const filtered = apiOfertas.filter((o) => {
    if (aceitas.includes(o.ofertaId)) return false;
    const classificacaoOk = classificacaoFilter === 'todos' || o.tomadorScore === classificacaoFilter;
    const cicloOk         = cicloFilter === 'todos'         || o.ciclo === cicloFilter;
    const buscaOk         = busca.trim() === ''             || o.ofertaId.toLowerCase().includes(busca.trim().toLowerCase());
    return classificacaoOk && cicloOk && buscaOk;
  });

  const handleAceitar = async (oferta: Oferta) => {
    const safeCents = getAmount(String(oferta.id)) || Math.round(oferta.valor * 100);
    try {
      await respond({ offerId: String(oferta.id), action: 'accepted', amountCents: safeCents });
    } catch (_) { /* continua mesmo com erro de rede */ }
    setAceitas((prev) => prev.includes(oferta.ofertaId) ? prev : [...prev, oferta.ofertaId]);
    showToast({
      title: 'Oferta aceita!',
      subtitle: `R$ ${formatBRL(safeCents / 100)} reservados em ${oferta.ofertaId}`,
      actionLabel: 'Ver posições',
      onAction: () => setInvestirTab('ativos'),
      duration: 6000,
    });
  };

  const openModal = () => {
    setDraftClassificacao(classificacaoFilter);
    setDraftCiclo(cicloFilter);
    setModalOpen(true);
  };

  const applyFilters = () => {
    setClassificacaoFilter(draftClassificacao);
    setCicloFilter(draftCiclo);
    setModalOpen(false);
  };

  const clearFilters = () => {
    setDraftClassificacao('todos');
    setDraftCiclo('todos');
  };

  return (
    <View style={s.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.list,
          { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
        ]}
        nestedScrollEnabled
      >
        <View style={s.innerContainer}>
          <ScreenHeader
            title="Ofertas"
            subtitle={
              offersLoading
                ? '…'
                : offersError
                  ? undefined
                  : `${apiOfertas.length} ${apiOfertas.length === 1 ? 'oferta disponível' : 'ofertas disponíveis'}`
            }
          />

          <View style={s.searchRow}>
            <SearchBar
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar por número da oferta"
              style={s.searchField}
            />
            <ScalePressable
              variant="small"
              style={[s.filterBtn, filtersActive && s.filterBtnActive]}
              onPress={openModal}
              accessibilityLabel="Filtrar ofertas"
            >
              <AjustesIcon size={18} color={filtersActive ? C.ctaText : C.ink} strokeWidth={2} />
              {filtersActive && <View style={s.filterBadge} />}
            </ScalePressable>
          </View>

          <View style={s.cardsList}>
            {offersLoading && (
              <>
                <OfferCardSkeleton />
                <OfferCardSkeleton />
              </>
            )}

            {!offersLoading && offersError && (
              <View style={s.errorWrap}>
                <Text style={s.errorText}>Não foi possível carregar as ofertas.</Text>
                <ScalePressable style={s.retryBtn} onPress={() => refetchOffers()} accessibilityRole="button">
                  <Text style={s.retryBtnText}>Tentar novamente</Text>
                </ScalePressable>
              </View>
            )}

            {!offersLoading && !offersError && filtered.length === 0 && (
              <Text style={s.emptyState}>Nenhuma oferta encontrada.</Text>
            )}

            {!offersLoading && !offersError && filtered.map((o) => {
              const maxCents         = Math.round(o.valor * 100);
              const safeCents        = getAmount(String(o.id)) || maxCents;
              const valorR$          = safeCents / 100;
              const retornoValor     = Math.round(valorR$ * (o.taxaRetorno / 100));
              const jaCaptadoR$      = Math.max(0, o.jaCaptado - o.valor);
              const pctCaptado       = Math.round((jaCaptadoR$ / o.valorTotalPedido) * 100);
              const pctTotal         = Math.round(((jaCaptadoR$ + valorR$) / o.valorTotalPedido) * 100);
              const pctOfertaClamped = Math.max(0, pctTotal - pctCaptado);

              return (
                <ScalePressable key={o.id} style={s.card} onPress={() => router.push(`/oferta-detalhe?id=${o.id}` as any)}>
                  <View style={s.cardTopRow}>
                    <Eyebrow style={{ marginBottom: 0 }}>Rendimento</Eyebrow>
                    <StatusBadge status="captacao" createdAt={o.fundingStartedAt} />
                  </View>

                  <Text style={s.heroValue}><Text style={s.heroSign}>+</Text>{o.taxaRetorno}%</Text>
                  <Text style={s.heroCaption}>R$ {formatBRL(retornoValor)} em {o.prazoDias} dias</Text>

                  <View style={s.metricDivider} />

                  <OfferMetricsBlock
                    investimento={`R$ ${formatBRL(valorR$)}`}
                    retorno={`R$ ${formatBRL(valorR$ + retornoValor)}`}
                    prazo={`${o.prazoDias} dias`}
                    offerId={String(o.id)}
                    maxAmountCents={maxCents}
                  />

                  <View style={s.metricDivider} />

                  <PoolBar
                    label="Captação"
                    headLeft={`${pctCaptado}% captado`}
                    headRight={`R$ ${formatBRL(jaCaptadoR$)} de R$ ${formatBRL(o.valorTotalPedido)}`}
                    segments={[
                      { pct: pctCaptado,       variant: 'primary'   },
                      { pct: pctOfertaClamped, variant: 'secondary' },
                    ]}
                    style={{ marginBottom: 18 }}
                    footer={
                      <PoolLegend items={[
                        { color: C.ink,      label: 'captado'     },
                        { color: C.inkFaint, label: 'esta oferta' },
                        { color: C.line,     label: 'captando'    },
                      ]} />
                    }
                  />

                  <View style={s.metricDivider} />

                  <DetailLabel>Pagamento</DetailLabel>
                  <OfferPaymentHint
                    ciclo={CICLO_KEY[o.ciclo] ?? 'mensal'}
                    parcelasTotal={o.parcelasTotal}
                  />

                  <ScalePressable
                    style={[s.aceitarBtn, isResponding && { opacity: 0.6 }]}
                    onPressIn={(e) => e.stopPropagation?.()}
                    onPress={(e) => { e.stopPropagation?.(); handleAceitar(o); }}
                    disabled={isResponding}
                  >
                    <CheckIcon size={18} color={C.ctaText} strokeWidth={2.5} />
                    <Text style={s.aceitarBtnText}>Aceitar oferta</Text>
                  </ScalePressable>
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
        style={{ padding: spacing[5], paddingTop: spacing[3] }}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Filtrar ofertas</Text>
          <ScalePressable variant="small" style={s.modalClose} onPress={() => setModalOpen(false)}>
            <FecharIcon size={16} color={C.ink} strokeWidth={2.2} />
          </ScalePressable>
        </View>

        <DetailLabel>Classificação</DetailLabel>
        <View style={s.pillsWrap}>
          {CLASSIFICACOES.map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              variant="outlined"
              active={draftClassificacao === c.key}
              onPress={() => setDraftClassificacao(c.key)}
            />
          ))}
        </View>

        <DetailLabel>Ciclo</DetailLabel>
        <View style={s.pillsWrap}>
          {CICLOS_FILTRO.map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              variant="outlined"
              active={draftCiclo === c.key}
              onPress={() => setDraftCiclo(c.key)}
            />
          ))}
        </View>

        <View style={s.modalFooter}>
          <GhostButton label="Limpar" onPress={clearFilters} style={{ flex: 1 }} />
          <DarkButton label="Aplicar filtros" onPress={applyFilters} style={{ flex: 2 }} />
        </View>
      </ModalSheet>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen:    { flex: 1, width: '100%', backgroundColor: C.bg, overflow: 'hidden' },
  innerContainer: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },

  searchRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: spacing[4], marginBottom: spacing[4] },
  searchField:    { flex: 1, minWidth: 0 },
  filterBtn:      { width: 46, height: 46, borderRadius: radii.full, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  filterBtnActive:{ backgroundColor: C.ctaBg, borderColor: C.ctaBg },
  filterBadge:    { position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: C.ctaText, borderWidth: 1.5, borderColor: C.ctaBg },

  list:      { flexGrow: 1 },
  cardsList: { gap: 12, paddingHorizontal: spacing[4] },
  emptyState:{ textAlign: 'center', paddingVertical: 60, color: C.inkFaint, fontFamily: fonts.regular, fontSize: fontSize.base },
  errorWrap: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  errorText: { textAlign: 'center', color: C.inkSoft, fontFamily: fonts.regular, fontSize: fontSize.md },
  retryBtn:  { minHeight: layout.minTouchTarget, paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg, alignItems: 'center', justifyContent: 'center' },
  retryBtnText: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ctaText },

  card:        { borderRadius: radii.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: spacing[6], paddingBottom: spacing[5] },
  cardTopRow:  { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 },
  heroValue:   { fontFamily: fonts.display, fontSize: fontSize.mega, color: C.ink, letterSpacing: -1.1, lineHeight: 50, marginBottom: 8 },
  heroSign:    { fontSize: 24, fontFamily: fonts.display },
  heroCaption:  { fontSize: fontSize['sm+'], color: C.inkSoft, fontFamily: fonts.regular, marginBottom: 14 },
  metricDivider:{ height: 1, backgroundColor: C.line, marginBottom: 20 },

  aceitarBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: layout.buttonHeight, paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg },
  aceitarBtnText: { fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ctaText },

  modalHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing[5] },
  modalTitle:        { fontFamily: fonts.display, fontSize: fontSize.xl, color: C.ink },
  modalClose:        { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  pillsWrap:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing[5] },
  modalFooter:       { flexDirection: 'row', gap: 10, marginTop: spacing[1] },
});
