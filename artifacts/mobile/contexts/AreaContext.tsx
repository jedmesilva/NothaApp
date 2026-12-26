import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

export type Area = 'credito' | 'investir';
export type InvestirTab = 'carteira' | 'ofertas';

interface AreaContextValue {
  area: Area;
  investirTab: InvestirTab;
  /** Progresso contínuo do pager horizontal: 0 = Crédito, 1 = Investir */
  scrollProgress: SharedValue<number>;
  /** Bloqueia gestos de borda do pager enquanto um slider interno está sendo arrastado */
  isGestureLocked: SharedValue<boolean>;
  /** Atualiza área React e sincroniza scrollProgress (uso fora do gesto de drag) */
  setArea: (area: Area) => void;
  /** Atualiza apenas o estado React da área (uso ao finalizar drag já sincronizado pelo scroll) */
  commitArea: (area: Area) => void;
  /** Alterna a aba ativa dentro da área Investir (Início/Carteira ou Ofertas) */
  setInvestirTab: (tab: InvestirTab) => void;
  /** Registrado pelo (tabs)/_layout.tsx para animar o scroll ao trocar de área pelo toggle */
  registerScrollTo: (fn: (a: Area) => void) => void;
  /** Chamado pelo GlobalHeader ou BottomNav ao trocar de área */
  scrollToArea: (a: Area) => void;
}

const AreaContext = createContext<AreaContextValue | null>(null);

export function AreaProvider({ children }: { children: React.ReactNode }) {
  const [area, setAreaState] = useState<Area>('credito');
  const [investirTab, setInvestirTab] = useState<InvestirTab>('carteira');
  const scrollProgress = useSharedValue(0);
  const isGestureLocked = useSharedValue(false);
  const scrollFnRef = useRef<((a: Area) => void) | null>(null);

  const setArea = useCallback((a: Area) => {
    setAreaState(a);
    scrollProgress.value = withTiming(a === 'investir' ? 1 : 0, { duration: 220 });
  }, [scrollProgress]);

  const commitArea = useCallback((a: Area) => {
    setAreaState(a);
  }, []);

  const registerScrollTo = useCallback((fn: (a: Area) => void) => {
    scrollFnRef.current = fn;
  }, []);

  const scrollToArea = useCallback((a: Area) => {
    setAreaState(a);
    if (scrollFnRef.current) {
      scrollFnRef.current(a);
    } else {
      scrollProgress.value = withTiming(a === 'investir' ? 1 : 0, { duration: 220 });
    }
  }, [scrollProgress]);

  return (
    <AreaContext.Provider
      value={{
        area,
        investirTab,
        scrollProgress,
        isGestureLocked,
        setArea,
        commitArea,
        setInvestirTab,
        registerScrollTo,
        scrollToArea,
      }}
    >
      {children}
    </AreaContext.Provider>
  );
}

export function useOptionalArea() {
  return useContext(AreaContext);
}

export function useArea() {
  const ctx = useContext(AreaContext);
  if (!ctx) throw new Error('useArea must be used inside <AreaProvider>');
  return ctx;
}
