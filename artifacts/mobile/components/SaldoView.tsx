import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { DepositarIcon, SacarIcon, SetaBaixoIcon, SetaCimaIcon } from '@/components/icons/NothaIcons';
import { router } from 'expo-router';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ActionRow,
  SectionTitle,
  Eyebrow,
  ScalePressable,
  Skeleton,
  ExtratoSkeleton,
} from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useWallet, TRANSACTION_LABELS, type WalletTransaction } from '@/hooks/useWallet';
import { useArea, useTabContentInsets } from '@/contexts/AreaContext';

const PREVIEW_LIMIT = 4;

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
}

function txLabel(tx: WalletTransaction): string {
  return tx.description ?? TRANSACTION_LABELS[tx.type] ?? tx.type;
}

export default function SaldoView() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { contentTopInset, contentBottomInset } = useTabContentInsets();
  const { setSaldoTab } = useArea();
  const { data, isLoading, isError } = useWallet();

  const balanceCents = data?.wallet.balanceCents ?? 0;
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const previewTransactions = useMemo(
    () => transactions.slice(0, PREVIEW_LIMIT),
    [transactions],
  );

  const { totalInCents, totalOutCents } = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;
    for (const tx of transactions) {
      if (tx.status === 'failed') continue;
      if (tx.direction === 'credit') incoming += tx.amountCents;
      else outgoing += tx.amountCents;
    }
    return { totalInCents: incoming, totalOutCents: outgoing };
  }, [transactions]);

  return (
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
        <ScreenHeader title="Saldo" />

        <View style={s.heroCard}>
          <Eyebrow context="dark">Disponível</Eyebrow>
          {isLoading ? (
            <Skeleton tone="dark" width="58%" height={42} radius={radii.sm} style={{ marginVertical: 4 }} />
          ) : (
            <Text style={s.bigValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {isError ? '—' : `R$ ${formatBRL(balanceCents)}`}
            </Text>
          )}
          <ActionRow
            left={{  icon: SacarIcon,     label: 'Sacar',     context: 'dark', onPress: () => router.push('/saque-valor' as any) }}
            right={{ icon: DepositarIcon, label: 'Depositar', context: 'dark', onPress: () => router.push('/depositar' as any) }}
            style={{ marginTop: 20 }}
          />
        </View>

        {/* Resumo de entradas e saídas */}
        <View style={s.summaryRow}>
          <View style={s.summaryCard}>
            <View style={s.summaryHeader}>
              <View style={s.summaryIcon}>
                <SetaBaixoIcon size={14} color={C.ink} strokeWidth={2.2} />
              </View>
              <Text style={s.summaryLabel}>Entradas</Text>
            </View>
            {isLoading ? (
              <Skeleton width="72%" height={20} radius={radii.sm} />
            ) : (
              <Text style={s.summaryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {isError ? '—' : `R$ ${formatBRL(totalInCents)}`}
              </Text>
            )}
          </View>

          <View style={s.summaryCard}>
            <View style={s.summaryHeader}>
              <View style={s.summaryIcon}>
                <SetaCimaIcon size={14} color={C.inkSoft} strokeWidth={2.2} />
              </View>
              <Text style={s.summaryLabel}>Saídas</Text>
            </View>
            {isLoading ? (
              <Skeleton width="72%" height={20} radius={radii.sm} />
            ) : (
              <Text style={s.summaryValueMuted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {isError ? '—' : `R$ ${formatBRL(totalOutCents)}`}
              </Text>
            )}
          </View>
        </View>

        {/* Últimas movimentações */}
        <View style={s.extratoCard}>
          <View style={s.extratoHeader}>
            <SectionTitle>Últimas movimentações</SectionTitle>
            {transactions.length > 0 && (
              <ScalePressable
                style={s.seeAllBtn}
                onPress={() => setSaldoTab('extrato')}
                accessibilityRole="button"
                accessibilityLabel="Ver extrato completo"
              >
                <Text style={s.seeAllText}>Ver tudo</Text>
                <ChevronRight size={15} color={C.inkSoft} strokeWidth={2.2} />
              </ScalePressable>
            )}
          </View>

          {isLoading && <ExtratoSkeleton rows={3} />}

          {isError && (
            <Text style={s.emptyText}>Não foi possível carregar as movimentações.</Text>
          )}

          {!isLoading && !isError && previewTransactions.length === 0 && (
            <Text style={s.emptyText}>Nenhuma movimentação ainda.</Text>
          )}

          {!isLoading && !isError && previewTransactions.map((tx, idx) => (
            <View
              key={tx.id}
              style={[
                s.extratoRow,
                idx === previewTransactions.length - 1 && s.extratoRowLast,
              ]}
            >
              <View style={s.extratoIcon}>
                {tx.direction === 'credit' ? (
                  <SetaBaixoIcon size={15} color={C.ink} strokeWidth={2} />
                ) : (
                  <SetaCimaIcon size={15} color={C.ink} strokeWidth={2} />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.extratoDesc} numberOfLines={1}>{txLabel(tx)}</Text>
                <Text style={s.extratoData} numberOfLines={1}>{formatDate(tx.createdAt)}</Text>
              </View>
              <Text style={[s.extratoValor, { color: tx.direction === 'credit' ? C.ink : C.inkSoft }]} numberOfLines={1}>
                {tx.direction === 'credit' ? '+' : '−'} R$ {formatBRL(tx.amountCents)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  scroll:        { flex: 1, width: '100%', backgroundColor: C.bg },
  scrollContent: { flexGrow: 1, paddingBottom: spacing[6] },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  heroCard: {
    borderRadius: radii.hero,
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
    padding: spacing[6],
    backgroundColor: C.heroBg,
    borderWidth: C.isDark ? 1 : 0,
    borderColor: C.heroBorder,
  },
  bigValue: {
    fontFamily: fonts.display,
    fontSize: fontSize.hero,
    color: '#fff',
    letterSpacing: -1,
    lineHeight: 48,
  },

  summaryRow: {
    flexDirection: 'row',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: radii.card,
    padding: spacing[4],
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    gap: spacing[2],
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontFamily: fonts.medium,
    fontSize: fontSize.sm,
    color: C.inkSoft,
  },
  summaryValue: {
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    color: C.ink,
  },
  summaryValueMuted: {
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    color: C.inkSoft,
  },

  extratoCard: {
    borderRadius: radii.card,
    marginHorizontal: spacing[4],
    marginBottom: spacing[4],
    padding: 22,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  extratoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  seeAllText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.sm,
    color: C.inkSoft,
  },
  extratoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  extratoRowLast: {
    borderBottomWidth: 0,
    marginBottom: 0,
    paddingBottom: 0,
  },
  extratoIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extratoDesc:  { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.ink, marginBottom: 2 },
  extratoData:  { fontSize: fontSize.sm, color: C.inkFaint, fontFamily: fonts.regular },
  extratoValor: { fontFamily: fonts.display, fontSize: fontSize['md+'] },
  emptyText:    { fontFamily: fonts.regular, fontSize: fontSize['sm+'], color: C.inkFaint, textAlign: 'center', paddingVertical: 24 },
});
