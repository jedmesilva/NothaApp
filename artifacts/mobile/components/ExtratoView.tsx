import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { AjustesIcon, FecharIcon, SetaBaixoIcon, SetaCimaIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { Chip, ModalSheet, ScalePressable, ExtratoSkeleton } from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchBar } from '@/components/SearchBar';
import {
  useWallet,
  TRANSACTION_LABELS,
  TRANSACTION_STATUS_LABELS,
  type WalletTransaction,
} from '@/hooks/useWallet';
import { useTabContentInsets } from '@/contexts/AreaContext';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';

type DirectionFilter = 'todas' | 'credit' | 'debit';
type CategoryFilter = 'todas' | 'pix' | 'emprestimos' | 'investimentos';

const DIRECTION_FILTERS: { key: DirectionFilter; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'credit', label: 'Entradas' },
  { key: 'debit', label: 'Saídas' },
];

const CATEGORY_FILTERS: { key: CategoryFilter; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'pix', label: 'Pix e transferências' },
  { key: 'emprestimos', label: 'Empréstimos' },
  { key: 'investimentos', label: 'Investimentos' },
];

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function txLabel(tx: WalletTransaction): string {
  return tx.description ?? TRANSACTION_LABELS[tx.type] ?? tx.type;
}

function txCategory(type: WalletTransaction['type']): CategoryFilter {
  if (type === 'deposit' || type === 'withdrawal') return 'pix';
  if (type === 'loan_disbursement' || type === 'loan_payment') return 'emprestimos';
  return 'investimentos';
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayLabel(key: string): string {
  const now = new Date();
  const todayKey = dayKey(now.toISOString());
  if (key === todayKey) return 'Hoje';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key === dayKey(yesterday.toISOString())) return 'Ontem';
  const [y, m, d] = key.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
}

type Group = { key: string; label: string; items: WalletTransaction[] };

function groupByDay(transactions: WalletTransaction[]): Group[] {
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const map = new Map<string, WalletTransaction[]>();
  for (const tx of sorted) {
    const k = dayKey(tx.createdAt);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(tx);
  }
  return Array.from(map.entries()).map(([key, items]) => ({
    key,
    label: dayLabel(key),
    items,
  }));
}

export default function ExtratoView() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { contentTopInset, contentBottomInset } = useTabContentInsets();
  const { data, isLoading, isError } = useWallet();
  const { isInvestorActive } = useIsInvestorActive();

  const [busca, setBusca] = useState('');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('todas');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('todas');
  const [draftDirection, setDraftDirection] = useState<DirectionFilter>('todas');
  const [draftCategory, setDraftCategory] = useState<CategoryFilter>('todas');
  const [modalOpen, setModalOpen] = useState(false);

  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const hasInvestmentTx = useMemo(
    () => transactions.some((tx) => txCategory(tx.type) === 'investimentos'),
    [transactions],
  );
  const availableCategories = useMemo(
    () =>
      isInvestorActive || hasInvestmentTx
        ? CATEGORY_FILTERS
        : CATEGORY_FILTERS.filter((f) => f.key !== 'investimentos'),
    [isInvestorActive, hasInvestmentTx],
  );

  const filtered = useMemo(() => {
    const term = busca.trim().toLowerCase();
    return transactions.filter((tx) => {
      const dirOk = directionFilter === 'todas' || tx.direction === directionFilter;
      const catOk = categoryFilter === 'todas' || txCategory(tx.type) === categoryFilter;
      const label = txLabel(tx).toLowerCase();
      const typeLabel = (TRANSACTION_LABELS[tx.type] ?? '').toLowerCase();
      const searchOk = term === '' || label.includes(term) || typeLabel.includes(term);
      return dirOk && catOk && searchOk;
    });
  }, [transactions, busca, directionFilter, categoryFilter]);

  const groups = useMemo(() => groupByDay(filtered), [filtered]);
  const filtersActive = directionFilter !== 'todas' || categoryFilter !== 'todas';

  const openModal = () => {
    setDraftDirection(directionFilter);
    setDraftCategory(categoryFilter);
    setModalOpen(true);
  };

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
          <ScreenHeader title="Extrato" />

          <View style={s.searchRow}>
            <SearchBar
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar movimentação"
              style={s.searchField}
            />
            <ScalePressable
              variant="small"
              style={[s.filterBtn, filtersActive && s.filterBtnActive]}
              onPress={openModal}
              accessibilityRole="button"
              accessibilityLabel="Filtrar extrato"
            >
              <AjustesIcon size={18} color={filtersActive ? C.ctaText : C.ink} strokeWidth={2} />
              {filtersActive && <View style={s.filterBadge} />}
            </ScalePressable>
          </View>

          <View style={s.contentWrap}>
            {isLoading && (
              <View style={s.groupCard}>
                <ExtratoSkeleton rows={6} />
              </View>
            )}

            {isError && !isLoading && (
              <Text style={s.emptyState}>Não foi possível carregar o extrato.</Text>
            )}

            {!isLoading && !isError && filtered.length === 0 && (
              <Text style={s.emptyState}>
                {transactions.length === 0
                  ? 'Nenhuma movimentação registrada ainda.'
                  : 'Nenhuma movimentação encontrada para esse filtro.'}
              </Text>
            )}

            {!isLoading && !isError && groups.map((group) => (
              <View key={group.key} style={s.group}>
                <View style={s.sectionRow}>
                  <Text style={s.sectionLabel}>{group.label}</Text>
                  <View style={s.sectionLine} />
                </View>

                <View style={s.groupCard}>
                  {group.items.map((tx, idx) => {
                    const isCredit = tx.direction === 'credit';
                    const showStatus = tx.status !== 'completed';
                    const statusColor =
                      tx.status === 'failed'
                        ? C.red
                        : tx.status === 'reserved'
                          ? C.amber
                          : C.inkFaint;
                    return (
                      <View
                        key={tx.id}
                        style={[
                          s.txRow,
                          idx === group.items.length - 1 && s.txRowLast,
                        ]}
                      >
                        <View style={s.txIcon}>
                          {isCredit ? (
                            <SetaBaixoIcon size={15} color={C.ink} strokeWidth={2} />
                          ) : (
                            <SetaCimaIcon size={15} color={C.ink} strokeWidth={2} />
                          )}
                        </View>
                        <View style={s.txMeta}>
                          <Text style={s.txDesc} numberOfLines={1}>{txLabel(tx)}</Text>
                          <Text style={s.txSub} numberOfLines={1}>
                            {formatTime(tx.createdAt)}
                            {showStatus ? ' · ' : ''}
                            {showStatus && (
                              <Text style={{ color: statusColor, fontFamily: fonts.medium }}>
                                {TRANSACTION_STATUS_LABELS[tx.status] ?? tx.status}
                              </Text>
                            )}
                          </Text>
                        </View>
                        <Text
                          style={[
                            s.txAmount,
                            { color: isCredit ? C.ink : C.inkSoft },
                          ]}
                          numberOfLines={1}
                        >
                          {isCredit ? '+' : '−'} R$ {formatBRL(tx.amountCents)}
                        </Text>
                      </View>
                    );
                  })}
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
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Filtrar extrato</Text>
          <ScalePressable variant="small" style={s.modalClose} onPress={() => setModalOpen(false)}>
            <FecharIcon size={16} color={C.ink} strokeWidth={2} />
          </ScalePressable>
        </View>

        <Text style={s.modalSectionLabel}>Tipo</Text>
        <View style={s.pillsWrap}>
          {DIRECTION_FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              variant="outlined"
              active={draftDirection === f.key}
              onPress={() => setDraftDirection(f.key)}
            />
          ))}
        </View>

        <Text style={s.modalSectionLabel}>Categoria</Text>
        <View style={s.pillsWrap}>
          {availableCategories.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              variant="outlined"
              active={draftCategory === f.key}
              onPress={() => setDraftCategory(f.key)}
            />
          ))}
        </View>

        <View style={s.modalFooter}>
          <ScalePressable
            style={s.footerBtnGhost}
            onPress={() => {
              setDraftDirection('todas');
              setDraftCategory('todas');
            }}
          >
            <Text style={s.footerBtnGhostText}>Limpar</Text>
          </ScalePressable>
          <ScalePressable
            style={s.footerBtnSolid}
            onPress={() => {
              setDirectionFilter(draftDirection);
              setCategoryFilter(draftCategory);
              setModalOpen(false);
            }}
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

  contentWrap: { paddingHorizontal: spacing[4], gap: spacing[4] },
  emptyState:  { textAlign: 'center', paddingVertical: 60, color: C.inkFaint, fontSize: fontSize.md, fontFamily: fonts.regular },

  group:        { gap: spacing[3] },
  sectionRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  sectionLabel: { fontFamily: fonts.bold, fontSize: fontSize.sm, color: C.inkSoft, textTransform: 'uppercase', letterSpacing: 0.8, flexShrink: 0 },
  sectionLine:  { flex: 1, height: 1, backgroundColor: C.line },

  groupCard: {
    borderRadius: radii.card,
    padding: spacing[4],
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  txRowLast: {
    borderBottomWidth: 0,
    marginBottom: 0,
    paddingBottom: 0,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  txMeta:   { flex: 1, minWidth: 0 },
  txDesc:   { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.ink, marginBottom: 2 },
  txSub:    { fontSize: fontSize.sm, color: C.inkFaint, fontFamily: fonts.regular },
  txAmount: { fontFamily: fonts.display, fontSize: fontSize['md+'], flexShrink: 0 },

  modalHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle:        { fontFamily: fonts.display, fontSize: fontSize['3xl'], color: C.ink, letterSpacing: -0.3 },
  modalClose:        { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  modalSectionLabel: { fontSize: fontSize.sm, fontFamily: fonts.bold, letterSpacing: 0.3, textTransform: 'uppercase', color: C.inkFaint, marginBottom: 10 },
  pillsWrap:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 22 },
  modalFooter:       { flexDirection: 'row', gap: 10, marginTop: 6 },
  footerBtnGhost:    { flex: 1, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  footerBtnGhostText:{ fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ink },
  footerBtnSolid:    { flex: 2, height: 54, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ctaBg },
  footerBtnSolidText:{ fontSize: fontSize['lg+'], fontFamily: fonts.semibold, color: C.ctaText },
});
