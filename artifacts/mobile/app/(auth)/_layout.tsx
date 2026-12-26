import { Stack } from 'expo-router';
import { AuthDraftProvider } from '@/contexts/AuthDraftContext';
import { palette as C } from '@/constants/theme';

export default function AuthLayout() {
  return (
    <AuthDraftProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack>
    </AuthDraftProvider>
  );
}
