import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CheckCircle2, KeyRound, Mail, Phone } from 'lucide-react-native';
import { useAuthDraft } from '@/contexts/AuthDraftContext';
import { apiFetch } from '@/lib/apiClient';
import { AlertBanner, BackButton, ScalePressable } from '@/components/ds';
import { fonts, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

type Channel = 'email' | 'phone';
type Step = 'request' | 'email_sent' | 'verify_code';

function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

const RESEND_COOLDOWN_SEC = 60;

export default function ForgotPasswordScreen() {
  const { colors: C, isDark } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { email: draftEmail, setEmail: setDraftEmail } = useAuthDraft();

  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const codeRef = useRef<TextInput>(null);

  const [channel, setChannel] = useState<Channel>('email');
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState(() => draftEmail.trim().toLowerCase());
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState<'email' | 'phone' | 'code' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 'verify_code') {
      const t = setTimeout(() => codeRef.current?.focus(), 200);
      return () => clearTimeout(t);
    }
  }, [step]);

  const trimmedEmail = email.trim().toLowerCase();
  const phoneDigits = phone.replace(/\D/g, '');
  const cleanCode = code.replace(/\D/g, '').slice(0, 6);

  const switchChannel = (next: Channel) => {
    if (loading || next === channel) return;
    setChannel(next);
    setError('');
  };

  const requestReset = async (targetChannel: Channel) => {
    if (loading) return;

    if (targetChannel === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setError('Digite um e-mail válido.');
        emailRef.current?.focus();
        return;
      }
      setDraftEmail(trimmedEmail);
    } else if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      setError('Digite um telefone válido com DDD.');
      phoneRef.current?.focus();
      return;
    }

    Keyboard.dismiss();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(
          targetChannel === 'email'
            ? { channel: 'email', email: trimmedEmail }
            : { channel: 'phone', phone: phoneDigits },
        ),
      });
      setCooldown(RESEND_COOLDOWN_SEC);
      setCode('');
      setStep(targetChannel === 'email' ? 'email_sent' : 'verify_code');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Não foi possível enviar. Tente novamente.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (loading) return;
    if (cleanCode.length !== 6) {
      setError('Digite o código de 6 dígitos enviado por SMS.');
      codeRef.current?.focus();
      return;
    }

    Keyboard.dismiss();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; resetToken: string }>(
        '/api/auth/reset-password/verify-code',
        {
          method: 'POST',
          body: JSON.stringify({ phone: phoneDigits, code: cleanCode }),
        },
      );
      router.push(`/reset-password?token=${encodeURIComponent(res.resetToken)}` as any);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Código inválido ou expirado.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step !== 'request') {
      setStep('request');
      setError('');
      return;
    }
    router.back();
  };

  const topPad = (Platform.OS === 'web' ? 20 : insets.top) + 10;
  const botPad = Math.max(insets.bottom, 16) + 24;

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
            <BackButton color={C.ink} onPress={handleBack} />
          </View>

          {step === 'request' && (
            <>
              <Text style={s.title}>Recuperar senha</Text>
              <Text style={s.subtitle}>
                Escolha como deseja receber as instruções para criar uma nova senha.
              </Text>

              <View style={s.segment}>
                <ScalePressable
                  variant="small"
                  style={[s.segmentBtn, channel === 'email' && s.segmentBtnActive]}
                  onPress={() => switchChannel('email')}
                  accessibilityRole="button"
                >
                  <Mail
                    size={16}
                    color={channel === 'email' ? C.ctaText : C.inkSoft}
                    strokeWidth={2}
                  />
                  <Text style={[s.segmentText, channel === 'email' && s.segmentTextActive]}>
                    E-mail
                  </Text>
                </ScalePressable>
                <ScalePressable
                  variant="small"
                  style={[s.segmentBtn, channel === 'phone' && s.segmentBtnActive]}
                  onPress={() => switchChannel('phone')}
                  accessibilityRole="button"
                >
                  <Phone
                    size={16}
                    color={channel === 'phone' ? C.ctaText : C.inkSoft}
                    strokeWidth={2}
                  />
                  <Text style={[s.segmentText, channel === 'phone' && s.segmentTextActive]}>
                    Telefone
                  </Text>
                </ScalePressable>
              </View>

              {channel === 'email' ? (
                <View style={s.fieldBlock}>
                  <Text style={s.label}>E-mail cadastrado</Text>
                  <View
                    style={[
                      s.inputPill,
                      focused === 'email' && s.inputPillFocused,
                      !!error && s.inputPillError,
                    ]}
                  >
                    <View style={s.inputIconWrap}>
                      <Mail size={18} color={C.ink} strokeWidth={2} />
                    </View>
                    <TextInput
                      ref={emailRef}
                      style={s.input}
                      placeholder="seu@email.com"
                      placeholderTextColor={C.inkFaint}
                      selectionColor={C.ink}
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        if (error) setError('');
                      }}
                      onFocus={() => setFocused('email')}
                      onBlur={() => setFocused(null)}
                      onSubmitEditing={() => requestReset('email')}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      returnKeyType="send"
                      editable={!loading}
                    />
                  </View>
                  <Text style={s.helper}>
                    Enviaremos um link válido por 30 minutos para criar sua nova senha.
                  </Text>
                </View>
              ) : (
                <View style={s.fieldBlock}>
                  <Text style={s.label}>Telefone cadastrado</Text>
                  <View
                    style={[
                      s.inputPill,
                      focused === 'phone' && s.inputPillFocused,
                      !!error && s.inputPillError,
                    ]}
                  >
                    <View style={s.inputIconWrap}>
                      <Phone size={18} color={C.ink} strokeWidth={2} />
                    </View>
                    <TextInput
                      ref={phoneRef}
                      style={s.input}
                      placeholder="(11) 99999-9999"
                      placeholderTextColor={C.inkFaint}
                      selectionColor={C.ink}
                      value={phone}
                      onChangeText={(t) => {
                        setPhone(formatPhoneBR(t));
                        if (error) setError('');
                      }}
                      onFocus={() => setFocused('phone')}
                      onBlur={() => setFocused(null)}
                      onSubmitEditing={() => requestReset('phone')}
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      textContentType="telephoneNumber"
                      returnKeyType="send"
                      editable={!loading}
                    />
                  </View>
                  <Text style={s.helper}>
                    Enviaremos um código de 6 dígitos por SMS válido por 10 minutos.
                  </Text>
                </View>
              )}

              {error ? <AlertBanner variant="error" message={error} style={s.errorBanner} /> : null}

              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [
                    s.submitBtn,
                    pressed && !loading && s.btnPressed,
                    loading && s.submitBtnDisabled,
                  ]}
                  onPress={() => requestReset(channel)}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={C.ctaText} />
                  ) : (
                    <Text style={s.submitBtnText}>
                      {channel === 'email' ? 'Enviar link por e-mail' : 'Enviar código por SMS'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </>
          )}

          {step === 'email_sent' && (
            <>
              <View style={s.statusIcon}>
                <CheckCircle2 size={30} color={C.green} strokeWidth={2} />
              </View>
              <Text style={s.title}>Confira seu e-mail</Text>
              <Text style={s.subtitle}>
                Se <Text style={s.strong}>{trimmedEmail}</Text> estiver cadastrado, enviamos um link
                de redefinição válido por 30 minutos.
              </Text>

              {error ? <AlertBanner variant="error" message={error} style={s.errorBanner} /> : null}

              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [s.submitBtn, pressed && s.btnPressed]}
                  onPress={() => router.replace('/(auth)/password')}
                  accessibilityRole="button"
                >
                  <Text style={s.submitBtnText}>Voltar para o login</Text>
                </Pressable>
              </View>

              <View collapsable={false} style={s.secondaryWrap}>
                <Pressable
                  style={({ pressed }) => [
                    s.secondaryBtn,
                    pressed && cooldown === 0 && !loading && s.btnPressed,
                    (cooldown > 0 || loading) && s.submitBtnDisabled,
                  ]}
                  onPress={() => requestReset('email')}
                  disabled={cooldown > 0 || loading}
                  accessibilityRole="button"
                >
                  <Text style={s.secondaryBtnText}>
                    {cooldown > 0 ? `Reenviar link em ${cooldown}s` : 'Reenviar link'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {step === 'verify_code' && (
            <>
              <Text style={s.title}>Digite o código</Text>
              <Text style={s.subtitle}>
                Se <Text style={s.strong}>{phone}</Text> estiver cadastrado, enviamos um código de
                6 dígitos por SMS.
              </Text>

              <View style={s.fieldBlock}>
                <Text style={s.label}>Código SMS</Text>
                <View
                  style={[
                    s.inputPill,
                    focused === 'code' && s.inputPillFocused,
                    !!error && s.inputPillError,
                  ]}
                >
                  <View style={s.inputIconWrap}>
                    <KeyRound size={18} color={C.ink} strokeWidth={2} />
                  </View>
                  <TextInput
                    ref={codeRef}
                    style={[s.input, s.codeInput]}
                    placeholder="000000"
                    placeholderTextColor={C.inkFaint}
                    selectionColor={C.ink}
                    value={cleanCode}
                    onChangeText={(t) => {
                      setCode(t.replace(/\D/g, '').slice(0, 6));
                      if (error) setError('');
                    }}
                    onFocus={() => setFocused('code')}
                    onBlur={() => setFocused(null)}
                    onSubmitEditing={handleVerifyCode}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    returnKeyType="done"
                    editable={!loading}
                  />
                </View>
              </View>

              {error ? <AlertBanner variant="error" message={error} style={s.errorBanner} /> : null}

              <View collapsable={false} style={s.submitWrap}>
                <Pressable
                  style={({ pressed }) => [
                    s.submitBtn,
                    pressed && !loading && s.btnPressed,
                    loading && s.submitBtnDisabled,
                  ]}
                  onPress={handleVerifyCode}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={C.ctaText} />
                  ) : (
                    <Text style={s.submitBtnText}>Verificar código</Text>
                  )}
                </Pressable>
              </View>

              <View collapsable={false} style={s.secondaryWrap}>
                <Pressable
                  style={({ pressed }) => [
                    s.secondaryBtn,
                    pressed && cooldown === 0 && !loading && s.btnPressed,
                    (cooldown > 0 || loading) && s.submitBtnDisabled,
                  ]}
                  onPress={() => requestReset('phone')}
                  disabled={cooldown > 0 || loading}
                  accessibilityRole="button"
                >
                  <Text style={s.secondaryBtnText}>
                    {cooldown > 0 ? `Reenviar código em ${cooldown}s` : 'Reenviar código'}
                  </Text>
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
    backgroundColor: C.greenBg,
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
  strong: {
    fontFamily: fonts.semibold,
    color: C.ink,
  },
  segment: {
    marginTop: 24,
    padding: 4,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    flexDirection: 'row',
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  segmentBtnActive: {
    backgroundColor: C.ctaBg,
  },
  segmentText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  segmentTextActive: {
    color: C.ctaText,
  },
  fieldBlock: { marginTop: 22 },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: C.inkSoft,
    marginBottom: 8,
    paddingLeft: 4,
    includeFontPadding: false,
  },
  helper: {
    marginTop: 8,
    paddingHorizontal: 6,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: C.inkFaint,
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
  codeInput: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    letterSpacing: 6,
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
  submitBtnDisabled: { opacity: 0.62 },
  submitBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: C.ctaText,
    includeFontPadding: false,
  },
  secondaryWrap: {
    marginTop: 12,
  },
  secondaryBtn: {
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: C.ink,
    includeFontPadding: false,
  },
});
