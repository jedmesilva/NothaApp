import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  LayoutChangeEvent,
  useWindowDimensions,
  BackHandler,
} from 'react-native';
import { Slot, usePathname, useFocusEffect } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import GlobalHeader from '@/components/GlobalHeader';
import BottomNav from '@/components/BottomNav';
import CreditoHome from '@/components/CreditoHome';
import MeusEmprestimosView from '@/components/MeusEmprestimosView';
import SaldoView from '@/components/SaldoView';
import ExtratoView from '@/components/ExtratoView';
import CarteiraView from '@/components/CarteiraView';
import MeusAtivosView from '@/components/MeusAtivosView';
import OfertasView from '@/components/OfertasView';
import MenuView from '@/components/MenuView';
import NotificacoesView from '@/components/NotificacoesView';
import {
  useArea,
  AREA_INDEX,
  areaToIndex,
  indexToArea,
  type Area,
  type InvestirTab,
  type SidePanel,
} from '@/contexts/AreaContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';
import { type AppPalette } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/ThemeContext';

const PARALLAX_FACTOR = 0.3;
const MAX_OVERLAY_OPACITY = 0.16;
const SNAP_RATIO = 0.25;
const VELOCITY_THRESHOLD = 450;
const EDGE_SWIPE_WIDTH = 40;
const OPEN_DURATION = 260;
const CLOSE_DURATION = 230;
const SWITCH_DURATION = 260;
const EASE_OUT_CUBIC = Easing.out(Easing.cubic);

type ActivePanel = 'none' | SidePanel;

export default function TabLayout() {
  const s = useThemedStyles(makeStyles);
  const { width: windowWidth } = useWindowDimensions();
  const pathname = usePathname();
  const {
    area,
    saldoTab,
    creditoTab,
    investirTab,
    scrollProgress,
    isGestureLocked,
    commitArea,
    setSaldoTab,
    setCreditoTab,
    openEmprestimos,
    setInvestirTab,
    registerScrollTo,
    registerOpenPanel,
  } = useArea();
  const { settings, lastArea, hydrated: settingsHydrated, saveLastArea } = useSettings();
  const { isInvestorActive, isLoading: investorLoading } = useIsInvestorActive();

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [openPanelState, setOpenPanelState] = useState<ActivePanel>('none');
  const [tabsWarmed, setTabsWarmed] = useState(false);
  const [hasVisitedEmprestimos, setHasVisitedEmprestimos] = useState(false);
  const [hasVisitedExtrato, setHasVisitedExtrato] = useState(false);
  const [hasVisitedAtivos, setHasVisitedAtivos] = useState(false);
  const [hasVisitedOfertas, setHasVisitedOfertas] = useState(false);
  const appliedInitialAreaRef = useRef(false);

  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth);

  const areaRef = useRef<Area>(area);
  const pageWidthRef = useRef<number>(pageWidth);
  const pageWidthSV = useSharedValue<number>(pageWidth);
  const closeSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Progresso real dos painéis sobrepostos (0 = fechado, 1 = aberto)
  const menuProgress = useSharedValue(0);
  const notifProgress = useSharedValue(0);
  // 0 = não decidido, 1 = abrindo menu, -1 = abrindo notificações, 2 = trocando Saldo<->Crédito<->Investimento, -2 = bloqueado
  const panMode = useSharedValue<0 | 1 | -1 | 2 | -2>(0);
  const dragStartProgress = useSharedValue<number>(areaToIndex(area));
  const touchStartX = useSharedValue<number>(-1);
  const activePanelSV = useSharedValue<number>(0); // 0 = none, 1 = menu, -1 = notificacoes

  areaRef.current = area;
  pageWidthRef.current = pageWidth;

  useEffect(() => {
    pageWidthSV.value = pageWidth;
  }, [pageWidth, pageWidthSV]);

  // Pré-monta as sub-abas em segundo plano logo após o primeiro frame para eliminar tela branca na primeira troca
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        setTabsWarmed(true);
      }, 80);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (saldoTab === 'extrato' && !hasVisitedExtrato) {
      setHasVisitedExtrato(true);
    }
    if (creditoTab === 'emprestimos' && !hasVisitedEmprestimos) {
      setHasVisitedEmprestimos(true);
    }
  }, [saldoTab, creditoTab, hasVisitedEmprestimos, hasVisitedExtrato]);

  useEffect(() => {
    if (!isInvestorActive) {
      if (investirTab !== 'carteira') {
        setInvestirTab('carteira');
      }
      return;
    }
    if (investirTab === 'ativos' && !hasVisitedAtivos) {
      setHasVisitedAtivos(true);
    }
    if (investirTab === 'ofertas' && !hasVisitedOfertas) {
      setHasVisitedOfertas(true);
    }
  }, [isInvestorActive, investirTab, setInvestirTab, hasVisitedAtivos, hasVisitedOfertas]);

  const clearCloseSafetyTimer = useCallback(() => {
    if (closeSafetyTimerRef.current) {
      clearTimeout(closeSafetyTimerRef.current);
      closeSafetyTimerRef.current = null;
    }
  }, []);

  const goToArea = useCallback((target: Area, animated: boolean) => {
    const dest = AREA_INDEX[target];
    if (target !== areaRef.current) {
      commitArea(target);
    }
    scrollProgress.value = animated
      ? withTiming(dest, { duration: SWITCH_DURATION, easing: EASE_OUT_CUBIC })
      : dest;
  }, [commitArea, scrollProgress]);

  const setActivePanelJS = useCallback((panel: ActivePanel) => {
    clearCloseSafetyTimer();
    if (panel === 'none') {
      activePanelSV.value = 0;
      menuProgress.value = 0;
      notifProgress.value = 0;
      scrollProgress.value = AREA_INDEX[areaRef.current];
    }
    setOpenPanelState(panel);
  }, [clearCloseSafetyTimer, activePanelSV, menuProgress, notifProgress, scrollProgress]);

  const scheduleCloseSafety = useCallback(() => {
    clearCloseSafetyTimer();
    closeSafetyTimerRef.current = setTimeout(() => {
      setActivePanelJS('none');
    }, CLOSE_DURATION + 80);
  }, [clearCloseSafetyTimer, setActivePanelJS]);

  const animateMenuTo = useCallback((target: 0 | 1) => {
    clearCloseSafetyTimer();
    if (target === 1) {
      notifProgress.value = 0;
      activePanelSV.value = 1;
      scrollProgress.value = AREA_INDEX[areaRef.current];
      setOpenPanelState('menu');
    } else {
      scheduleCloseSafety();
    }
    menuProgress.value = withTiming(
      target,
      { duration: target === 1 ? OPEN_DURATION : CLOSE_DURATION, easing: EASE_OUT_CUBIC },
      (finished) => {
        if (finished && target === 0) {
          runOnJS(setActivePanelJS)('none');
        }
      },
    );
  }, [clearCloseSafetyTimer, menuProgress, notifProgress, activePanelSV, scrollProgress, setActivePanelJS, scheduleCloseSafety]);

  const animateNotifTo = useCallback((target: 0 | 1) => {
    clearCloseSafetyTimer();
    if (target === 1) {
      menuProgress.value = 0;
      activePanelSV.value = -1;
      scrollProgress.value = AREA_INDEX[areaRef.current];
      setOpenPanelState('notificacoes');
    } else {
      scheduleCloseSafety();
    }
    notifProgress.value = withTiming(
      target,
      { duration: target === 1 ? OPEN_DURATION : CLOSE_DURATION, easing: EASE_OUT_CUBIC },
      (finished) => {
        if (finished && target === 0) {
          runOnJS(setActivePanelJS)('none');
        }
      },
    );
  }, [clearCloseSafetyTimer, menuProgress, notifProgress, activePanelSV, scrollProgress, setActivePanelJS, scheduleCloseSafety]);

  const handleOpenPanel = useCallback((panel: SidePanel) => {
    if (panel === 'menu') {
      animateMenuTo(1);
    } else {
      animateNotifTo(1);
    }
  }, [animateMenuTo, animateNotifTo]);

  useEffect(() => {
    registerScrollTo((target) => {
      goToArea(target, true);
    });
    registerOpenPanel(handleOpenPanel);
    return () => {
      if (closeSafetyTimerRef.current) clearTimeout(closeSafetyTimerRef.current);
    };
  }, [registerScrollTo, registerOpenPanel, goToArea, handleOpenPanel]);

  // Botão físico "voltar" no Android fecha o painel aberto com animação
  useEffect(() => {
    if (openPanelState === 'none') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (openPanelState === 'menu') {
        animateMenuTo(0);
      } else {
        animateNotifTo(0);
      }
      return true;
    });
    return () => sub.remove();
  }, [openPanelState, animateMenuTo, animateNotifTo]);

  // Aplica a preferência de tela inicial uma única vez após carregar configurações e status de investidor
  useEffect(() => {
    if (!settingsHydrated || investorLoading || appliedInitialAreaRef.current) return;
    appliedInitialAreaRef.current = true;
    if (pathname.endsWith('/ofertas') || pathname.endsWith('/carteira')) return;
    const rawDesired: Area =
      settings.defaultStartArea === 'ultima'
        ? lastArea
        : settings.defaultStartArea;
    const desired: Area =
      rawDesired === 'investir' && !isInvestorActive ? 'credito' : rawDesired;
    if (desired !== areaRef.current) {
      goToArea(desired, false);
    }
  }, [settingsHydrated, investorLoading, isInvestorActive, pathname, settings.defaultStartArea, lastArea, goToArea]);

  // Persiste última área visitada para suportar "Última acessada"
  useEffect(() => {
    if (!appliedInitialAreaRef.current) return;
    saveLastArea(area);
  }, [area, saveLastArea]);

  // Suporta deep links / notificações que navegam para /(tabs)/ofertas ou /(tabs)/carteira
  useEffect(() => {
    if (pathname.endsWith('/ofertas')) {
      if (isInvestorActive) {
        setInvestirTab('ofertas');
        setHasVisitedOfertas(true);
      } else {
        setInvestirTab('carteira');
      }
      goToArea('investir', false);
    } else if (pathname.endsWith('/carteira')) {
      setInvestirTab('carteira');
      goToArea('investir', false);
    }
  }, [pathname, isInvestorActive, setInvestirTab, goToArea]);

  // Ao voltar de telas internas (Perfil, Conta, detalhes), garante alinhamento exato da área ativa
  useFocusEffect(
    useCallback(() => {
      scrollProgress.value = AREA_INDEX[areaRef.current];
    }, [scrollProgress]),
  );

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextW = Math.round(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== pageWidthRef.current) {
      setMeasuredWidth(nextW);
    }
  }, []);

  const handleNavigateFromNotifications = useCallback((
    targetArea: Area,
    tab?: 'inicio' | 'extrato' | 'emprestimos' | InvestirTab,
    filter?: string,
  ) => {
    if (targetArea === 'saldo') {
      if (tab === 'extrato') {
        setSaldoTab('extrato');
        setHasVisitedExtrato(true);
      } else {
        setSaldoTab('inicio');
      }
    } else if (targetArea === 'credito') {
      if (tab === 'emprestimos') {
        openEmprestimos(filter);
        setHasVisitedEmprestimos(true);
      } else if (tab === 'inicio') {
        setCreditoTab('inicio');
      }
    } else if (isInvestorActive && (tab === 'carteira' || tab === 'ativos' || tab === 'ofertas')) {
      setInvestirTab(tab);
      if (tab === 'ativos') setHasVisitedAtivos(true);
      if (tab === 'ofertas') setHasVisitedOfertas(true);
    } else {
      setInvestirTab('carteira');
    }
    goToArea(targetArea, false);
    animateNotifTo(0);
  }, [isInvestorActive, openEmprestimos, setSaldoTab, setCreditoTab, setInvestirTab, goToArea, animateNotifTo]);

  const handleNavigateSaldoFromMenu = useCallback(() => {
    setSaldoTab('inicio');
    goToArea('saldo', false);
    animateMenuTo(0);
  }, [setSaldoTab, goToArea, animateMenuTo]);

  // ── Gesto horizontal unificado (100% Reanimated): Saldo <-> Crédito <-> Investimento + bordas Menu/Notificações em qualquer tela ──
  const pagerGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(openPanelState === 'none')
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .onBegin((e) => {
          'worklet';
          touchStartX.value = e.x;
        })
        .onStart(() => {
          'worklet';
          if (isGestureLocked.value || activePanelSV.value !== 0) {
            panMode.value = -2;
            return;
          }
          panMode.value = 0;
          const rounded = Math.round(scrollProgress.value);
          dragStartProgress.value = rounded < 0 ? 0 : rounded > 2 ? 2 : rounded;
        })
        .onUpdate((e) => {
          'worklet';
          if (isGestureLocked.value || activePanelSV.value !== 0 || panMode.value === -2) {
            panMode.value = -2;
            return;
          }
          const w = pageWidthSV.value;
          if (w <= 0) return;

          if (panMode.value === 0) {
            if (Math.abs(e.translationX) < 4) return;
            const startedLeftEdge = touchStartX.value >= 0 && touchStartX.value <= EDGE_SWIPE_WIDTH;
            const startedRightEdge = touchStartX.value >= w - EDGE_SWIPE_WIDTH;

            if (startedLeftEdge && e.translationX > 0) {
              // Extremidade esquerda em qualquer tela -> abre Menu
              panMode.value = 1;
            } else if (startedRightEdge && e.translationX < 0) {
              // Extremidade direita em qualquer tela -> abre Notificações
              panMode.value = -1;
            } else if (dragStartProgress.value === 0 && e.translationX > 0) {
              // Em Saldo arrastando para a direita -> abre Menu
              panMode.value = 1;
            } else if (dragStartProgress.value === 2 && e.translationX < 0) {
              // Em Investimento arrastando para a esquerda -> abre Notificações
              panMode.value = -1;
            } else {
              // Miolo da tela: troca entre Saldo, Crédito e Investimento
              panMode.value = 2;
            }
          }

          if (panMode.value === 1) {
            const next = e.translationX / w;
            menuProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
          } else if (panMode.value === -1) {
            const next = -e.translationX / w;
            notifProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
          } else if (panMode.value === 2) {
            const start = dragStartProgress.value;
            const minP = Math.max(0, start - 1);
            const maxP = Math.min(2, start + 1);
            const next = start - e.translationX / w;
            scrollProgress.value = next < minP ? minP : next > maxP ? maxP : next;
          }
        })
        .onEnd((e) => {
          'worklet';
          if (panMode.value === 1) {
            const shouldOpen =
              menuProgress.value >= SNAP_RATIO ||
              (e.velocityX > VELOCITY_THRESHOLD && menuProgress.value > 0.04);
            if (shouldOpen) {
              activePanelSV.value = 1;
              runOnJS(setActivePanelJS)('menu');
              menuProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
            } else {
              menuProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            }
          } else if (panMode.value === -1) {
            const shouldOpen =
              notifProgress.value >= SNAP_RATIO ||
              (e.velocityX < -VELOCITY_THRESHOLD && notifProgress.value > 0.04);
            if (shouldOpen) {
              activePanelSV.value = -1;
              runOnJS(setActivePanelJS)('notificacoes');
              notifProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
            } else {
              notifProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            }
          } else if (panMode.value === 2) {
            const start = dragStartProgress.value;
            const delta = scrollProgress.value - start;
            let targetIndex = start;
            if (delta >= SNAP_RATIO || (e.velocityX < -VELOCITY_THRESHOLD && delta > 0.03)) {
              targetIndex = Math.min(2, start + 1);
            } else if (delta <= -SNAP_RATIO || (e.velocityX > VELOCITY_THRESHOLD && delta < -0.03)) {
              targetIndex = Math.max(0, start - 1);
            }
            const targetArea = indexToArea(targetIndex);
            runOnJS(commitArea)(targetArea);
            scrollProgress.value = withTiming(targetIndex, {
              duration: SWITCH_DURATION,
              easing: EASE_OUT_CUBIC,
            });
          }
          panMode.value = 0;
          touchStartX.value = -1;
        })
        .onFinalize((_e, success) => {
          'worklet';
          if (!success) {
            if (panMode.value === 1 && activePanelSV.value !== 1) {
              menuProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            } else if (panMode.value === -1 && activePanelSV.value !== -1) {
              notifProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            } else if (panMode.value === 2) {
              const rounded = Math.round(scrollProgress.value);
              const fallbackDest = rounded < 0 ? 0 : rounded > 2 ? 2 : rounded;
              runOnJS(commitArea)(indexToArea(fallbackDest));
              scrollProgress.value = withTiming(fallbackDest, {
                duration: SWITCH_DURATION,
                easing: EASE_OUT_CUBIC,
              });
            }
          }
          panMode.value = 0;
          touchStartX.value = -1;
        }),
    [
      openPanelState,
      isGestureLocked,
      activePanelSV,
      panMode,
      dragStartProgress,
      touchStartX,
      scrollProgress,
      pageWidthSV,
      menuProgress,
      notifProgress,
      setActivePanelJS,
      commitArea,
    ],
  );

  // ── Gesto para FECHAR Menu (arrastar esquerda em cima do Menu) ──
  const closeMenuGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(openPanelState === 'menu')
        .activeOffsetX([-10, 10])
        .failOffsetY([-12, 12])
        .onUpdate((e) => {
          'worklet';
          const w = pageWidthSV.value;
          if (w <= 0) return;
          const next = 1 + Math.min(0, e.translationX) / w;
          menuProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
        })
        .onEnd((e) => {
          'worklet';
          const shouldClose = menuProgress.value <= 1 - SNAP_RATIO || e.velocityX < -VELOCITY_THRESHOLD;
          if (shouldClose) {
            runOnJS(scheduleCloseSafety)();
            menuProgress.value = withTiming(
              0,
              { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC },
              (finished) => {
                if (finished) runOnJS(setActivePanelJS)('none');
              },
            );
          } else {
            menuProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
          }
        })
        .onFinalize((_e, success) => {
          'worklet';
          if (!success && activePanelSV.value === 1) {
            menuProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
          }
        }),
    [openPanelState, pageWidthSV, menuProgress, activePanelSV, setActivePanelJS, scheduleCloseSafety],
  );

  // ── Gesto para FECHAR Notificações (arrastar direita em cima das Notificações) ──
  const closeNotifGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(openPanelState === 'notificacoes')
        .activeOffsetX([-10, 10])
        .failOffsetY([-12, 12])
        .onUpdate((e) => {
          'worklet';
          const w = pageWidthSV.value;
          if (w <= 0) return;
          const next = 1 - Math.max(0, e.translationX) / w;
          notifProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
        })
        .onEnd((e) => {
          'worklet';
          const shouldClose = notifProgress.value <= 1 - SNAP_RATIO || e.velocityX > VELOCITY_THRESHOLD;
          if (shouldClose) {
            runOnJS(scheduleCloseSafety)();
            notifProgress.value = withTiming(
              0,
              { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC },
              (finished) => {
                if (finished) runOnJS(setActivePanelJS)('none');
              },
            );
          } else {
            notifProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
          }
        })
        .onFinalize((_e, success) => {
          'worklet';
          if (!success && activePanelSV.value === -1) {
            notifProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
          }
        }),
    [openPanelState, pageWidthSV, notifProgress, activePanelSV, setActivePanelJS, scheduleCloseSafety],
  );

  // ── Animações do pager, paralax e overlay opaco ──
  const pagerTrackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -scrollProgress.value * pageWidthSV.value }],
  }));

  const mainParallaxStyle = useAnimatedStyle(() => {
    const w = pageWidthSV.value;
    const txMenu = menuProgress.value * (w * PARALLAX_FACTOR);
    const txNotif = -notifProgress.value * (w * PARALLAX_FACTOR);
    return {
      transform: [{ translateX: txMenu + txNotif }],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const p = Math.max(menuProgress.value, notifProgress.value);
    return {
      opacity: interpolate(p, [0, 1], [0, MAX_OVERLAY_OPACITY], Extrapolation.CLAMP),
    };
  });

  const menuOverlayStyle = useAnimatedStyle(() => {
    const w = pageWidthSV.value;
    return {
      transform: [{ translateX: interpolate(menuProgress.value, [0, 1], [-w, 0], Extrapolation.CLAMP) }],
    };
  });

  const notifOverlayStyle = useAnimatedStyle(() => {
    const w = pageWidthSV.value;
    return {
      transform: [{ translateX: interpolate(notifProgress.value, [0, 1], [w, 0], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View style={s.root} onLayout={handleContainerLayout}>
      {/* Camada principal (Pager Saldo/Crédito/Investimento + Header/Footer com gradiente) com paralax */}
      <Animated.View
        style={[s.mainLayer, mainParallaxStyle]}
        pointerEvents={openPanelState === 'none' ? 'auto' : 'none'}
      >
        <GestureDetector gesture={pagerGesture}>
          <View style={s.pagerWrap}>
            <Animated.View style={[s.pagerTrack, { width: pageWidth * 3 }, pagerTrackStyle]}>
              {/* Página 0: Saldo global (Início + Extrato) */}
              <View style={[s.page, { width: pageWidth }]}>
                <View style={[s.tabPane, saldoTab !== 'inicio' && s.hidden]}>
                  <SaldoView />
                </View>
                {(tabsWarmed || hasVisitedExtrato || saldoTab === 'extrato') && (
                  <View style={[s.tabPane, saldoTab !== 'extrato' && s.hidden]}>
                    <ExtratoView />
                  </View>
                )}
              </View>

              {/* Página 1: Crédito (Início + Meus empréstimos) */}
              <View style={[s.page, { width: pageWidth }]}>
                <View style={[s.tabPane, creditoTab !== 'inicio' && s.hidden]}>
                  <CreditoHome />
                </View>
                {(tabsWarmed || hasVisitedEmprestimos || creditoTab === 'emprestimos') && (
                  <View style={[s.tabPane, creditoTab !== 'emprestimos' && s.hidden]}>
                    <MeusEmprestimosView />
                  </View>
                )}
              </View>

              {/* Página 2: Investimento (ativação enquanto inativo; Dashboard + Meus ativos + Ofertas quando ativo) */}
              <View style={[s.page, { width: pageWidth }]}>
                <View style={[s.tabPane, isInvestorActive && investirTab !== 'carteira' && s.hidden]}>
                  <CarteiraView />
                </View>
                {isInvestorActive && (tabsWarmed || hasVisitedAtivos || investirTab === 'ativos') && (
                  <View style={[s.tabPane, investirTab !== 'ativos' && s.hidden]}>
                    <MeusAtivosView />
                  </View>
                )}
                {isInvestorActive && (tabsWarmed || hasVisitedOfertas || investirTab === 'ofertas') && (
                  <View style={[s.tabPane, investirTab !== 'ofertas' && s.hidden]}>
                    <OfertasView />
                  </View>
                )}
              </View>
            </Animated.View>
          </View>
        </GestureDetector>

        <GlobalHeader />
        <BottomNav />
      </Animated.View>

      {/* Overlay escuro progressivo sobre a tela de fundo */}
      <Animated.View style={[s.dimOverlay, dimOverlayStyle]} pointerEvents="none" />

      {/* Menu sobreposto (entra da esquerda com paralax) */}
      <GestureDetector gesture={closeMenuGesture}>
        <Animated.View
          style={[s.panelOverlay, menuOverlayStyle]}
          pointerEvents={openPanelState === 'menu' ? 'auto' : 'none'}
        >
          <MenuView
            onBack={() => animateMenuTo(0)}
            onNavigateSaldo={handleNavigateSaldoFromMenu}
          />
        </Animated.View>
      </GestureDetector>

      {/* Notificações sobrepostas (entra da direita com paralax) */}
      <GestureDetector gesture={closeNotifGesture}>
        <Animated.View
          style={[s.panelOverlay, notifOverlayStyle]}
          pointerEvents={openPanelState === 'notificacoes' ? 'auto' : 'none'}
        >
          <NotificacoesView
            onBack={() => animateNotifTo(0)}
            onNavigateTab={handleNavigateFromNotifications}
          />
        </Animated.View>
      </GestureDetector>

      {/* Mantém as rotas /(tabs), /(tabs)/ofertas e /(tabs)/carteira registradas no Expo Router (stubs retornam null) */}
      <Slot />
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  mainLayer: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
  },
  pagerWrap: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  pagerTrack: {
    flex: 1,
    flexDirection: 'row',
    height: '100%',
  },
  page: {
    flexGrow: 0,
    flexShrink: 0,
    height: '100%',
    overflow: 'hidden',
    backgroundColor: C.bg,
  },
  tabPane: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  hidden: {
    display: 'none',
  },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    zIndex: 10,
  },
  panelOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: C.bg,
    zIndex: 20,
  },
});
