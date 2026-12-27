import React from 'react';
import { Easing } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  ParamListBase,
  StackNavigationState,
  ThemeProvider,
} from '@react-navigation/native';
import {
  createStackNavigator,
  CardStyleInterpolators,
  type StackNavigationOptions,
  type StackNavigationEventMap,
} from '@react-navigation/stack';
import { withLayoutContext } from 'expo-router';
import { AuthDraftProvider } from '@/contexts/AuthDraftContext';
import { useTheme } from '@/contexts/ThemeContext';

const { Navigator } = createStackNavigator();
const AuthStack = withLayoutContext<
  StackNavigationOptions,
  typeof Navigator,
  StackNavigationState<ParamListBase>,
  StackNavigationEventMap
>(Navigator);

const transitionSpec: StackNavigationOptions['transitionSpec'] = {
  open: {
    animation: 'timing',
    config: { duration: 250, easing: Easing.out(Easing.cubic) },
  },
  close: {
    animation: 'timing',
    config: { duration: 220, easing: Easing.out(Easing.cubic) },
  },
};

export default function AuthLayout() {
  const { colors: C, isDark } = useTheme();
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const authNavTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: C.bg,
      card: C.bg,
    },
  };

  return (
    <AuthDraftProvider>
      <ThemeProvider value={authNavTheme}>
        <AuthStack
          initialRouteName="login"
          screenOptions={{
            headerShown: false,
            transitionSpec,
            cardShadowEnabled: false,
            cardOverlayEnabled: true,
            detachPreviousScreen: false,
            freezeOnBlur: false,
            gestureEnabled: true,
            gestureDirection: 'horizontal',
            cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
            cardStyle: { backgroundColor: C.bg },
          }}
        >
          <AuthStack.Screen name="login" options={{ gestureEnabled: false }} />
          <AuthStack.Screen name="phone" />
          <AuthStack.Screen name="password" />
          <AuthStack.Screen name="register" />
          <AuthStack.Screen name="forgot-password" />
        </AuthStack>
      </ThemeProvider>
    </AuthDraftProvider>
  );
}
