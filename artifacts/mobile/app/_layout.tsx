import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AreaProvider } from '@/contexts/AreaContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import type { ToastState } from '@/contexts/ToastContext';
import GlobalToast from '@/components/GlobalToast';
import GlobalOfertaOverlay from '@/components/GlobalOfertaOverlay';
import { OfertaOverlayProvider } from '@/contexts/OfertaOverlayContext';
import { AdjustedAmountsProvider } from '@/contexts/AdjustedAmountsContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { palette as C } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav({ fontsReady }: { fontsReady: boolean }) {
  const { user, loading } = useAuth();
  const prevUserIdRef = useRef<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const handleToast = useCallback((t: ToastState) => setToast(t), []);

  // Registra token de push assim que o usuário estiver autenticado
  usePushNotifications(!!user);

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
        <StatusBar style="dark" />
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
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  headerBackTitle: 'Back',
                  animation: 'slide_from_right',
                  animationDuration: 240,
                  gestureEnabled: true,
                  contentStyle: { backgroundColor: C.bg },
                }}
              >
                <Stack.Protected guard={!user}>
                  <Stack.Screen name="(auth)" options={{ headerShown: false, animation: 'fade' }} />
                </Stack.Protected>

                <Stack.Protected guard={!!user}>
                  <Stack.Screen name="(tabs)"                options={{ headerShown: false, animation: 'fade' }} />

                  {/* Menu: abre e fecha pela esquerda (mesmo lado do avatar) */}
                  <Stack.Screen name="menu"                  options={{ headerShown: false, animation: 'slide_from_left' }} />

                  {/* Notificações e navegação interna: abrem pela direita */}
                  <Stack.Screen name="notificacoes"          options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="perfil"                options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="dados-pessoais"        options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="editar-dados-pessoais" options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="endereco"              options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="seguranca"             options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="emprestimos"           options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="emprestimo-detalhe"    options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="emprestimo-ajuda"      options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="emprestimo-atividades" options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="ativos"                options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="ativo-detalhe"         options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="ativo-atividades"      options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="oferta-detalhe"        options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="oferta-atividades"     options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="conta"                 options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="aceite-contrato"       options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="contrato-leitura"      options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="saque-pix"             options={{ headerShown: false, animation: 'slide_from_right' }} />
                  <Stack.Screen name="saque-confirmacao"     options={{ headerShown: false, animation: 'slide_from_right' }} />

                  {/* Fluxos de ação/entrada: sobem de baixo */}
                  <Stack.Screen name="novo-emprestimo"       options={{ headerShown: false, animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="depositar"             options={{ headerShown: false, animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="saque-valor"           options={{ headerShown: false, animation: 'slide_from_bottom' }} />

                  {/* Comprovante final: transição suave */}
                  <Stack.Screen name="saque-comprovante"     options={{ headerShown: false, animation: 'fade' }} />
                </Stack.Protected>
              </Stack>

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
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  const fontsReady = fontsLoaded || !!fontError;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
            <KeyboardProvider>
              <AuthProvider>
                <RootLayoutNav fontsReady={fontsReady} />
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
