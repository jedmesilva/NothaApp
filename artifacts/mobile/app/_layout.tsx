import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, ActivityIndicator, Easing, Platform } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DefaultTheme, DarkTheme, ParamListBase, StackNavigationState, ThemeProvider } from '@react-navigation/native';
import {
  createStackNavigator,
  CardStyleInterpolators,
  type StackNavigationOptions,
  type StackNavigationEventMap,
  type StackCardStyleInterpolator,
} from '@react-navigation/stack';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AreaProvider } from '@/contexts/AreaContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { ThemeModeProvider, useTheme } from '@/contexts/ThemeContext';
import type { ToastState } from '@/contexts/ToastContext';
import GlobalToast from '@/components/GlobalToast';
import GlobalOfertaOverlay from '@/components/GlobalOfertaOverlay';
import { OfertaOverlayProvider } from '@/contexts/OfertaOverlayContext';
import { AdjustedAmountsProvider } from '@/contexts/AdjustedAmountsContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { withLayoutContext } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

// JS Stack via withLayoutContext garante transições sincronizadas (entrada e saída
// ao mesmo tempo em 60fps no driver nativo), evitando o bug do react-native-screens
// no Android Fabric em que a tela some antes da próxima entrar ao voltar.
const { Navigator } = createStackNavigator();
const Stack = withLayoutContext<
  StackNavigationOptions,
  typeof Navigator,
  StackNavigationState<ParamListBase>,
  StackNavigationEventMap
>(Navigator);

const transitionSpec: StackNavigationOptions['transitionSpec'] = {
  open: {
    animation: 'timing',
    config: { duration: 260, easing: Easing.out(Easing.cubic) },
  },
  close: {
    animation: 'timing',
    config: { duration: 230, easing: Easing.out(Easing.cubic) },
  },
};

// Menu entra e sai pela esquerda; enquanto o menu entra pela esquerda, a tela anterior
// recua suavemente para a direita. Sem multiplicar por `inverted` para evitar dupla
// inversão quando `gestureDirection` é `'horizontal-inverted'`.
const slideFromLeftInterpolator: StackCardStyleInterpolator = ({
  current,
  next,
  layouts: { screen },
}) => {
  const translateFocused = current.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-screen.width, 0],
    extrapolate: 'clamp',
  });
  const translateUnfocused = next
    ? next.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, screen.width * 0.3],
        extrapolate: 'clamp',
      })
    : 0;
  const overlayOpacity = current.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.06],
    extrapolate: 'clamp',
  });

  return {
    cardStyle: {
      transform: [
        { translateX: translateFocused },
        { translateX: translateUnfocused },
      ],
    },
    overlayStyle: { opacity: overlayOpacity },
  };
};

const fromRightOptions: StackNavigationOptions = {
  animation: 'slide_from_right',
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  gestureDirection: 'horizontal',
  gestureEnabled: true,
};

const fromLeftOptions: StackNavigationOptions = {
  animation: 'slide_from_left',
  cardStyleInterpolator: slideFromLeftInterpolator,
  gestureDirection: 'horizontal-inverted',
  gestureEnabled: true,
};

const fromBottomOptions: StackNavigationOptions = {
  animation: 'slide_from_bottom',
  cardStyleInterpolator: CardStyleInterpolators.forVerticalIOS,
  gestureDirection: 'vertical',
  gestureEnabled: true,
};

const fadeOptions: StackNavigationOptions = {
  animation: 'fade',
  cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter,
  gestureEnabled: false,
};

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RootLayoutNav({ fontsReady }: { fontsReady: boolean }) {
  const { user, loading } = useAuth();
  const { colors: C, isDark } = useTheme();
  const prevUserIdRef = useRef<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const handleToast = useCallback((t: ToastState) => setToast(t), []);

  const navTheme = React.useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      colors: {
        ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
        background: C.bg,
        card: C.bg,
        text: C.ink,
        border: C.line,
        primary: C.ctaBg,
      },
    }),
    [isDark, C.bg, C.ink, C.line, C.ctaBg],
  );

  const { isInvestorActive } = useIsInvestorActive();

  // Registra token de push para ofertas somente quando o usuário estiver com o modo investimento ativo
  usePushNotifications(!!user, isInvestorActive);

  // Limpa cache de dados quando usuário sai ou troca de conta
  useEffect(() => {
    const nextId = user?.id ?? null;
    if (prevUserIdRef.current !== null && prevUserIdRef.current !== nextId) {
      queryClient.clear();
    }
    prevUserIdRef.current = nextId;
  }, [user?.id]);

  // Só esconde a splash quando fontes e sessão estiverem prontas (evita flash de tela errada)
  useEffect(() => {
    if (fontsReady && !loading) {
      SplashScreen.hideAsync();
    }
  }, [fontsReady, loading]);

  if (!fontsReady || loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator color={C.ink} />
      </View>
    );
  }

  return (
    <ToastProvider onToast={handleToast}>
      <AdjustedAmountsProvider>
        <OfertaOverlayProvider>
          <AreaProvider>
            <View style={{ flex: 1, backgroundColor: C.bg }}>
              <StatusBar style={isDark ? 'light' : 'dark'} />
              <ThemeProvider value={navTheme}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    transitionSpec,
                    cardShadowEnabled: false,
                    cardOverlayEnabled: true,
                    detachPreviousScreen: false,
                    freezeOnBlur: false,
                    cardStyle: { backgroundColor: C.bg },
                    ...fromRightOptions,
                  }}
                >
                  <Stack.Protected guard={!user}>
                    <Stack.Screen name="(auth)" options={{ headerShown: false, ...fadeOptions }} />
                  </Stack.Protected>

                  <Stack.Protected guard={!!user}>
                    <Stack.Screen name="(tabs)"                options={{ headerShown: false, ...fadeOptions }} />

                    {/* Menu: abre e fecha pela esquerda (mesmo lado do avatar) */}
                    <Stack.Screen name="menu"                  options={{ headerShown: false, ...fromLeftOptions }} />

                    {/* Notificações e navegação interna: abrem pela direita */}
                    <Stack.Screen name="notificacoes"          options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="configuracoes"         options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="perfil"                options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="dados-pessoais"        options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="editar-dados-pessoais" options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="endereco"              options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="seguranca"             options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="ajuda"                 options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="emprestimo-detalhe"    options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="emprestimo-ajuda"      options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="emprestimo-atividades" options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="ativo-detalhe"         options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="ativo-atividades"      options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="oferta-detalhe"        options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="oferta-atividades"     options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="conta"                 options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="novo-emprestimo"       options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="aceite-contrato"       options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="contrato-leitura"      options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="saque-pix"             options={{ headerShown: false, ...fromRightOptions }} />
                    <Stack.Screen name="saque-confirmacao"     options={{ headerShown: false, ...fromRightOptions }} />

                    {/* Fluxos de ação/entrada: sobem de baixo */}
                    <Stack.Screen name="depositar"             options={{ headerShown: false, ...fromBottomOptions }} />
                    <Stack.Screen name="saque-valor"           options={{ headerShown: false, ...fromBottomOptions }} />

                    {/* Comprovante final: transição suave */}
                    <Stack.Screen name="saque-comprovante"     options={{ headerShown: false, ...fadeOptions }} />
                  </Stack.Protected>

                  {/* Redefinição de senha acessível via link/SMS estando logado ou não */}
                  <Stack.Screen name="reset-password"        options={{ headerShown: false, ...fromRightOptions }} />
                </Stack>
              </ThemeProvider>

              <GlobalToast toast={toast} onClose={() => setToast(null)} />
              {!!user && <GlobalOfertaOverlay />}
            </View>
          </AreaProvider>
        </OfertaOverlayProvider>
      </AdjustedAmountsProvider>
    </ToastProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const fontsReady = fontsLoaded || !!fontError;

  // Garante no web que nenhum input/placeholder quebre linha e sempre trunque com reticências
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'notha-input-placeholder-ellipsis';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      input {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      input::placeholder {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `;
    document.head.appendChild(style);
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <SettingsProvider>
                <ThemeModeProvider>
                  <AuthProvider>
                    <RootLayoutNav fontsReady={fontsReady} />
                  </AuthProvider>
                </ThemeModeProvider>
              </SettingsProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
