import React, { createContext, useContext, useState, useCallback } from 'react';

interface AuthDraftContextValue {
  name: string;
  email: string;
  password: string;
  setName: (value: string) => void;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  resetDraft: () => void;
}

const AuthDraftContext = createContext<AuthDraftContextValue | null>(null);

export function AuthDraftProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const resetDraft = useCallback(() => {
    setName('');
    setEmail('');
    setPassword('');
  }, []);

  return (
    <AuthDraftContext.Provider
      value={{ name, email, password, setName, setEmail, setPassword, resetDraft }}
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
