import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthDraft } from '@/contexts/AuthDraftContext';
import { palette as C, fonts, fontSize, spacing } from '@/constants/theme';
import {
  LightCard, TextField, PasswordField, DarkButton, AlertBanner, BodyText,
} from '@/components/ds';

export default function RegisterScreen() {
  const { register } = useAuth();
  const { name, email, password, setName, setEmail, setPassword, resetDraft } = useAuthDraft();
  const insets = useSafeAreaInsets();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      resetDraft();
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
            <BodyText size={fontSize.md}>Crie sua conta</BodyText>
          </View>

          {/* Formulário */}
          <LightCard style={s.card}>
            <TextField
              label="Nome completo"
              placeholder="Seu nome"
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

            <TextField
              ref={emailRef}
              label="E-mail"
              placeholder="seu@email.com"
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
              containerStyle={s.fieldGap}
            />

            <PasswordField
              ref={passwordRef}
              label="Senha"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!loading}
              returnKeyType="done"
              submitBehavior="blurAndSubmit"
              onSubmitEditing={handleRegister}
              containerStyle={s.fieldGap}
            />

            {error ? (
              <AlertBanner variant="error" message={error} style={s.errorBanner} />
            ) : null}

            <DarkButton
              label="Criar conta"
              onPress={handleRegister}
              loading={loading}
              style={s.submitBtn}
            />
          </LightCard>

          {/* Rodapé */}
          <View style={s.footer}>
            <BodyText size={fontSize['sm+']}>Já tem conta?</BodyText>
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

  card:        { marginHorizontal: 0, marginBottom: 0, padding: spacing[5] },
  fieldGap:    { marginTop: spacing[4] },
  errorBanner: { marginTop: spacing[4] },
  submitBtn:   { marginTop: spacing[5] },

  footer:     { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: spacing[6] },
  footerLink: { fontFamily: fonts.bold, fontSize: fontSize['sm+'], color: C.ink, includeFontPadding: false },
});
