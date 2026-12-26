import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthDraft } from '@/contexts/AuthDraftContext';
import { AlertBanner, BackButton, ScalePressable } from '@/components/ds';
import { fonts, palette as C } from '@/constants/theme';

const BRAND_INK = '#15301f';
const BORDER_COLOR = '#d3d6d5';
const MUTED_GREEN = '#526a5e';
const PLACEHOLDER_COLOR = '#8f95a3';

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const { name, email, password, setName, setEmail, setPassword, resetDraft } = useAuthDraft();

  const nameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [hasInitialEmail] = useState(() => email.trim().length > 0);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      nameRef.current?.focus();
    }, 260);
    return () => clearTimeout(timer);
  }, []);

  const handleRegister = async () => {
    if (loading) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      setError('Preencha todos os campos para criar sua conta.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Digite um e-mail válido.');
      emailRef.current?.focus();
      return;
    }
    if (password.length < 8) {
      setError('A senha deve ter ao menos 8 caracteres.');
      passwordRef.current?.focus();
      return;
    }

    Keyboard.dismiss();
    setError('');
    setLoading(true);
    try {
      await register(cleanName, cleanEmail, password);
      resetDraft();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro ao criar conta. Tente novamente.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchToLogin = () => {
    if (email.trim()) {
      router.replace('/(auth)/password');
    } else {
      router.replace('/(auth)/login');
    }
  };

  const topPad = (Platform.OS === 'web' ? 20 : insets.top) + 10;
  const botPad = Math.max(insets.bottom, 16) + 24;

  return (
    <KeyboardAvoidingView
      style={s.kav}
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
    >
      <StatusBar style="dark" />
      <ScrollView
        style={s.screen}
        contentContainerStyle={[s.content, { paddingTop: topPad, paddingBottom: botPad }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.col}>
          <View style={s.topBar}>
            <BackButton color={BRAND_INK} />
          </View>

          <Text style={s.title}>Crie sua conta</Text>
          <Text style={s.subtitle}>
            Preencha seus dados para começar na Notha.
          </Text>

          {hasInitialEmail ? (
            <ScalePressable
              style={s.emailChip}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Trocar e-mail"
            >
              <Mail size={18} color={BRAND_INK} strokeWidth={2} />
              <Text style={s.emailChipText} numberOfLines={1}>
                {email.trim().toLowerCase()}
              </Text>
              <Text style={s.changeText}>Trocar</Text>
            </ScalePressable>
          ) : null}

          <View style={s.fieldBlock}>
            <Text style={s.label}>Nome completo</Text>
            <View
              style={[
                s.inputPill,
                focusedField === 'name' && s.inputPillFocused,
              ]}
            >
              <View style={s.inputIconWrap}>
                <User size={18} color={BRAND_INK} strokeWidth={2} />
              </View>
              <TextInput
                ref={nameRef}
                style={s.input}
                placeholder="Seu nome completo"
                placeholderTextColor={PLACEHOLDER_COLOR}
                selectionColor={BRAND_INK}
                multiline={false}
                numberOfLines={1}
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  if (error) setError('');
                }}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => {
                  if (hasInitialEmail) {
                    passwordRef.current?.focus();
                  } else {
                    emailRef.current?.focus();
                  }
                }}
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                editable={!loading}
                accessibilityLabel="Nome completo"
              />
            </View>
          </View>

          {!hasInitialEmail ? (
            <View style={s.fieldBlock}>
              <Text style={s.label}>E-mail</Text>
              <View
                style={[
                  s.inputPill,
                  focusedField === 'email' && s.inputPillFocused,
                ]}
              >
                <View style={s.inputIconWrap}>
                  <Mail size={18} color={BRAND_INK} strokeWidth={2} />
                </View>
                <TextInput
                  ref={emailRef}
                  style={s.input}
                  placeholder="seu@email.com"
                  placeholderTextColor={PLACEHOLDER_COLOR}
                  selectionColor={BRAND_INK}
                  multiline={false}
                  numberOfLines={1}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (error) setError('');
                  }}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  editable={!loading}
                  accessibilityLabel="E-mail"
                />
              </View>
            </View>
          ) : null}

          <View style={s.fieldBlock}>
            <Text style={s.label}>Senha</Text>
            <View
              style={[
                s.inputPill,
                focusedField === 'password' && s.inputPillFocused,
                !!error && password.length > 0 && password.length < 8 && s.inputPillError,
              ]}
            >
              <View style={s.inputIconWrap}>
                <Lock size={18} color={BRAND_INK} strokeWidth={2} />
              </View>
              <TextInput
                ref={passwordRef}
                style={s.input}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor={PLACEHOLDER_COLOR}
                selectionColor={BRAND_INK}
                multiline={false}
                numberOfLines={1}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (error) setError('');
                }}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={handleRegister}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                editable={!loading}
                accessibilityLabel="Senha"
              />
              <ScalePressable
                variant="small"
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                style={s.eyeBtn}
              >
                {showPassword ? (
                  <EyeOff size={18} color={MUTED_GREEN} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={MUTED_GREEN} strokeWidth={2} />
                )}
              </ScalePressable>
            </View>
          </View>

          {error ? (
            <AlertBanner variant="error" message={error} style={s.errorBanner} />
          ) : null}

          <ScalePressable
            style={[s.submitBtn, loading && s.submitBtnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={s.submitBtnText}>Criar conta</Text>
            )}
          </ScalePressable>

          <View style={s.footer}>
            <Text style={s.footerText}>Já tem conta?</Text>
            <ScalePressable
              onPress={handleSwitchToLogin}
              disabled={loading}
            >
              <Text style={s.footerLink}>Entrar</Text>
            </ScalePressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  kav: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  col: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: BRAND_INK,
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: MUTED_GREEN,
  },
  emailChip: {
    marginTop: 24,
    height: 60,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: '#F7F8F7',
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emailChipText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: BRAND_INK,
    includeFontPadding: false,
  },
  changeText: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    color: BRAND_INK,
    includeFontPadding: false,
  },
  fieldBlock: {
    marginTop: 20,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: MUTED_GREEN,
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
    borderColor: BORDER_COLOR,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  inputPillFocused: {
    borderColor: BRAND_INK,
  },
  inputPillError: {
    borderColor: C.red,
  },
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
    color: BRAND_INK,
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
  errorBanner: {
    marginTop: 18,
  },
  submitBtn: {
    marginTop: 26,
    height: 60,
    borderRadius: 999,
    backgroundColor: BRAND_INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.72,
  },
  submitBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  footer: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: MUTED_GREEN,
    includeFontPadding: false,
  },
  footerLink: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: BRAND_INK,
    includeFontPadding: false,
  },
});
