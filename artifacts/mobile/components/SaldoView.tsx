import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react-native';
import { router } from 'expo-router';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ActionRow, SectionTitle, Eyebrow } from '@/components/ds';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useWallet, TRANSACTION_LABELS, type WalletTransaction } from '@/hooks/useWallet';
import { useTabContentInsets } from '@/contexts/AreaContext';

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
  const { data, isLoading, isError } = useWallet();

  const balanceCents = data?.wallet.balanceCents ?? 0;
  const transactions = data?.transactions ?? [];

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
            <ActivityIndicator color="#fff" style={{ marginVertical: 12 }} />
          ) : (
            <Text style={s.bigValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              R$ {formatBRL(balanceCents)}
            </Text>
          )}
          <ActionRow
            left={{  icon: ArrowDown, label: 'Sacar',     context: 'dark', onPress: () => router.push('/saque-valor' as any) }}
            right={{ icon: Plus,      label: 'Depositar', context: 'dark', onPress: () => router.push('/depositar' as any) }}
            style={{ marginTop: 20 }}
          />
        </View>

        <View style={s.extratoCard}>
          <SectionTitle style={{ marginBottom: spacing[4] }}>Extrato</SectionTitle>

          {isLoading && (
            <ActivityIndicator color={C.inkFaint} style={{ paddingVertical: 24 }} />
          )}

          {isError && (
            <Text style={s.emptyText}>Não foi possível carregar o extrato.</Text>
          )}

          {!isLoading && !isError && transactions.length === 0 && (
            <Text style={s.emptyText}>Nenhuma movimentação ainda.</Text>
          )}

          {transactions.map((tx, idx) => (
            <View
              key={tx.id}
              style={[
                s.extratoRow,
                idx === transactions.length - 1 && { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 },
              ]}
            >
              <View style={s.extratoIcon}>
                {tx.direction === 'credit' ? (
                  <ArrowDown size={15} color={C.ink} strokeWidth={2} />
                ) : (
                  <ArrowUp size={15} color={C.ink} strokeWidth={2} />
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
    marginBottom: 14,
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

  extratoCard: {
    borderRadius: radii.card,
    margin: spacing[4],
    padding: 22,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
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
