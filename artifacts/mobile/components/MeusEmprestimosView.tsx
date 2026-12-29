import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { AjustesIcon, FecharIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { Chip, ModalSheet, ScalePressable, LoanCardSkeleton } from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { LoanCard } from '@/components/LoanCard';
import { SearchBar } from '@/components/SearchBar';
import { useLoans } from '@/hooks/useLoans';
import { useArea, useTabContentInsets } from '@/contexts/AreaContext';
import type { Emprestimo } from '@/data/loans';

const FILTERS = [
  { key: 'todos',    label: 'Todos' },
  { key: 'ativo',    label: 'Ativos' },
  { key: 'atrasado', label: 'Atrasados' },
  { key: 'captacao', label: 'Em captação' },
  { key: 'analise',  label: 'Em análise' },
  { key: 'quitado',  label: 'Quitados' },
];

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

function dayKey(isoDate: string) {
  return isoDate.slice(0, 10);
}

function dayLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}

type Group = { key: string; label: string; loans: Emprestimo[] };

function groupByDay(loans: Emprestimo[]): Group[] {
  const sorted = [...loans].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const map = new Map<string, Emprestimo[]>();
  for (const loan of sorted) {
    const k = dayKey(loan.createdAt);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(loan);
  }
  return Array.from(map.entries()).map(([key, items]) => ({
    key,
    label: dayLabel(key),
    loans: items,
  }));
}

export default function MeusEmprestimosView() {
  const { colors: C } = useTheme();
  const st = useThemedStyles(makeStyles);
  const { contentTopInset, contentBottomInset } = useTabContentInsets();
  const { emprestimosFilter, setEmprestimosFilter } = useArea();
  const [busca, setBusca]               = useState('');
  const [activeFilter, setActiveFilter] = useState('todos');
  const [draftFilter, setDraftFilter]   = useState('todos');
  const [modalOpen, setModalOpen]       = useState(false);

  useEffect(() => {
    if (!emprestimosFilter) return;
    const valid = FILTERS.some((f) => f.key === emprestimosFilter) ? emprestimosFilter : 'todos';
    setActiveFilter(valid);
    setDraftFilter(valid);
    setEmprestimosFilter(null);
  }, [emprestimosFilter, setEmprestimosFilter]);

  const { data: rawLoans, isLoading, isError, refetch } = useLoans();
  const total = rawLoans?.length ?? 0;

  const filtered = useMemo(() => {
    const term = busca.trim().toLowerCase();
    return (rawLoans ?? []).filter((l) => {
      const statusOk = activeFilter === 'todos' || l.status === activeFilter;
      const buscaOk  = term === '' || (l.contratoId ?? '').toLowerCase().includes(term);
      return statusOk && buscaOk;
    });
  }, [rawLoans, busca, activeFilter]);

  const groups        = useMemo(() => groupByDay(filtered), [filtered]);
  const filtersActive = activeFilter !== 'todos';
  const openModal     = () => { setDraftFilter(activeFilter); setModalOpen(true); };

  return (
    <View style={st.container}>
      <ScrollView
        style={st.scroll}
        contentContainerStyle={[
          st.scrollContent,
          { paddingTop: contentTopInset, paddingBottom: contentBottomInset },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <View style={st.inner}>
          <ScreenHeader title="Meus empréstimos" />

          <View style={st.searchRow}>
            <SearchBar
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar por número do contrato"
              style={st.searchField}
            />
            <ScalePressable
              variant="small"
              style={[st.filterBtn, filtersActive && st.filterBtnActive]}
              onPress={openModal}
              accessibilityRole="button"
              accessibilityLabel="Filtrar empréstimos"
            >
              <AjustesIcon size={18} color={filtersActive ? C.ctaText : C.ink} strokeWidth={2} />
              {filtersActive && <View style={st.filterBadge} />}
            </ScalePressable>
          </View>

          <View style={st.cardsList}>
            {isLoading && (
              <View style={st.groupCards}>
                <LoanCardSkeleton />
                <LoanCardSkeleton />
              </View>
            )}

            {!isLoading && isError && (
              <View style={st.errorWrap}>
                <Text style={st.errorText}>Não foi possível carregar seus empréstimos.</Text>
                <ScalePressable style={st.retryBtn} onPress={() => refetch()} accessibilityRole="button">
                  <Text style={st.retryBtnText}>Tentar novamente</Text>
                </ScalePressable>
              </View>
            )}

            {!isLoading && !isError && filtered.length === 0 && (
              <Text style={st.emptyState}>
                {total === 0
                  ? 'Você ainda não tem empréstimos.'
                  : 'Nenhum empréstimo encontrado.'}
              </Text>
            )}

            {!isLoading && !isError && groups.map((group) => (
              <View key={group.key} style={st.group}>
                <View style={st.sectionRow}>
                  <Text style={st.sectionLabel}>{group.label}</Text>
                  <View style={st.sectionLine} />
                </View>
                <View style={st.groupCards}>
                  {group.loans.map((loan) => (
                    <LoanCard key={String(loan.id)} loan={loan} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        bgColor={C.bg}
        style={{ padding: 20, paddingTop: 14 }}
      >
        <View style={st.modalHeader}>
          <Text style={st.modalTitle}>Filtrar empréstimos</Text>
          <ScalePressable variant="small" style={st.modalClose} onPress={() => setModalOpen(false)}>
            <FecharIcon size={16} color={C.ink} strokeWidth={2} />
          </ScalePressable>
        </View>

        <Text style={st.modalSectionLabel}>Status</Text>
        <View style={st.pillsWrap}>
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

        <View style={st.modalFooter}>
          <ScalePressable
            style={st.footerBtnGhost}
            onPress={() => setDraftFilter('todos')}
          >
            <Text style={st.footerBtnGhostText}>Limpar</Text>
          </ScalePressable>
          <ScalePressable
            style={st.footerBtnSolid}
            onPress={() => { setActiveFilter(draftFilter); setModalOpen(false); }}
          >
            <Text style={st.footerBtnSolidText}>Aplicar filtros</Text>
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

  cardsList:  { paddingHorizontal: spacing[4], gap: 12 },
  emptyState: { textAlign: 'center', paddingVertical: 60, color: C.inkFaint, fontSize: fontSize.md, fontFamily: fonts.regular },
  errorWrap:  { alignItems: 'center', paddingVertical: 48, gap: 12 },
  errorText:  { textAlign: 'center', color: C.inkSoft, fontSize: fontSize.md, fontFamily: fonts.regular },
  retryBtn:   { minHeight: layout.minTouchTarget, paddingHorizontal: 20, borderRadius: radii.full, backgroundColor: C.ctaBg, alignItems: 'center', justifyContent: 'center' },
  retryBtnText: { fontFamily: fonts.semibold, fontSize: fontSize.base, color: C.ctaText },

  group:        { gap: spacing[3] },
  sectionRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  sectionLabel: { fontFamily: fonts.bold, fontSize: fontSize.sm, color: C.inkSoft, textTransform: 'uppercase', letterSpacing: 0.8, flexShrink: 0 },
  sectionLine:  { flex: 1, height: 1, backgroundColor: C.line },
  groupCards:   { gap: spacing[4] },

  modalHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle:        { fontFamily: fonts.display, fontSize: fontSize['3xl'], color: C.ink, letterSpacing: -0.3 },
  modalClose:        { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  modalSectionLabel: { fontSize: fontSize.sm, fontFamily: fonts.bold, letterSpacing: 0.3, textTransform: 'uppercase', color: C.inkFaint, marginBottom: 10 },
  pillsWrap:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 26 },
  modalFooter:       { flexDirection: 'row', gap: 10, marginTop: 6 },
  footerBtnGhost:    { flex: 1, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  footerBtnGhostText:{ fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ink },
  footerBtnSolid:    { flex: 2, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ctaBg },
  footerBtnSolidText:{ fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ctaText },
});
