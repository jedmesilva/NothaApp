import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { palette as C, fonts, fontSize, radii, spacing, shadows } from '@/constants/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const insets = useSafeAreaInsets();
  const emailRef    = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [name,         setName]         = useState('');
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error,        setError]        = useState('');
  const [loading,      setLoading]      = useState(false);

  const handleRegister = async () => {
    if (loading) return;
    if (!name.trim() || !email.trim() || !password) {
      setError('Preencha todos os campos.');
      return;
    }
    if (password.length < 8) {
      setError('A senha deve ter ao menos 8 caracteres.');
      return;
    }
    Keyboard.dismiss();
    setError('');
    setLoading(true);
    try {
      await register(name.trim(), email.trim().toLowerCase(), password);
    } catch (e: any) {
      setError(e.message ?? 'Erro ao criar conta. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.kav}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={s.screen}
        contentContainerStyle={[
          s.content,
          {
            paddingTop: Math.max(insets.top, 16) + 28,
            paddingBottom: Math.max(insets.bottom, 16) + 32,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.inner}>
          {/* Marca */}
          <View style={s.brand}>
            <Text style={s.brandName}>notha</Text>
            <Text style={s.brandSub}>Crie sua conta</Text>
          </View>

          {/* Formulário */}
          <View style={s.card}>
            <Text style={s.label}>Nome completo</Text>
            <TextInput
              style={s.input}
              placeholder="Seu nome"
              placeholderTextColor={C.inkFaint}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="name"
              textContentType="name"
              editable={!loading}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />

            <Text style={[s.label, { marginTop: spacing[4] }]}>E-mail</Text>
            <TextInput
              ref={emailRef}
              style={s.input}
              placeholder="seu@email.com"
              placeholderTextColor={C.inkFaint}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              editable={!loading}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <Text style={[s.label, { marginTop: spacing[4] }]}>Senha</Text>
            <View style={s.passwordWrap}>
              <TextInput
                ref={passwordRef}
                style={s.passwordInput}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor={C.inkFaint}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!loading}
                returnKeyType="done"
                submitBehavior="blurAndSubmit"
                onSubmitEditing={handleRegister}
              />
              <TouchableOpacity
                style={s.eyeBtn}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={C.inkSoft} />
              </TouchableOpacity>
            </View>

            {error ? <Text style={s.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[s.btn, loading && s.btnDisabled]}
              onPress={handleRegister}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.btnText}>Criar conta</Text>
              }
            </TouchableOpacity>
          </View>

          {/* Rodapé */}
          <View style={s.footer}>
            <Text style={s.footerText}>Já tem conta?</Text>
            <TouchableOpacity onPress={() => router.replace('/(auth)/login')} activeOpacity={0.7}>
              <Text style={s.footerLink}>Entrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  kav:     { flex: 1, backgroundColor: C.bg },
  screen:  { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: spacing[5], flexGrow: 1, justifyContent: 'center' },
  inner:   { width: '100%', maxWidth: 440, alignSelf: 'center' },

  brand:     { marginBottom: spacing[8] },
  brandName: { fontFamily: fonts.display, fontSize: 36, color: C.ink, letterSpacing: -1, marginBottom: 6, includeFontPadding: false },
  brandSub:  { fontFamily: fonts.regular, fontSize: fontSize.md, color: C.inkSoft, includeFontPadding: false },

  card:  { backgroundColor: C.card, borderRadius: radii.cardLg, padding: spacing[5], ...shadows.subtle },
  label: { fontFamily: fonts.semibold, fontSize: fontSize.sm, color: C.inkFaint, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.3, includeFontPadding: false },

  input: {
    backgroundColor: C.bg,
    borderRadius: radii.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: 14,
    fontSize: fontSize.base,
    fontFamily: fonts.regular,
    color: C.ink,
    minHeight: 48,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bg,
    borderRadius: radii.lg,
    minHeight: 48,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: spacing[4],
    paddingVertical: 14,
    fontSize: fontSize.base,
    fontFamily: fonts.regular,
    color: C.ink,
  },
  eyeBtn: {
    paddingHorizontal: spacing[3],
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorText: {
    marginTop: spacing[3],
    fontFamily: fonts.regular,
    fontSize: fontSize['sm+'],
    color: C.red,
  },

  btn:         { marginTop: spacing[5], backgroundColor: C.dark, borderRadius: radii.lg, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  btnDisabled: { opacity: 0.6 },
  btnText:     { fontFamily: fonts.bold, fontSize: fontSize['base+'], color: '#fff', includeFontPadding: false },

  footer:     { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: spacing[6] },
  footerText: { fontFamily: fonts.regular, fontSize: fontSize['sm+'], color: C.inkSoft },
  footerLink: { fontFamily: fonts.bold, fontSize: fontSize['sm+'], color: C.ink },
});
