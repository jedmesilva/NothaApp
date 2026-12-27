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
import CarteiraView from '@/components/CarteiraView';
import MeusAtivosView from '@/components/MeusAtivosView';
import OfertasView from '@/components/OfertasView';
import MenuView from '@/components/MenuView';
import NotificacoesView from '@/components/NotificacoesView';
import { useArea, type Area, type InvestirTab, type SidePanel } from '@/contexts/AreaContext';
import { useSettings } from '@/contexts/SettingsContext';
import { type AppPalette } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/ThemeContext';

const PARALLAX_FACTOR = 0.3;
const MAX_OVERLAY_OPACITY = 0.16;
const SNAP_RATIO = 0.25;
const VELOCITY_THRESHOLD = 450;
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
    creditoTab,
    investirTab,
    scrollProgress,
    isGestureLocked,
    commitArea,
    setCreditoTab,
    openEmprestimos,
    setInvestirTab,
    registerScrollTo,
    registerOpenPanel,
  } = useArea();
  const { settings, lastArea, hydrated: settingsHydrated, saveLastArea } = useSettings();

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [openPanelState, setOpenPanelState] = useState<ActivePanel>('none');
  const [hasVisitedEmprestimos, setHasVisitedEmprestimos] = useState(false);
  const [hasVisitedSaldo, setHasVisitedSaldo] = useState(false);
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
  // 0 = não decidido, 1 = abrindo menu, -1 = abrindo notificações, 2 = trocando Crédito<->Investimento, -2 = bloqueado
  const panMode = useSharedValue<0 | 1 | -1 | 2 | -2>(0);
  const dragStartProgress = useSharedValue<number>(area === 'investir' ? 1 : 0);
  const activePanelSV = useSharedValue<number>(0); // 0 = none, 1 = menu, -1 = notificacoes

  areaRef.current = area;
  pageWidthRef.current = pageWidth;

  useEffect(() => {
    pageWidthSV.value = pageWidth;
  }, [pageWidth, pageWidthSV]);

  useEffect(() => {
    if (creditoTab === 'emprestimos' && !hasVisitedEmprestimos) {
      setHasVisitedEmprestimos(true);
    }
    if (creditoTab === 'saldo' && !hasVisitedSaldo) {
      setHasVisitedSaldo(true);
    }
  }, [creditoTab, hasVisitedEmprestimos, hasVisitedSaldo]);

  useEffect(() => {
    if (investirTab === 'ativos' && !hasVisitedAtivos) {
      setHasVisitedAtivos(true);
    }
    if (investirTab === 'ofertas' && !hasVisitedOfertas) {
      setHasVisitedOfertas(true);
    }
  }, [investirTab, hasVisitedAtivos, hasVisitedOfertas]);

  const clearCloseSafetyTimer = useCallback(() => {
    if (closeSafetyTimerRef.current) {
      clearTimeout(closeSafetyTimerRef.current);
      closeSafetyTimerRef.current = null;
    }
  }, []);

  const goToArea = useCallback((target: Area, animated: boolean) => {
    const dest = target === 'investir' ? 1 : 0;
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
      const dest = areaRef.current === 'investir' ? 1 : 0;
      scrollProgress.value = dest;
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
      scrollProgress.value = areaRef.current === 'investir' ? 1 : 0;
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
      scrollProgress.value = areaRef.current === 'investir' ? 1 : 0;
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

  // Aplica a preferência de tela inicial uma única vez após carregar configurações do aparelho
  useEffect(() => {
    if (!settingsHydrated || appliedInitialAreaRef.current) return;
    appliedInitialAreaRef.current = true;
    if (pathname.endsWith('/ofertas') || pathname.endsWith('/carteira')) return;
    const desired: Area =
      settings.defaultStartArea === 'ultima'
        ? lastArea
        : settings.defaultStartArea;
    if (desired !== areaRef.current) {
      goToArea(desired, false);
    }
  }, [settingsHydrated, pathname, settings.defaultStartArea, lastArea, goToArea]);

  // Persiste última área visitada para suportar "Última acessada"
  useEffect(() => {
    if (!appliedInitialAreaRef.current) return;
    saveLastArea(area);
  }, [area, saveLastArea]);

  // Suporta deep links / notificações que navegam para /(tabs)/ofertas ou /(tabs)/carteira
  useEffect(() => {
    if (pathname.endsWith('/ofertas')) {
      setInvestirTab('ofertas');
      setHasVisitedOfertas(true);
      goToArea('investir', false);
    } else if (pathname.endsWith('/carteira')) {
      setInvestirTab('carteira');
      goToArea('investir', false);
    }
  }, [pathname, setInvestirTab, goToArea]);

  // Ao voltar de telas internas (Perfil, Conta, detalhes), garante alinhamento exato da área ativa
  useFocusEffect(
    useCallback(() => {
      const dest = areaRef.current === 'investir' ? 1 : 0;
      scrollProgress.value = dest;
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
    tab?: 'inicio' | 'emprestimos' | 'saldo' | InvestirTab,
    filter?: string,
  ) => {
    if (targetArea === 'credito') {
      if (tab === 'emprestimos') {
        openEmprestimos(filter);
        setHasVisitedEmprestimos(true);
      } else if (tab === 'saldo') {
        setCreditoTab('saldo');
        setHasVisitedSaldo(true);
      } else if (tab === 'inicio') {
        setCreditoTab('inicio');
      }
    } else if (tab === 'carteira' || tab === 'ativos' || tab === 'ofertas') {
      setInvestirTab(tab);
      if (tab === 'ativos') setHasVisitedAtivos(true);
      if (tab === 'ofertas') setHasVisitedOfertas(true);
    }
    goToArea(targetArea, false);
    animateNotifTo(0);
  }, [openEmprestimos, setCreditoTab, setInvestirTab, goToArea, animateNotifTo]);

  // ── Gesto horizontal unificado (100% Reanimated): Crédito <-> Investimento + bordas Menu/Notificações ──
  const pagerGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(openPanelState === 'none')
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .onStart(() => {
          'worklet';
          if (isGestureLocked.value || activePanelSV.value !== 0) {
            panMode.value = -2;
            return;
          }
          panMode.value = 0;
          dragStartProgress.value = scrollProgress.value >= 0.5 ? 1 : 0;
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
            if (dragStartProgress.value === 0 && e.translationX > 0) {
              // Em Crédito arrastando para a direita -> abre Menu
              panMode.value = 1;
            } else if (dragStartProgress.value === 1 && e.translationX < 0) {
              // Em Investimento arrastando para a esquerda -> abre Notificações
              panMode.value = -1;
            } else {
              // Troca entre Crédito e Investimento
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
            const next = dragStartProgress.value - e.translationX / w;
            scrollProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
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
            let goInvestir: boolean;
            if (start === 0) {
              goInvestir =
                scrollProgress.value >= SNAP_RATIO ||
                (e.velocityX < -VELOCITY_THRESHOLD && scrollProgress.value > 0.03);
            } else {
              goInvestir =
                scrollProgress.value > 1 - SNAP_RATIO &&
                !(e.velocityX > VELOCITY_THRESHOLD && scrollProgress.value < 0.97);
            }
            const targetArea: Area = goInvestir ? 'investir' : 'credito';
            runOnJS(commitArea)(targetArea);
            scrollProgress.value = withTiming(goInvestir ? 1 : 0, {
              duration: SWITCH_DURATION,
              easing: EASE_OUT_CUBIC,
            });
          }
          panMode.value = 0;
        })
        .onFinalize((_e, success) => {
          'worklet';
          if (!success) {
            if (panMode.value === 1 && activePanelSV.value !== 1) {
              menuProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            } else if (panMode.value === -1 && activePanelSV.value !== -1) {
              notifProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            } else if (panMode.value === 2) {
              const fallbackDest = scrollProgress.value >= 0.5 ? 1 : 0;
              runOnJS(commitArea)(fallbackDest === 1 ? 'investir' : 'credito');
              scrollProgress.value = withTiming(fallbackDest, {
                duration: SWITCH_DURATION,
                easing: EASE_OUT_CUBIC,
              });
            }
          }
          panMode.value = 0;
        }),
    [
      openPanelState,
      isGestureLocked,
      activePanelSV,
      panMode,
      dragStartProgress,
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
      {/* Camada principal (Pager Crédito/Investimento + Header/Footer com gradiente) com paralax */}
      <Animated.View
        style={[s.mainLayer, mainParallaxStyle]}
        pointerEvents={openPanelState === 'none' ? 'auto' : 'none'}
      >
        <GestureDetector gesture={pagerGesture}>
          <View style={s.pagerWrap}>
            <Animated.View style={[s.pagerTrack, { width: pageWidth * 2 }, pagerTrackStyle]}>
              {/* Página 1: Crédito (Início + Meus empréstimos + Saldo) */}
              <View style={[s.page, { width: pageWidth }]}>
                <View style={[s.tabPane, creditoTab !== 'inicio' && s.hidden]}>
                  <CreditoHome />
                </View>
                {hasVisitedEmprestimos && (
                  <View style={[s.tabPane, creditoTab !== 'emprestimos' && s.hidden]}>
                    <MeusEmprestimosView />
                  </View>
                )}
                {hasVisitedSaldo && (
                  <View style={[s.tabPane, creditoTab !== 'saldo' && s.hidden]}>
                    <SaldoView />
                  </View>
                )}
              </View>

              {/* Página 2: Investimento (Dashboard + Meus ativos + Ofertas) */}
              <View style={[s.page, { width: pageWidth }]}>
                <View style={[s.tabPane, investirTab !== 'carteira' && s.hidden]}>
                  <CarteiraView />
                </View>
                {hasVisitedAtivos && (
                  <View style={[s.tabPane, investirTab !== 'ativos' && s.hidden]}>
                    <MeusAtivosView />
                  </View>
                )}
                {hasVisitedOfertas && (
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
          <MenuView onBack={() => animateMenuTo(0)} />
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
