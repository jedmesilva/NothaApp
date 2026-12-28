import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AlertCircle, Eye, EyeOff, Smartphone } from 'lucide-react-native';
import { CadeadoFechadoIcon, CheckCirculoIcon } from '@/components/icons/NothaIcons';
import { apiFetch } from '@/lib/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { AlertBanner, BackButton, ScalePressable, Skeleton } from '@/components/ds';
import { fonts, radii, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

type TokenState = 'checking' | 'valid' | 'invalid' | 'expired' | 'used' | 'done';

const TOKEN_RE = /^[a-f0-9]{64}$/i;

export default function ResetPasswordScreen() {
  const { colors: C, isDark } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { token: rawParam } = useLocalSearchParams<{ token?: string }>();
  const token = typeof rawParam === 'string' ? rawParam.trim() : '';

  const confirmRef = useRef<TextInput>(null);

  const [state, setState] = useState<TokenState>('checking');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focused, setFocused] = useState<'new' | 'confirm' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!TOKEN_RE.test(token)) {
      setState('invalid');
      return;
    }

    (async () => {
      try {
        const res = await apiFetch<{ valid: boolean; reason?: string }>(
          `/api/auth/reset-password/verify?token=${encodeURIComponent(token)}`,
        );
        if (!active) return;
        if (res.valid) {
          setState('valid');
        } else if (res.reason === 'expired') {
          setState('expired');
        } else if (res.reason === 'used') {
          setState('used');
        } else {
          setState('invalid');
        }
      } catch {
        if (!active) return;
        setState('invalid');
      }
    })();

    return () => {
      active = false;
    };
  }, [token]);

  const handleOpenInApp = () => {
    if (!TOKEN_RE.test(token)) return;
    const appUrl = `mobile://reset-password?token=${encodeURIComponent(token)}`;
    Linking.openURL(appUrl).catch(() => {});
  };

  const handleSubmit = async () => {
    if (submitting) return;

    if (newPassword.length < 8) {
      setError('A nova senha deve ter ao menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    Keyboard.dismiss();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setState('done');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Não foi possível redefinir a senha.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const topPad = (Platform.OS === 'web' ? 20 : insets.top) + 10;
  const botPad = Math.max(insets.bottom, 16) + 24;
  const showOpenAppHint =
    Platform.OS === 'web' &&
    state === 'valid' &&
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <KeyboardAvoidingView
      style={s.kav}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        style={s.screen}
        contentContainerStyle={[s.content, { paddingTop: topPad, paddingBottom: botPad }]}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.col}>
          <View style={s.topBar}>
            <BackButton
              color={C.ink}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace((user ? '/(tabs)' : '/(auth)/login') as any);
                }
              }}
            />
          </View>

          {state === 'checking' && (
            <View style={{ gap: 16 }}>
              <Skeleton width="66%" height={34} radius={radii.sm} />
              <Skeleton width="90%" height={18} radius={radii.full} />
              <Skeleton width="100%" height={60} radius={radii.full} style={{ marginTop: 14 }} />
              <Skeleton width="100%" height={60} radius={radii.full} />
              <Skeleton width="100%" height={60} radius={radii.full} style={{ marginTop: 10 }} />
            </View>
          )}

          {state === 'valid' && (
            <>
              <Text style={s.title}>Crie uma nova senha</Text>
              <Text style={s.subtitle}>
                Escolha uma senha forte com pelo menos 8 caracteres.
              </Text>

              {showOpenAppHint && (
                <ScalePressable
                  style={s.appBanner}
                  onPress={handleOpenInApp}
                  accessibilityRole="button"
                >
                  <Smartphone size={18} color={C.ink} strokeWidth={2} />
                  <Text style={s.appBannerText}>Prefere continuar no aplicativo?</Text>
                  <Text style={s.appBannerAction}>Abrir</Text>
                </ScalePressable>
              )}

              <View style={s.fieldBlock}>
                <Text style={s.label}>Nova senha</Text>
                <View
                  style={[
                    s.inputPill,
                    focused === 'new' && s.inputPillFocused,
                    !!error && s.inputPillError,
                  ]}
                >
                  <View style={s.inputIconWrap}>
                    <CadeadoFechadoIcon size={18} color={C.ink} strokeWidth={2} />
                  </View>
                  <TextInput
                    style={s.input}
                    placeholder="Mínimo 8 caracteres"
                    placeholderTextColor={C.inkFaint}
                    selectionColor={C.ink}
                    value={newPassword}
                    onChangeText={(t) => {
                      setNewPassword(t);
                      if (error) setError('');
                    }}
                    onFocus={() => setFocused('new')}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={() => confirmRef.current?.focus()}
                    secureTextEntry={!showNew}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="next"
                    editable={!submitting}
                  />
                  <ScalePressable
                    variant="small"
                    onPress={() => setShowNew((p) => !p)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={s.eyeBtn}
                  >
                    {showNew ? (
                      <EyeOff size={18} color={C.inkSoft} strokeWidth={2} />
                    ) : (
                      <Eye size={18} color={C.inkSoft} strokeWidth={2} />
                    )}
                  </ScalePressable>
                </View>
              </View>

              <View style={s.fieldBlock}>
                <Text style={s.label}>Confirmar nova senha</Text>
                <View
                  style={[
                    s.inputPill,
                    focused === 'confirm' && s.inputPillFocused,
                    !!error && s.inputPillError,
                  ]}
                >
                  <View style={s.inputIconWrap}>
                    <CadeadoFechadoIcon size={18} color={C.ink} strokeWidth={2} />
                  </View>
                  <TextInput
                    ref={confirmRef}
                    style={s.input}
                    placeholder="Repita a nova senha"
                    placeholderTextColor={C.inkFaint}
                    selectionColor={C.ink}
                    value={confirmPassword}
                    onChangeText={(t) => {
                      setConfirmPassword(t);
                      if (error) setError('');
                    }}
                    onFocus={() => setFocused('confirm')}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={handleSubmit}
                    secureTextEntry={!showConfirm}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                    editable={!submitting}
                  />
                  <ScalePressable
                    variant="small"
                    onPress={() => setShowConfirm((p) => !p)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={s.eyeBtn}
                  >
                    {showConfirm ? (
                      <EyeOff size={18} color={C.inkSoft} strokeWidth={2} />
                    ) : (
                      <Eye size={18} color={C.inkSoft} strokeWidth={2} />
                    )}
                  </ScalePressable>
                </View>
              </View>

              {error ? <AlertBanner variant="error" message={error} style={s.errorBanner} /> : null}

              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [
                    s.submitBtn,
                    pressed && !submitting && s.btnPressed,
                    submitting && s.submitBtnDisabled,
                  ]}
                  onPress={handleSubmit}
                  disabled={submitting}
                  accessibilityRole="button"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={C.ctaText} />
                  ) : (
                    <Text style={s.submitBtnText}>Salvar nova senha</Text>
                  )}
                </Pressable>
              </View>
            </>
          )}

          {state === 'done' && (
            <>
              <View style={[s.statusIcon, { backgroundColor: C.greenBg }]}>
                <CheckCirculoIcon size={30} color={C.green} strokeWidth={2} />
              </View>
              <Text style={s.title}>Senha atualizada</Text>
              <Text style={s.subtitle}>
                Sua nova senha foi salva com segurança. Agora você já pode acessar sua conta.
              </Text>
              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [s.submitBtn, pressed && s.btnPressed]}
                  onPress={() => router.replace((user ? '/(tabs)' : '/(auth)/login') as any)}
                  accessibilityRole="button"
                >
                  <Text style={s.submitBtnText}>{user ? 'Ir para o início' : 'Ir para o login'}</Text>
                </Pressable>
              </View>
            </>
          )}

          {(state === 'invalid' || state === 'expired' || state === 'used') && (
            <>
              <View style={[s.statusIcon, { backgroundColor: C.amberBg }]}>
                <AlertCircle size={30} color={C.amber} strokeWidth={2} />
              </View>
              <Text style={s.title}>
                {state === 'expired'
                  ? 'Link expirado'
                  : state === 'used'
                    ? 'Link já utilizado'
                    : 'Link inválido'}
              </Text>
              <Text style={s.subtitle}>
                {state === 'expired'
                  ? 'Este link de redefinição passou do prazo de validade. Solicite um novo para continuar.'
                  : state === 'used'
                    ? 'Este link já foi usado para alterar a senha. Se precisar trocar novamente, solicite outro.'
                    : 'Não conseguimos validar este link de recuperação. Solicite um novo envio.'}
              </Text>
              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [s.submitBtn, pressed && s.btnPressed]}
                  onPress={() => router.replace((user ? '/seguranca' : '/(auth)/forgot-password') as any)}
                  accessibilityRole="button"
                >
                  <Text style={s.submitBtnText}>{user ? 'Ir para segurança' : 'Solicitar novo link'}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  kav: { flex: 1, backgroundColor: C.bg },
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, flexGrow: 1 },
  col: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  statusIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: C.ink,
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: C.inkSoft,
  },
  appBanner: {
    marginTop: 20,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appBannerText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13.5,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  appBannerAction: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    color: C.ink,
    includeFontPadding: false,
  },
  fieldBlock: { marginTop: 20 },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: C.inkSoft,
    marginBottom: 8,
    paddingLeft: 4,
    includeFontPadding: false,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 60,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 30,
    backgroundColor: C.inputBg,
  },
  inputPillFocused: { borderColor: C.focus },
  inputPillError: { borderColor: C.red },
  inputIconWrap: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: fonts.regular,
    fontSize: 16,
    color: C.ink,
    paddingVertical: 0,
    margin: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    outlineWidth: 0,
  } as any,
  eyeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  errorBanner: { marginTop: 18 },
  submitWrap: {
    marginTop: 26,
  },
  submitBtn: {
    height: 60,
    borderRadius: 30,
    backgroundColor: C.ctaBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: { opacity: 0.86 },
  submitBtnDisabled: { opacity: 0.72 },
  submitBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: C.ctaText,
    includeFontPadding: false,
  },
});
