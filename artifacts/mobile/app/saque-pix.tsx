import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet,
  TextInput, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import {
  KeyRound,
  Smartphone,
  User,
  ChevronRight,
} from 'lucide-react-native';
import { CheckCirculoIcon, EmailIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ScreenContainer,
  ScreenTopBar,
  FadeScrollView,
  BottomActionBar,
  DarkCard,
  LightCard,
  Eyebrow,
  BigValue,
  SectionTitle,
  BodyText,
  TextField,
  DarkButton,
  ScalePressable,
} from '@/components/ds';
import { formatBRL } from '@/data/loans';

// Histórico de chaves — persiste na sessão (em produção: AsyncStorage ou API)
const chavesHistorico: { chave: string; tipo: string; label: string }[] = [
  { chave: 'rafael@notha.com.br', tipo: 'Email', label: 'rafael@notha.com.br' },
  { chave: '11999887766',         tipo: 'Celular', label: '+55 (11) 99988-7766' },
  { chave: '123.456.789-00',      tipo: 'CPF', label: '123.456.789-00' },
];

function detectarTipo(chave: string): string {
  if (/^\d{11}$/.test(chave.replace(/\D/g, '')) && chave.includes('.')) return 'CPF';
  if (/^\d{14}$/.test(chave.replace(/\D/g, ''))) return 'CNPJ';
  if (/^\d{10,11}$/.test(chave.replace(/\D/g, ''))) return 'Celular';
  if (chave.includes('@')) return 'Email';
  if (/^[0-9a-f-]{36}$/i.test(chave)) return 'Chave aleatória';
  return 'Chave Pix';
}

export default function SaquePixScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ valor: string }>();
  const valorCentavos = Number(params.valor ?? 0);
  const valorReais = valorCentavos / 100;

  const [chave, setChave] = useState('');
  const inputRef = useRef<TextInput>(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const podeConfirmar = chave.trim().length >= 5;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 8,  duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6,  duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0,  duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleConfirmar = () => {
    if (!podeConfirmar) { shake(); return; }
    const chaveNormalizada = chave.trim();
    const jaExiste = chavesHistorico.some((c) => c.chave === chaveNormalizada);
    if (!jaExiste) {
      chavesHistorico.unshift({
        chave: chaveNormalizada,
        tipo: detectarTipo(chaveNormalizada),
        label: chaveNormalizada,
      });
      if (chavesHistorico.length > 5) chavesHistorico.pop();
    }
    router.push({
      pathname: '/saque-confirmacao',
      params: { valor: String(valorCentavos), chave: chaveNormalizada },
    });
  };

  const selecionarHistorico = (item: typeof chavesHistorico[0]) => {
    router.push({
      pathname: '/saque-confirmacao',
      params: { valor: String(valorCentavos), chave: item.chave },
    });
  };

  return (
    <ScreenContainer>
      <ScreenTopBar title="Chave Pix" onBack={() => router.back()} />

      <FadeScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}
      >
        <DarkCard style={s.valorCard}>
          <Eyebrow context="dark" style={s.valorEyebrow}>Valor do saque</Eyebrow>
          <BigValue context="dark" size="display" style={s.valorText}>
            R$ {formatBRL(valorReais)}
          </BigValue>
        </DarkCard>

        <View style={s.section}>
          <SectionTitle style={s.sectionLabel}>Para qual chave Pix?</SectionTitle>
          <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
            <TextField
              ref={inputRef}
              surface="card"
              leftIcon={KeyRound}
              clearable
              value={chave}
              onChangeText={setChave}
              placeholder="CPF, e-mail, celular ou chave aleatória"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleConfirmar}
              inputWrapStyle={s.pixInputWrap}
            />
          </Animated.View>

          {podeConfirmar && (
            <View style={s.tipoRow}>
              <CheckCirculoIcon size={13} color={C.inkSoft} strokeWidth={2} />
              <BodyText size={fontSize.xs}>Tipo detectado: {detectarTipo(chave)}</BodyText>
            </View>
          )}
        </View>

        {chavesHistorico.length > 0 && (
          <View style={s.section}>
            <SectionTitle style={s.sectionLabel}>Recentes</SectionTitle>
            <LightCard style={s.historicoCard}>
              {chavesHistorico.map((item, idx) => (
                <View
                  key={item.chave}
                  style={[
                    s.historicoRowWrap,
                    idx === chavesHistorico.length - 1 && s.historicoRowLast,
                  ]}
                >
                  <ScalePressable
                    style={s.historicoRow}
                    onPress={() => selecionarHistorico(item)}
                  >
                    <View style={s.historicoIcon}>
                      {item.tipo === 'Email' ? (
                        <EmailIcon size={15} color={C.ink} strokeWidth={2} />
                      ) : item.tipo === 'Celular' ? (
                        <Smartphone size={15} color={C.ink} strokeWidth={2} />
                      ) : item.tipo === 'CPF' || item.tipo === 'CNPJ' ? (
                        <User size={15} color={C.ink} strokeWidth={2} />
                      ) : (
                        <KeyRound size={15} color={C.ink} strokeWidth={2} />
                      )}
                    </View>
                    <View style={s.historicoMeta}>
                      <Text style={s.historicoLabel} numberOfLines={1}>{item.label}</Text>
                      <BodyText size={fontSize.sm} color={C.inkFaint}>{item.tipo}</BodyText>
                    </View>
                    <ChevronRight size={16} color={C.inkFaint} strokeWidth={2} />
                  </ScalePressable>
                </View>
              ))}
            </LightCard>
          </View>
        )}
      </FadeScrollView>

      <BottomActionBar>
        <DarkButton
          label="Confirmar saque"
          onPress={handleConfirmar}
          disabled={!podeConfirmar}
        />
      </BottomActionBar>
    </ScreenContainer>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  valorCard: {
    marginTop: 18,
    marginBottom: 6,
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[5],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  valorEyebrow: { marginBottom: 0 },
  valorText: { fontSize: fontSize['4xl'], lineHeight: 26, letterSpacing: -0.5 },

  section: { marginHorizontal: spacing[4], marginTop: 20 },
  sectionLabel: { paddingHorizontal: 4, marginBottom: 10 },
  pixInputWrap: { borderRadius: radii.full, minHeight: 54 },

  tipoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 4,
  },

  historicoCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  historicoRowWrap: {
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  historicoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  historicoRowLast: {
    borderBottomWidth: 0,
    marginBottom: 0,
    paddingBottom: 0,
  },
  historicoIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  historicoMeta: { flex: 1, minWidth: 0 },
  historicoLabel: { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.ink, marginBottom: 2 },
});
