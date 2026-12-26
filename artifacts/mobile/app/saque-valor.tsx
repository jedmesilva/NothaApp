import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Info } from 'lucide-react-native';
import { palette as C, fonts, fontSize, radii, spacing } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
  BottomActionBar,
  DarkCard,
  Eyebrow,
  DarkButton,
} from '@/components/ds';
import { formatBRL } from '@/data/loans';

// Mock — em produção viria do contexto/API
const SALDO_CONTA = 8500;
const SALDO_MIN = 1;

export default function SaqueValorScreen() {
  const [valorCentavos, setValorCentavos] = useState(0);
  const [inputText, setInputText] = useState('');

  const valorReais = valorCentavos / 100;
  const excedeSaldo = valorReais > SALDO_CONTA;
  const podeAvancar = valorCentavos >= SALDO_MIN * 100 && !excedeSaldo;

  const handleChangeText = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const centavos = digits === '' ? 0 : Math.min(parseInt(digits, 10), SALDO_CONTA * 100);
    setValorCentavos(centavos);
    if (digits === '') {
      setInputText('');
    } else {
      const reais = centavos / 100;
      setInputText(
        reais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      );
    }
  };

  const handleContinuar = () => {
    if (!podeAvancar) return;
    router.push({ pathname: '/saque-pix', params: { valor: String(valorCentavos) } });
  };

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
            {excedeSaldo
              ? `Saldo insuficiente — disponível R$ ${formatBRL(SALDO_CONTA)}`
              : `Saldo disponível: R$ ${formatBRL(SALDO_CONTA)}`}
          </Text>
        </View>

        <View style={s.quickRow}>
          {[500, 1000, 2000, SALDO_CONTA].map((v) => (
            <TouchableOpacity
              key={v}
              style={[s.quickBtn, valorReais === v && s.quickBtnActive]}
              onPress={() => handleChangeText(String(v * 100))}
              activeOpacity={0.75}
            >
              <Text style={[s.quickBtnText, valorReais === v && s.quickBtnTextActive]}>
                {v === SALDO_CONTA ? 'Tudo' : `R$ ${formatBRL(v)}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </DarkCard>

      <View style={s.spacer} />

      <BottomActionBar>
        <DarkButton
          label={podeAvancar ? `Sacar R$ ${formatBRL(valorReais)}` : 'Informe um valor'}
          onPress={handleContinuar}
          disabled={!podeAvancar}
        />
      </BottomActionBar>
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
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
  quickBtnTextActive: { color: C.dark },
  spacer: { flex: 1 },
});
