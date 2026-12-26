import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Info } from 'lucide-react-native';
import { fonts, fontSize, radii, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ScreenContainer,
  ScreenTopBar,
  BottomActionBar,
  DarkCard,
  Eyebrow,
  DarkButton,
  ScalePressable,
} from '@/components/ds';
import { formatBRL } from '@/data/loans';
import { useWallet } from '@/hooks/useWallet';

const SALDO_MIN = 1;

export default function SaqueValorScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { data: walletData, isLoading: walletLoading } = useWallet();
  const [valorCentavos, setValorCentavos] = useState(0);
  const [inputText, setInputText] = useState('');

  const balanceCents = walletData?.wallet.balanceCents ?? 0;
  const saldoConta = balanceCents / 100;
  const valorReais = valorCentavos / 100;
  const excedeSaldo = !walletLoading && valorCentavos > balanceCents;
  const semSaldo = !walletLoading && balanceCents < SALDO_MIN * 100;
  const podeAvancar = !walletLoading && valorCentavos >= SALDO_MIN * 100 && !excedeSaldo;

  const setCentavos = (centavos: number) => {
    setValorCentavos(centavos);
    if (centavos <= 0) {
      setInputText('');
    } else {
      const reais = centavos / 100;
      setInputText(
        reais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      );
    }
  };

  const handleChangeText = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 12);
    const centavos = digits === '' ? 0 : parseInt(digits, 10);
    setCentavos(centavos);
  };

  const quickValuesCents = useMemo(() => {
    if (walletLoading || balanceCents < SALDO_MIN * 100) return [];
    const presets = [50000, 100000, 200000].filter((c) => c < balanceCents);
    return [...presets, balanceCents];
  }, [walletLoading, balanceCents]);

  const handleContinuar = () => {
    if (!podeAvancar) return;
    router.push({ pathname: '/saque-pix', params: { valor: String(valorCentavos) } });
  };

  const buttonLabel = walletLoading
    ? 'Carregando saldo...'
    : semSaldo
      ? 'Sem saldo disponível'
      : excedeSaldo
        ? 'Saldo insuficiente'
        : podeAvancar
          ? `Sacar R$ ${formatBRL(valorReais)}`
          : 'Informe um valor';

  return (
    <ScreenContainer>
      <ScreenTopBar title="Sacar" onBack={() => router.back()} />

      <DarkCard style={s.heroCard}>
        <Eyebrow context="dark" style={s.eyebrow}>Quanto quer sacar?</Eyebrow>

        <View style={s.valueRow}>
          <Text style={[s.prefix, valorCentavos === 0 && s.prefixDim]}>R$</Text>
          <View style={s.inputWrap}>
            <TextInput
              style={s.input}
              value={inputText}
              onChangeText={handleChangeText}
              keyboardType="numeric"
              placeholder="0,00"
              placeholderTextColor={C.onDarkFaint}
              selectionColor="rgba(255,255,255,0.5)"
              returnKeyType="done"
              onSubmitEditing={handleContinuar}
              autoFocus
            />
          </View>
        </View>

        <View style={s.saldoRow}>
          <Info size={13} color={excedeSaldo ? C.redLight : C.onDarkSoft} strokeWidth={2} />
          <Text style={[s.saldoText, excedeSaldo && s.saldoError]}>
            {walletLoading
              ? 'Carregando saldo disponível...'
              : excedeSaldo
                ? `Saldo insuficiente — disponível R$ ${formatBRL(saldoConta)}`
                : `Saldo disponível: R$ ${formatBRL(saldoConta)}`}
          </Text>
        </View>

        {quickValuesCents.length > 0 && (
          <View style={s.quickRow}>
            {quickValuesCents.map((cents) => {
              const isAll = cents === balanceCents;
              const isActive = valorCentavos === cents;
              return (
                <ScalePressable
                  key={cents}
                  style={[s.quickBtn, isActive && s.quickBtnActive]}
                  onPress={() => setCentavos(cents)}
                >
                  <Text style={[s.quickBtnText, isActive && s.quickBtnTextActive]}>
                    {isAll ? 'Tudo' : `R$ ${formatBRL(cents / 100)}`}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>
        )}
      </DarkCard>

      <View style={s.spacer} />

      <BottomActionBar>
        <DarkButton
          label={buttonLabel}
          onPress={handleContinuar}
          disabled={!podeAvancar}
        />
      </BottomActionBar>
    </ScreenContainer>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  heroCard: { marginTop: 18 },
  eyebrow: { marginBottom: 14 },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 16,
  },
  prefix: {
    fontFamily: fonts.display,
    fontSize: fontSize['5xl'],
    color: '#fff',
    flexShrink: 0,
  },
  prefixDim: { color: C.onDarkFaint },
  inputWrap: { flex: 1, minWidth: 0 },
  input: {
    fontFamily: fonts.display,
    fontSize: fontSize['7xl'],
    color: '#fff',
    letterSpacing: -1,
    flexShrink: 1,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255,255,255,0.35)',
    paddingBottom: 4,
    outlineWidth: 0,
  } as any,
  saldoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  saldoText: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.onDarkSoft,
  },
  saldoError: { color: C.redLight },
  quickRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  quickBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: C.onDarkSubtle,
    borderWidth: 1,
    borderColor: C.onDarkBorder,
  },
  quickBtnActive: { backgroundColor: '#fff', borderColor: '#fff' },
  quickBtnText: { fontSize: fontSize['sm+'], fontFamily: fonts.semibold, color: 'rgba(255,255,255,0.7)' },
  quickBtnTextActive: { color: '#15301f' },
  spacer: { flex: 1 },
});
