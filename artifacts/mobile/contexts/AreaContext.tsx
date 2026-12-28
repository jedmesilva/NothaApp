import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { layout, spacing } from '@/constants/theme';

export const TAB_CHROME_FADE = 28;

export function useTabContentInsets() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 16 : Math.max(insets.top, 8) + 6;
  const headerBarHeight = topPad + layout.headerButtonSize + spacing[2];
  const bottomPad =
    Platform.OS === 'web'
      ? 14
      : insets.bottom > 0
        ? insets.bottom + 6
        : 14;
  const footerBarHeight = 10 + 44 + bottomPad;

  return {
    topPad,
    bottomPad,
    headerBarHeight,
    footerBarHeight,
    contentTopInset: headerBarHeight + 12,
    contentBottomInset: footerBarHeight + TAB_CHROME_FADE + spacing[4],
  };
}

export type Area = 'saldo' | 'credito' | 'investir';
export type SaldoTab = 'inicio' | 'extrato';
export type CreditoTab = 'inicio' | 'emprestimos';
export type InvestirTab = 'carteira' | 'ativos' | 'ofertas';
export type SidePanel = 'menu' | 'notificacoes';

export const AREA_INDEX: Record<Area, number> = {
  saldo: 0,
  credito: 1,
  investir: 2,
};

export function areaToIndex(area: Area): number {
  'worklet';
  if (area === 'saldo') return 0;
  if (area === 'investir') return 2;
  return 1;
}

export function indexToArea(index: number): Area {
  'worklet';
  if (index <= 0) return 'saldo';
  if (index >= 2) return 'investir';
  return 'credito';
}

interface AreaContextValue {
  area: Area;
  saldoTab: SaldoTab;
  creditoTab: CreditoTab;
  investirTab: InvestirTab;
  emprestimosFilter: string | null;
  /** Progresso contínuo do pager horizontal: 0 = Saldo, 1 = Crédito, 2 = Investimento */
  scrollProgress: SharedValue<number>;
  /** Bloqueia gestos horizontais do pager enquanto um slider interno está sendo arrastado */
  isGestureLocked: SharedValue<boolean>;
  /** Atualiza área React e sincroniza scrollProgress (uso fora do gesto de drag) */
  setArea: (area: Area) => void;
  /** Atualiza apenas o estado React da área (uso ao finalizar drag já sincronizado pelo scroll) */
  commitArea: (area: Area) => void;
  /** Alterna a aba ativa dentro da área Saldo (Início ou Extrato) */
  setSaldoTab: (tab: SaldoTab) => void;
  /** Alterna a aba ativa dentro da área Crédito (Início ou Meus empréstimos) */
  setCreditoTab: (tab: CreditoTab) => void;
  /** Define/limpa um filtro pendente para a aba Meus empréstimos */
  setEmprestimosFilter: (filter: string | null) => void;
  /** Abre a aba oficial Meus empréstimos já com filtro opcional aplicado */
  openEmprestimos: (filter?: string) => void;
  /** Alterna a aba ativa dentro da área Investir (Dashboard, Meus ativos ou Ofertas) */
  setInvestirTab: (tab: InvestirTab) => void;
  /** Registrado pelo (tabs)/_layout.tsx para animar o scroll ao trocar de área pelo toggle */
  registerScrollTo: (fn: (a: Area) => void) => void;
  /** Chamado pelo GlobalHeader, Menu ou atalhos ao trocar de área */
  scrollToArea: (a: Area) => void;
  /** Registrado pelo (tabs)/_layout.tsx para deslizar até Menu ou Notificações */
  registerOpenPanel: (fn: (panel: SidePanel) => void) => void;
  /** Abre o painel lateral Menu ou Notificações */
  openPanel: (panel: SidePanel) => void;
}

const AreaContext = createContext<AreaContextValue | null>(null);

export function AreaProvider({ children }: { children: React.ReactNode }) {
  const [area, setAreaState] = useState<Area>('credito');
  const [saldoTab, setSaldoTab] = useState<SaldoTab>('inicio');
  const [creditoTab, setCreditoTab] = useState<CreditoTab>('inicio');
  const [investirTab, setInvestirTab] = useState<InvestirTab>('carteira');
  const [emprestimosFilter, setEmprestimosFilter] = useState<string | null>(null);
  const scrollProgress = useSharedValue(AREA_INDEX.credito);
  const isGestureLocked = useSharedValue(false);
  const scrollFnRef = useRef<((a: Area) => void) | null>(null);
  const openPanelFnRef = useRef<((panel: SidePanel) => void) | null>(null);

  const setArea = useCallback((a: Area) => {
    setAreaState(a);
    scrollProgress.value = withTiming(AREA_INDEX[a], { duration: 240 });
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
      scrollProgress.value = withTiming(AREA_INDEX[a], { duration: 240 });
    }
  }, [scrollProgress]);

  const registerOpenPanel = useCallback((fn: (panel: SidePanel) => void) => {
    openPanelFnRef.current = fn;
  }, []);

  const openPanel = useCallback((panel: SidePanel) => {
    if (openPanelFnRef.current) {
      openPanelFnRef.current(panel);
    }
  }, []);

  const openEmprestimos = useCallback((filter?: string) => {
    setEmprestimosFilter(filter ?? 'todos');
    setCreditoTab('emprestimos');
  }, []);

  return (
    <AreaContext.Provider
      value={{
        area,
        saldoTab,
        creditoTab,
        investirTab,
        emprestimosFilter,
        scrollProgress,
        isGestureLocked,
        setArea,
        commitArea,
        setSaldoTab,
        setCreditoTab,
        setEmprestimosFilter,
        openEmprestimos,
        setInvestirTab,
        registerScrollTo,
        scrollToArea,
        registerOpenPanel,
        openPanel,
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
