import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { EmailIcon, FecharIcon, SetaDireitaIcon, TelefoneIcon } from '@/components/icons/NothaIcons';
import { useAuthDraft } from '@/contexts/AuthDraftContext';
import { useToast } from '@/contexts/ToastContext';
import { apiFetch } from '@/lib/apiClient';
import { ModalSheet, ScalePressable } from '@/components/ds';
import { fonts, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

const AUTH_LOGO = require('@/assets/images/auth-logo.png');
const AUTH_ART = require('@/assets/images/auth-art.jpg');

function GoogleIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.700 1.2 9.200 3.600l6.850-6.850C35.900 2.4 30.500 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"
      />
      <Path
        fill="#4285F4"
        d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"
      />
      <Path
        fill="#FBBC05"
        d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24s.920 7.540 2.560 10.780l7.970-6.190z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"
      />
    </Svg>
  );
}

export default function LoginScreen() {
  const { colors: C, isDark } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { email, setEmail, setAuthMethod } = useAuthDraft();
  const { showToast } = useToast();
  const emailRef = useRef<TextInput>(null);

  const [focused, setFocused] = useState(false);
  const [checking, setChecking] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [legalDoc, setLegalDoc] = useState<'termos' | 'privacidade' | null>(null);

  const trimmedEmail = email.trim().toLowerCase();
  const hasEmail = trimmedEmail.length > 0;
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

  const handleGoogle = () => {
    Keyboard.dismiss();
    showToast({
      title: 'Em breve',
      subtitle: 'O acesso com conta Google estará disponível em breve.',
    });
  };

  const handlePhone = () => {
    emailRef.current?.blur();
    Keyboard.dismiss();
    setAuthMethod('phone');
    router.push('/(auth)/phone' as any);
  };

  const handleEmailContinue = async () => {
    if (checking) return;

    if (!trimmedEmail) {
      setEmailError('Digite seu e-mail para continuar.');
      emailRef.current?.focus();
      return;
    }

    if (!isValidEmail) {
      setEmailError('Digite um e-mail válido.');
      emailRef.current?.focus();
      return;
    }

    Keyboard.dismiss();
    setEmailError('');
    setEmail(trimmedEmail);
    setAuthMethod('email');
    setChecking(true);

    try {
      const res = await apiFetch<{ exists: boolean }>('/api/auth/check-email', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail }),
      });

      if (res.exists) {
        router.push('/(auth)/password');
      } else {
        router.push('/(auth)/register');
      }
    } catch {
      // Caso a verificação falhe offline/temporariamente, segue para a tela de senha
      router.push('/(auth)/password');
    } finally {
      setChecking(false);
    }
  };

  const topPad = (Platform.OS === 'web' ? 20 : insets.top) + 18;
  const botPad = Math.max(insets.bottom, 16) + 12;
  const compactWidth = width < 360;
  const centerVertically = Platform.OS === 'web' && height >= 900;

  return (
    <KeyboardAvoidingView
      style={s.kav}
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        style={s.screen}
        contentContainerStyle={[
          s.content,
          { paddingTop: topPad, paddingBottom: botPad },
          centerVertically && s.contentCentered,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.col}>
          <Image
            source={AUTH_LOGO}
            style={[s.logo, isDark && { tintColor: '#FFFFFF' }]}
            resizeMode="contain"
            accessibilityLabel="Notha"
          />

          <View style={s.arteWrap}>
            <Image
              source={AUTH_ART}
              style={s.arte}
              resizeMode="cover"
              accessibilityLabel="Pessoa atravessando uma corda segurada por duas mãos diante do sol"
            />
          </View>

          <Text style={[s.slogan, compactWidth && s.sloganCompact]}>{'Dinheiro para\nir além'}</Text>

          <ScalePressable
            style={s.googleBtn}
            onPress={handleGoogle}
            accessibilityRole="button"
          >
            <GoogleIcon />
            <Text style={s.googleBtnText}>Continuar com Google</Text>
          </ScalePressable>

          <View style={s.ouRow}>
            <View style={s.ouLine} />
            <Text style={s.ouText}>Ou</Text>
            <View style={s.ouLine} />
          </View>

          <View
            style={[
              s.emailWrap,
              focused && s.emailWrapFocused,
              !!emailError && s.emailWrapError,
            ]}
          >
            <View style={s.inputIconWrap}>
              <EmailIcon size={19} color={C.ink} strokeWidth={2} />
            </View>
            <TextInput
              ref={emailRef}
              style={s.emailInput}
              placeholder="Digite seu e-mail"
              placeholderTextColor={C.inkFaint}
              selectionColor={C.ink}
              multiline={false}
              numberOfLines={1}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError('');
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={handleEmailContinue}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="go"
              editable={!checking}
              accessibilityLabel="E-mail"
            />
            <ScalePressable
              variant="small"
              style={[s.sendBtn, !hasEmail && !checking && s.sendBtnDisabled]}
              onPress={handleEmailContinue}
              disabled={checking || !hasEmail}
              accessibilityRole="button"
              accessibilityState={{ disabled: checking || !hasEmail }}
              accessibilityLabel="Continuar com e-mail"
            >
              {checking ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <SetaDireitaIcon
                  size={21}
                  color={hasEmail ? '#FFFFFF' : C.inkFaint}
                  strokeWidth={2}
                />
              )}
            </ScalePressable>
          </View>

          {emailError ? <Text style={s.errorText}>{emailError}</Text> : null}

          <ScalePressable
            style={s.phoneBtn}
            onPress={handlePhone}
            accessibilityRole="button"
          >
            <TelefoneIcon size={18} color={C.ink} strokeWidth={2} />
            <Text style={s.phoneBtnText}>Continuar com telefone</Text>
          </ScalePressable>

          <Text style={s.termos}>
            Ao continuar, você aceita os{' '}
            <Text style={s.termosLink} onPress={() => setLegalDoc('termos')}>
              Termos
            </Text>{' '}
            e a{'\n'}
            <Text style={s.termosLink} onPress={() => setLegalDoc('privacidade')}>
              Política de privacidade
            </Text>
            .
          </Text>
        </View>
      </ScrollView>

      <ModalSheet
        visible={legalDoc !== null}
        onClose={() => setLegalDoc(null)}
        bgColor={C.cardElevated}
      >
        <View style={s.sheetHeader}>
          <Text style={s.sheetTitle}>
            {legalDoc === 'termos' ? 'Termos de uso' : 'Política de privacidade'}
          </Text>
          <ScalePressable
            variant="small"
            onPress={() => setLegalDoc(null)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Fechar"
          >
            <FecharIcon size={20} color={C.ink} strokeWidth={2} />
          </ScalePressable>
        </View>
        <Text style={s.sheetBody}>
          {legalDoc === 'termos'
            ? 'Ao criar ou acessar sua conta na Notha, você concorda em utilizar a plataforma de forma responsável, fornecendo informações verdadeiras e mantendo seus dados de acesso em segurança. Todas as operações de crédito e investimento seguem as condições exibidas antes da confirmação.'
            : 'A Notha coleta apenas os dados necessários para autenticação, verificação de identidade e operação da sua conta. Suas informações são protegidas e nunca são compartilhadas sem base legal ou sua autorização.'}
        </Text>
      </ModalSheet>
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
  contentCentered: {
    justifyContent: 'center',
  },
  col: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  logo: {
    width: 108,
    height: 27,
    alignSelf: 'flex-start',
  },
  arteWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 32,
    marginTop: 22,
    overflow: 'hidden',
    backgroundColor: C.card,
  },
  arte: {
    width: '100%',
    height: '100%',
  },
  slogan: {
    marginTop: 24,
    fontFamily: fonts.semibold,
    fontSize: 38,
    lineHeight: 45,
    letterSpacing: -1,
    color: C.ink,
    includeFontPadding: false,
  },
  sloganCompact: {
    fontSize: 33,
    lineHeight: 39,
  },
  googleBtn: {
    marginTop: 26,
    height: 60,
    borderRadius: 999,
    backgroundColor: C.isDark ? '#FFFFFF' : '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  googleBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: C.isDark ? '#0E1712' : '#FFFFFF',
    includeFontPadding: false,
  },
  ouRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginVertical: 18,
  },
  ouLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.line,
  },
  ouText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  emailWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 60,
    paddingLeft: 20,
    paddingRight: 6,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 999,
    backgroundColor: C.inputBg,
  },
  emailWrapFocused: {
    borderColor: C.focus,
  },
  emailWrapError: {
    borderColor: C.red,
  },
  inputIconWrap: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emailInput: {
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
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: C.ctaBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendBtnDisabled: {
    backgroundColor: C.isDark ? C.line : C.chipMuted,
  },
  errorText: {
    marginTop: 6,
    paddingLeft: 20,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: C.red,
  },
  phoneBtn: {
    marginTop: 12,
    height: 60,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 999,
    backgroundColor: C.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  phoneBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 16.5,
    color: C.ink,
    includeFontPadding: false,
  },
  termos: {
    marginTop: 24,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: C.inkSoft,
  },
  termosLink: {
    fontFamily: fonts.medium,
    color: C.ink,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: C.ink,
  },
  sheetBody: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: C.inkSoft,
  },
});
