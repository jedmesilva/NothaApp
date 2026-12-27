import React, { createContext, useContext, useState, useCallback } from 'react';

export type AuthMethod = 'email' | 'phone';

interface AuthDraftContextValue {
  name: string;
  email: string;
  phone: string;
  password: string;
  authMethod: AuthMethod;
  setName: (value: string) => void;
  setEmail: (value: string) => void;
  setPhone: (value: string) => void;
  setPassword: (value: string) => void;
  setAuthMethod: (value: AuthMethod) => void;
  resetDraft: () => void;
}

const AuthDraftContext = createContext<AuthDraftContextValue | null>(null);

export function AuthDraftProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');

  const resetDraft = useCallback(() => {
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setAuthMethod('email');
  }, []);

  return (
    <AuthDraftContext.Provider
      value={{
        name,
        email,
        phone,
        password,
        authMethod,
        setName,
        setEmail,
        setPhone,
        setPassword,
        setAuthMethod,
        resetDraft,
      }}
    >
      {children}
    </AuthDraftContext.Provider>
  );
}

export function useAuthDraft() {
  const ctx = useContext(AuthDraftContext);
  if (!ctx) {
    throw new Error('useAuthDraft must be used inside <AuthDraftProvider>');
  }
  return ctx;
}
