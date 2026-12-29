import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DepositarIcon, MaisOpcoesVerticalIcon, SacarIcon, SetaBaixoIcon, SetaCimaIcon } from '@/components/icons/NothaIcons';
import { router } from 'expo-router';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScreenTopBar, FadeScrollView, ActionRow, SectionTitle, Eyebrow, ScalePressable, Skeleton, ExtratoSkeleton } from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';
import { useWallet, TRANSACTION_LABELS, type WalletTransaction } from '@/hooks/useWallet';

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
}

function txLabel(tx: WalletTransaction): string {
  return tx.description ?? TRANSACTION_LABELS[tx.type] ?? tx.type;
}

export default function ContaScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 16 : Math.max(insets.top, 8) + 6;
  const { data, isLoading, isError } = useWallet();
  const { showToast } = useToast();

  const balanceCents   = data?.wallet.balanceCents ?? 0;
  const transactions   = data?.transactions ?? [];

  return (
    <View style={[s.screen, { paddingTop: topPad }]}>
      <ScreenTopBar
        title="Saldo"
        onBack={() => router.back()}
        right={
          <ScalePressable
            variant="small"
            style={s.moreBtn}
            onPress={() => showToast({ title: 'Mais opções em breve', duration: 2200 })}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Mais opções"
          >
            <MaisOpcoesVerticalIcon size={22} color={C.ink} strokeWidth={2} />
          </ScalePressable>
        }
      />

      <FadeScrollView contentContainerStyle={{ paddingTop: spacing[4], paddingBottom: Math.max(insets.bottom, 16) + 28 }}>
        {/* Saldo hero */}
        <View style={s.heroCard}>
          <Eyebrow context="dark">Disponível</Eyebrow>
          {isLoading
            ? <Skeleton tone="dark" width="58%" height={42} radius={radii.sm} style={{ marginVertical: 4 }} />
            : <Text style={s.bigValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{isError ? '—' : `R$ ${formatBRL(balanceCents)}`}</Text>
          }
          <ActionRow
            left={{  icon: SacarIcon,     label: 'Sacar',     context: 'dark', onPress: () => router.push('/saque-valor' as any) }}
            right={{ icon: DepositarIcon, label: 'Depositar', context: 'dark', onPress: () => router.push('/depositar' as any) }}
            style={{ marginTop: 20 }}
          />
        </View>

        {/* Extrato */}
        <View style={s.extratoCard}>
          <SectionTitle style={{ marginBottom: spacing[4] }}>Extrato</SectionTitle>

          {isLoading && <ExtratoSkeleton rows={4} />}

          {isError && (
            <Text style={s.emptyText}>Não foi possível carregar o extrato.</Text>
          )}

          {!isLoading && !isError && transactions.length === 0 && (
            <Text style={s.emptyText}>Nenhuma movimentação ainda.</Text>
          )}

          {!isLoading && !isError && transactions.map((tx, idx) => (
            <View
              key={tx.id}
              style={[
                s.extratoRow,
                idx === transactions.length - 1 && { borderBottomWidth: 0, marginBottom: 0, paddingBottom: 0 },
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
      </FadeScrollView>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  moreBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroCard: {
    borderRadius: radii.hero, marginHorizontal: spacing[4], marginBottom: 14,
    padding: spacing[6], backgroundColor: C.heroBg,
    borderWidth: C.isDark ? 1 : 0, borderColor: C.heroBorder,
  },
  bigValue: {
    fontFamily: fonts.display, fontSize: fontSize.hero,
    color: '#fff', letterSpacing: -1, lineHeight: 48,
  },

  extratoCard: {
    borderRadius: radii.card, margin: spacing[4],
    padding: 22, backgroundColor: C.card,
    borderWidth: 1, borderColor: C.line,
  },
  extratoRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3],
    paddingBottom: 14, marginBottom: 14,
    borderBottomWidth: 1, borderBottomColor: C.line,
  },
  extratoIcon: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: C.chipMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  extratoDesc:  { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.ink, marginBottom: 2 },
  extratoData:  { fontSize: fontSize.sm, color: C.inkFaint, fontFamily: fonts.regular },
  extratoValor: { fontFamily: fonts.display, fontSize: fontSize['md+'] },
  emptyText:    { fontFamily: fonts.regular, fontSize: fontSize['sm+'], color: C.inkFaint, textAlign: 'center', paddingVertical: 24 },
});
