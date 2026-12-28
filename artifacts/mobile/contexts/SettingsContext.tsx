import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'system' | 'dark';
export type LastVisitedArea = 'saldo' | 'credito' | 'investir';
export type DefaultStartArea = LastVisitedArea | 'ultima';

export interface NotificationSettings {
  vencimentos: boolean;
  ofertas: boolean;
  movimentacoes: boolean;
  novidades: boolean;
}

export interface AppSettings {
  themePreference: ThemePreference;
  defaultStartArea: DefaultStartArea;
  hideValuesOnLaunch: boolean;
  notifications: NotificationSettings;
}

const STORAGE_KEY = 'notha:settings:v1';
const LAST_AREA_KEY = 'notha:lastArea:v1';

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'light',
  defaultStartArea: 'credito',
  hideValuesOnLaunch: false,
  notifications: {
    vencimentos: true,
    ofertas: true,
    movimentacoes: true,
    novidades: true,
  },
};

interface SettingsContextValue {
  settings: AppSettings;
  lastArea: LastVisitedArea;
  hydrated: boolean;
  setThemePreference: (pref: ThemePreference) => void;
  setDefaultStartArea: (area: DefaultStartArea) => void;
  setHideValuesOnLaunch: (hide: boolean) => void;
  setNotificationSetting: (key: keyof NotificationSettings, value: boolean) => void;
  saveLastArea: (area: LastVisitedArea) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function mergeSettings(raw: Partial<AppSettings> | null): AppSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS;
  const themePreference: ThemePreference =
    raw.themePreference === 'dark' || raw.themePreference === 'system' || raw.themePreference === 'light'
      ? raw.themePreference
      : DEFAULT_SETTINGS.themePreference;
  const defaultStartArea: DefaultStartArea =
    raw.defaultStartArea === 'saldo' ||
    raw.defaultStartArea === 'investir' ||
    raw.defaultStartArea === 'ultima' ||
    raw.defaultStartArea === 'credito'
      ? raw.defaultStartArea
      : DEFAULT_SETTINGS.defaultStartArea;
  const hideValuesOnLaunch = typeof raw.hideValuesOnLaunch === 'boolean'
    ? raw.hideValuesOnLaunch
    : DEFAULT_SETTINGS.hideValuesOnLaunch;
  const rawNotif = raw.notifications ?? ({} as Partial<NotificationSettings>);
  return {
    themePreference,
    defaultStartArea,
    hideValuesOnLaunch,
    notifications: {
      vencimentos: typeof rawNotif.vencimentos === 'boolean' ? rawNotif.vencimentos : true,
      ofertas: typeof rawNotif.ofertas === 'boolean' ? rawNotif.ofertas : true,
      movimentacoes: typeof rawNotif.movimentacoes === 'boolean' ? rawNotif.movimentacoes : true,
      novidades: typeof rawNotif.novidades === 'boolean' ? rawNotif.novidades : true,
    },
  };
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [lastArea, setLastArea] = useState<LastVisitedArea>('credito');
  const [hydrated, setHydrated] = useState(false);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  const userUpdatedRef = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rawSettings, rawLastArea] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(LAST_AREA_KEY),
        ]);
        if (!active) return;
        if (rawSettings && !userUpdatedRef.current) {
          const merged = mergeSettings(JSON.parse(rawSettings));
          settingsRef.current = merged;
          setSettings(merged);
        }
        if (rawLastArea === 'saldo' || rawLastArea === 'credito' || rawLastArea === 'investir') {
          setLastArea(rawLastArea);
        }
      } catch {
        // Fallback silencioso para os padrões caso o storage falhe
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: AppSettings) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const update = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    userUpdatedRef.current = true;
    const next = updater(settingsRef.current);
    settingsRef.current = next;
    setSettings(next);
    persist(next);
  }, [persist]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    update((prev) => ({ ...prev, themePreference: pref }));
  }, [update]);

  const setDefaultStartArea = useCallback((area: DefaultStartArea) => {
    update((prev) => ({ ...prev, defaultStartArea: area }));
  }, [update]);

  const setHideValuesOnLaunch = useCallback((hide: boolean) => {
    update((prev) => ({ ...prev, hideValuesOnLaunch: hide }));
  }, [update]);

  const setNotificationSetting = useCallback(
    (key: keyof NotificationSettings, value: boolean) => {
      update((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, [key]: value },
      }));
    },
    [update],
  );

  const saveLastArea = useCallback((area: LastVisitedArea) => {
    setLastArea(area);
    AsyncStorage.setItem(LAST_AREA_KEY, area).catch(() => {});
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        lastArea,
        hydrated,
        setThemePreference,
        setDefaultStartArea,
        setHideValuesOnLaunch,
        setNotificationSetting,
        saveLastArea,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
