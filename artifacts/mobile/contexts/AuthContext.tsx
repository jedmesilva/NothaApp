import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setBaseUrl, setAuthTokenGetter } from '@workspace/api-client-react';
import { API_BASE, TOKEN_KEY, apiFetch } from '../lib/apiClient';

// ─── Types ────────────────────────────────────────────────────────────────────

export type AuthUser = {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithPhone: (phone: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  registerWithPhone: (name: string, phone: string, password: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]     = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Configure api-client-react to use the correct base URL and token
  useEffect(() => {
    setBaseUrl(API_BASE);
    setAuthTokenGetter(() => AsyncStorage.getItem(TOKEN_KEY));
  }, []);

  // Restore session on boot
  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (!token) return;
        const me = await apiFetch<AuthUser>('/api/auth/me');
        setUser(me);
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiFetch<AuthUser>('/api/auth/me');
      setUser(me);
    } catch {
      // ignora erro transitório ao atualizar dados do usuário
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { user, token } = await apiFetch<{ user: AuthUser; token: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    );
    await AsyncStorage.setItem(TOKEN_KEY, token);
    setUser(user);
  }, []);

  const loginWithPhone = useCallback(async (phone: string, password: string) => {
    const { user, token } = await apiFetch<{ user: AuthUser; token: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ phone, password }) },
    );
    await AsyncStorage.setItem(TOKEN_KEY, token);
    setUser(user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const { user, token } = await apiFetch<{ user: AuthUser; token: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify({ name, email, password }) },
    );
    await AsyncStorage.setItem(TOKEN_KEY, token);
    setUser(user);
  }, []);

  const registerWithPhone = useCallback(async (name: string, phone: string, password: string) => {
    const { user, token } = await apiFetch<{ user: AuthUser; token: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify({ name, phone, password }) },
    );
    await AsyncStorage.setItem(TOKEN_KEY, token);
    setUser(user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignora erros de rede no logout
    } finally {
      await AsyncStorage.removeItem(TOKEN_KEY);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithPhone,
        register,
        registerWithPhone,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
