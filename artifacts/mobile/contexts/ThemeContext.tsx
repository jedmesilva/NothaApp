import React, { createContext, useContext, useMemo, useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { lightPalette, darkPalette, type AppPalette } from '@/constants/theme';
import { useSettings, type ThemePreference } from '@/contexts/SettingsContext';

interface ThemeContextValue {
  colors: AppPalette;
  isDark: boolean;
  resolvedScheme: 'light' | 'dark';
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightPalette,
  isDark: false,
  resolvedScheme: 'light',
  preference: 'light',
  setPreference: () => {},
});

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  const { settings, setThemePreference } = useSettings();
  const systemScheme = useColorScheme();

  const resolvedScheme: 'light' | 'dark' =
    settings.themePreference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themePreference;

  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? darkPalette : lightPalette;

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        document.documentElement.style.backgroundColor = colors.bg;
        document.documentElement.style.colorScheme = resolvedScheme;
        if (document.body) {
          document.body.style.backgroundColor = colors.bg;
        }
      }
      return;
    }
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg, resolvedScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors,
      isDark,
      resolvedScheme,
      preference: settings.themePreference,
      setPreference: setThemePreference,
    }),
    [colors, isDark, resolvedScheme, settings.themePreference, setThemePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Memoizes a module-level StyleSheet factory against the active theme palette.
 * Define `const makeStyles = (C: AppPalette) => StyleSheet.create({...})` at
 * module scope so StyleSheet.create only re-runs when the theme switches.
 */
export function useThemedStyles<T>(factory: (C: AppPalette) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
