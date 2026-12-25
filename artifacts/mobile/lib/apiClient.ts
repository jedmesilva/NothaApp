import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

function resolveApiBase(): string {
  const explicitUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicitUrl) {
    return explicitUrl.replace(/\/+$/, '');
  }
  const domain = process.env.EXPO_PUBLIC_DOMAIN?.trim();
  if (domain) {
    if (/^https?:\/\//i.test(domain)) {
      return domain.replace(/\/+$/, '');
    }
    return `https://${domain.replace(/\/+$/, '')}`;
  }
  return Platform.OS === 'web' ? '' : 'http://localhost:3000';
}

export const API_BASE = resolveApiBase();

export const TOKEN_KEY = '@notha/auth_token';

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? 'Erro inesperado');
  return json as T;
}
