import React, { useState, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, Animated, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import {
  Smartphone,
  User,
  KeyRound,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { CheckIcon, EmailIcon, type NothaIconProps } from '@/components/icons/NothaIcons';
import { fonts, fontSize, spacing, type AppPalette } from '@/constants/theme';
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
  InfoRows,
  AlertBanner,
  GhostButton,
  DarkButton,
} from '@/components/ds';
import { formatBRL } from '@/data/loans';
import { useWithdraw } from '@/hooks/useWallet';

function detectarTipo(chave: string): string {
  const digits = chave.replace(/\D/g, '');
  if (chave.includes('@')) return 'E-mail';
  if (digits.length === 11 && chave.includes('.')) return 'CPF';
  if (digits.length === 14) return 'CNPJ';
  if (digits.length >= 10 && digits.length <= 11) return 'Celular';
  if (/^[0-9a-f-]{36}$/i.test(chave)) return 'Chave aleatória';
  return 'Chave Pix';
}

function iconePorTipo(tipo: string): LucideIcon | React.ComponentType<NothaIconProps> {
  if (tipo === 'E-mail') return EmailIcon;
  if (tipo === 'Celular') return Smartphone;
  if (tipo === 'CPF' || tipo === 'CNPJ') return User;
  return KeyRound;
}

// Em produção: lookup via API do Banco Central (DICT)
function dadosFicticiosPorChave(chave: string) {
  if (chave.includes('@')) return { nome: 'Rafael Mendes', banco: 'Nubank', agencia: null };
  const digits = chave.replace(/\D/g, '');
  if (digits.length >= 10) return { nome: 'Rafael M.', banco: 'Itaú Unibanco', agencia: '0001' };
  return { nome: 'Destinatário', banco: 'Banco desconhecido', agencia: null };
}

const PROCESSING_DURATION = 2400;

export default function SaqueConfirmacaoScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ valor: string; chave: string }>();

  const valorCentavos = Number(params.valor ?? 0);
  const valorReais = valorCentavos / 100;
  const chave = params.chave ?? '';
  const tipo = detectarTipo(chave);
  const DestinatarioIcon = iconePorTipo(tipo);
  const dados = dadosFicticiosPorChave(chave);

  const { dataFormatada, horaFormatada } = useMemo(() => {
    const hoje = new Date();
    return {
      dataFormatada: hoje.toLocaleDateString('pt-BR', {
        day: '2-digit', month: 'long', year: 'numeric',
      }),
      horaFormatada: hoje.toLocaleTimeString('pt-BR', {
        hour: '2-digit', minute: '2-digit',
      }),
    };
  }, []);

  const withdraw = useWithdraw();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const handleConfirmar = async () => {
    if (loading) return;
    setErrorMsg(null);
    setLoading(true);

    Animated.timing(overlayOpacity, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();

    const startedAt = Date.now();
    try {
      await withdraw.mutateAsync({ amountCents: valorCentavos, pixKey: chave });
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, PROCESSING_DURATION - elapsed);
      setTimeout(() => {
        router.push({
          pathname: '/saque-comprovante',
          params: { valor: String(valorCentavos), chave },
        });
      }, remaining);
    } catch (err) {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível concluir o saque.');
    }
  };

  return (
    <ScreenContainer>
      <ScreenTopBar title="Confirmação" onBack={() => !loading && router.back()} />

      <FadeScrollView
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}
        pointerEvents={loading ? 'none' : 'auto'}
      >
        <DarkCard style={s.heroCard}>
          <Eyebrow context="dark" style={s.eyebrow}>Você está sacando</Eyebrow>
          <BigValue context="dark" size="display" style={s.heroValor}>
            R$ {formatBRL(valorReais)}
          </BigValue>
          <View style={s.instanteRow}>
            <Zap size={13} color={C.onDarkSoft} strokeWidth={2} />
            <BodyText size={fontSize.sm} color={C.onDarkSoft}>
              Transferência Pix instantânea
            </BodyText>
          </View>
        </DarkCard>

        <View style={s.section}>
          <SectionTitle style={s.sectionLabel}>Para</SectionTitle>
          <LightCard style={s.destinatarioCard}>
            <View style={s.destinatarioIconWrap}>
              <DestinatarioIcon size={20} color={C.ink} strokeWidth={2} />
            </View>
            <View style={s.destinatarioInfo}>
              <Text style={s.destinatarioNome}>{dados.nome}</Text>
              <BodyText size={fontSize.sm} style={s.destinatarioBanco}>
                {dados.banco}{dados.agencia ? ` · Ag. ${dados.agencia}` : ''}
              </BodyText>
              <View style={s.chaveRow}>
                <Text style={s.chaveTipo}>{tipo}</Text>
                <Text style={s.chaveValor} numberOfLines={1} ellipsizeMode="middle">{chave}</Text>
              </View>
            </View>
          </LightCard>
        </View>

        <View style={s.section}>
          <SectionTitle style={s.sectionLabel}>Resumo</SectionTitle>
          <LightCard style={s.resumoCard}>
            <InfoRows
              style={s.resumoRows}
              items={[
                { label: 'Valor', value: `R$ ${formatBRL(valorReais)}` },
                { label: 'Tipo', value: 'Pix' },
                { label: 'Data', value: dataFormatada },
                { label: 'Hora prevista', value: horaFormatada },
              ]}
            />
          </LightCard>
        </View>

        {errorMsg && (
          <AlertBanner
            variant="error"
            message={errorMsg}
            style={s.avisoBanner}
          />
        )}

        <AlertBanner
          variant="info"
          message="Verifique os dados antes de confirmar. Transferências Pix não podem ser canceladas após o envio."
          style={s.avisoBanner}
        />
      </FadeScrollView>

      <BottomActionBar>
        <View style={s.ctaDouble}>
          <GhostButton
            label="Voltar"
            filled
            onPress={() => router.back()}
            disabled={loading}
            style={[{ flex: 1 }, loading && s.ctaHidden]}
          />
          <DarkButton
            label={loading ? 'Processando...' : 'Confirmar saque'}
            icon={CheckIcon}
            onPress={handleConfirmar}
            loading={loading}
            style={{ flex: 2 }}
          />
        </View>
      </BottomActionBar>

      {/* Overlay de processamento */}
      <Animated.View
        style={[s.overlay, { opacity: overlayOpacity }]}
        pointerEvents={loading ? 'auto' : 'none'}
      >
        <View style={s.overlayCircle}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
        <Text style={s.overlayTitle}>Processando</Text>
        <BodyText size={fontSize.md} color={C.onDarkSoft}>
          Enviando{'\u00A0'}R${'\u00A0'}{formatBRL(valorReais)} via Pix…
        </BodyText>
      </Animated.View>
    </ScreenContainer>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  heroCard: {
    marginTop: 18,
    marginBottom: 6,
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[5],
  },
  eyebrow: { marginBottom: 8 },
  heroValor: { marginBottom: 12, lineHeight: 40 },
  instanteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  section: { marginHorizontal: spacing[4], marginTop: 20 },
  sectionLabel: { paddingHorizontal: 4, marginBottom: 10 },

  destinatarioCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    padding: spacing[4],
  },
  destinatarioIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.chipUrgent,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  destinatarioInfo: { flex: 1, minWidth: 0 },
  destinatarioNome: { fontFamily: fonts.bold, fontSize: fontSize.lg, color: C.ink, marginBottom: 2 },
  destinatarioBanco: { marginBottom: 6 },
  chaveRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chaveTipo: {
    fontSize: fontSize['2xs'],
    fontFamily: fonts.bold,
    color: C.inkFaint,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    flexShrink: 0,
  },
  chaveValor: { fontSize: fontSize.xs, fontFamily: fonts.regular, color: C.inkSoft, flex: 1 },

  resumoCard: {
    marginHorizontal: 0,
    marginBottom: 0,
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[1],
  },
  resumoRows: {
    borderTopWidth: 0,
    paddingTop: 0,
    marginTop: 0,
  },

  avisoBanner: { marginHorizontal: spacing[4], marginTop: 16 },

  ctaDouble: { flexDirection: 'row', gap: spacing[3] },
  ctaHidden: { opacity: 0 },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: C.heroBg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  overlayCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  overlayTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize['3xl'],
    color: '#fff',
    letterSpacing: -0.3,
  },
});
