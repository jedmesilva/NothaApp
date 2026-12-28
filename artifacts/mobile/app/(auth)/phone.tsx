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
import { TelefoneIcon } from '@/components/icons/NothaIcons';
import { useAuthDraft } from '@/contexts/AuthDraftContext';
import { apiFetch } from '@/lib/apiClient';
import { formatPhoneBR, isValidPhoneBR, normalizePhoneBR } from '@/lib/phone';
import { AlertBanner, BackButton } from '@/components/ds';
import { fonts, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

export default function PhoneLoginScreen() {
  const { colors: C, isDark } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { phone, setPhone, setAuthMethod } = useAuthDraft();

  const phoneRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      phoneRef.current?.focus();
    }, 260);
    return () => clearTimeout(timer);
  }, []);

  const formattedPhone = formatPhoneBR(phone);

  const handleContinue = async () => {
    if (checking) return;

    const digits = normalizePhoneBR(phone);
    if (!digits) {
      setError('Digite seu telefone com DDD para continuar.');
      phoneRef.current?.focus();
      return;
    }

    if (!isValidPhoneBR(digits)) {
      setError('Digite um telefone brasileiro válido com DDD.');
      phoneRef.current?.focus();
      return;
    }

    phoneRef.current?.blur();
    Keyboard.dismiss();
    setError('');
    setPhone(formatPhoneBR(digits));
    setAuthMethod('phone');
    setChecking(true);

    try {
      const res = await apiFetch<{ exists: boolean }>('/api/auth/check-phone', {
        method: 'POST',
        body: JSON.stringify({ phone: digits }),
      });

      if (res.exists) {
        router.push('/(auth)/password');
      } else {
        router.push('/(auth)/register');
      }
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message
          : 'Não foi possível verificar o telefone agora. Tente novamente.';
      setError(msg);
    } finally {
      setChecking(false);
    }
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
            <BackButton color={C.ink} />
          </View>

          <Text style={s.title}>Qual é o seu telefone?</Text>
          <Text style={s.subtitle}>
            Digite seu número com DDD para entrar ou criar sua conta.
          </Text>

          <View style={s.fieldBlock}>
            <Text style={s.label}>Telefone com DDD</Text>
            <View
              style={[
                s.inputPill,
                focused && s.inputPillFocused,
                !!error && s.inputPillError,
              ]}
            >
              <View style={s.inputIconWrap}>
                <TelefoneIcon size={18} color={C.ink} strokeWidth={2} />
              </View>
              <TextInput
                ref={phoneRef}
                style={s.input}
                placeholder="(11) 99999-9999"
                placeholderTextColor={C.inkFaint}
                selectionColor={C.ink}
                multiline={false}
                numberOfLines={1}
                value={formattedPhone}
                onChangeText={(text) => {
                  setPhone(formatPhoneBR(text));
                  if (error) setError('');
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={handleContinue}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="go"
                editable={!checking}
                maxLength={15}
                accessibilityLabel="Telefone com DDD"
              />
            </View>
            <Text style={s.helper}>
              A confirmação do número por SMS estará disponível em breve.
            </Text>
          </View>

          {error ? <AlertBanner variant="error" message={error} style={s.errorBanner} /> : null}

          <View collapsable={false} style={s.submitWrap}>
            <Pressable
              style={({ pressed }) => [
                s.submitBtn,
                pressed && !checking && s.btnPressed,
                checking && s.submitBtnDisabled,
              ]}
              onPress={handleContinue}
              disabled={checking}
              accessibilityRole="button"
            >
              {checking ? (
                <ActivityIndicator size="small" color={C.ctaText} />
              ) : (
                <Text style={s.submitBtnText}>Continuar</Text>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  kav: {
    flex: 1,
    backgroundColor: C.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: C.bg,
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
    color: C.ink,
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: C.inkSoft,
  },
  fieldBlock: {
    marginTop: 24,
  },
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
  inputPillFocused: {
    borderColor: C.focus,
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
    color: C.ink,
    paddingVertical: 0,
    margin: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    outlineWidth: 0,
  } as any,
  helper: {
    marginTop: 10,
    paddingLeft: 4,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: C.inkSoft,
  },
  errorBanner: {
    marginTop: 18,
  },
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
  btnPressed: {
    opacity: 0.86,
  },
  submitBtnDisabled: {
    opacity: 0.72,
  },
  submitBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: C.ctaText,
    includeFontPadding: false,
  },
});
