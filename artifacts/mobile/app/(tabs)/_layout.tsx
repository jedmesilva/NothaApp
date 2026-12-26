import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
  Platform,
  BackHandler,
} from 'react-native';
import { Slot, usePathname, useFocusEffect } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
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
import OfertasView from '@/components/OfertasView';
import MenuView from '@/components/MenuView';
import NotificacoesView from '@/components/NotificacoesView';
import { useArea, type Area, type InvestirTab, type SidePanel } from '@/contexts/AreaContext';
import { useSettings } from '@/contexts/SettingsContext';
import { palette as C } from '@/constants/theme';

const PARALLAX_FACTOR = 0.3;
const MAX_OVERLAY_OPACITY = 0.16;
const SNAP_RATIO = 0.28;
const VELOCITY_THRESHOLD = 450;
const OPEN_DURATION = 260;
const CLOSE_DURATION = 230;
const EASE_OUT_CUBIC = Easing.out(Easing.cubic);

type ActivePanel = 'none' | SidePanel;

export default function TabLayout() {
  const { width: windowWidth } = useWindowDimensions();
  const pathname = usePathname();
  const {
    area,
    creditoTab,
    investirTab,
    scrollProgress,
    isGestureLocked,
    commitArea,
    setInvestirTab,
    registerScrollTo,
    registerOpenPanel,
  } = useArea();
  const { settings, lastArea, hydrated: settingsHydrated, saveLastArea } = useSettings();

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const [openPanelState, setOpenPanelState] = useState<ActivePanel>('none');
  const [hasVisitedEmprestimos, setHasVisitedEmprestimos] = useState(false);
  const [hasVisitedSaldo, setHasVisitedSaldo] = useState(false);
  const [hasVisitedOfertas, setHasVisitedOfertas] = useState(false);
  const appliedInitialAreaRef = useRef(false);

  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth);

  const scrollRef = useRef<Animated.ScrollView>(null);
  const areaRef = useRef<Area>(area);
  const pageWidthRef = useRef<number>(pageWidth);
  const pageHeightRef = useRef<number>(measuredHeight);
  const pageWidthSV = useSharedValue<number>(pageWidth);
  const isProgrammaticRef = useRef(false);
  const progTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Último offset real do pager (atualizado exclusivamente pelo onScroll real)
  const lastOffsetXSV = useSharedValue(area === 'investir' ? pageWidth : 0);

  // Progresso real dos painéis sobrepostos (0 = fechado, 1 = aberto)
  const menuProgress = useSharedValue(0);
  const notifProgress = useSharedValue(0);
  const edgeMode = useSharedValue<0 | 1 | -1 | -2>(0); // 1 = abrindo menu, -1 = abrindo notif, -2 = bloqueado (indo para outra aba)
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
    if (investirTab === 'ofertas' && !hasVisitedOfertas) {
      setHasVisitedOfertas(true);
    }
  }, [investirTab, hasVisitedOfertas]);

  const clearDragSettle = useCallback(() => {
    if (dragSettleTimerRef.current) {
      clearTimeout(dragSettleTimerRef.current);
      dragSettleTimerRef.current = null;
    }
  }, []);

  const clearCloseSafetyTimer = useCallback(() => {
    if (closeSafetyTimerRef.current) {
      clearTimeout(closeSafetyTimerRef.current);
      closeSafetyTimerRef.current = null;
    }
  }, []);

  const scrollToPage = useCallback((target: Area, animated: boolean) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    if (progTimerRef.current) clearTimeout(progTimerRef.current);
    clearDragSettle();
    isProgrammaticRef.current = true;
    const x = target === 'investir' ? w : 0;
    if (!animated) {
      scrollProgress.value = target === 'investir' ? 1 : 0;
    }
    scrollRef.current?.scrollTo({ x, animated });
    progTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, animated ? 450 : 60);
  }, [scrollProgress, clearDragSettle]);

  const snapPagerIfStranded = useCallback((animated: boolean) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    const offsetX = lastOffsetXSV.value;
    const raw = offsetX / w;
    const nearest: Area = raw >= 0.5 ? 'investir' : 'credito';
    const distFromPage = Math.abs(raw - (nearest === 'investir' ? 1 : 0));
    if (distFromPage > 0.01) {
      if (nearest !== areaRef.current) {
        commitArea(nearest);
      }
      scrollToPage(nearest, animated);
    } else if (nearest !== areaRef.current) {
      commitArea(nearest);
      scrollProgress.value = nearest === 'investir' ? 1 : 0;
    }
  }, [lastOffsetXSV, commitArea, scrollToPage, scrollProgress]);

  const schedulePagerSettle = useCallback((delayMs = 140) => {
    clearDragSettle();
    dragSettleTimerRef.current = setTimeout(() => {
      if (!isProgrammaticRef.current) {
        snapPagerIfStranded(true);
      }
    }, delayMs);
  }, [clearDragSettle, snapPagerIfStranded]);

  const setActivePanelJS = useCallback((panel: ActivePanel) => {
    clearCloseSafetyTimer();
    if (panel === 'none') {
      activePanelSV.value = 0;
      menuProgress.value = 0;
      notifProgress.value = 0;
    }
    setOpenPanelState(panel);
    if (panel === 'none') {
      // Aguarda 1 frame para o ScrollView reativar scrollEnabled antes de realinhar se ficou preso no meio
      requestAnimationFrame(() => {
        snapPagerIfStranded(false);
      });
    }
  }, [clearCloseSafetyTimer, activePanelSV, menuProgress, notifProgress, snapPagerIfStranded]);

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
      snapPagerIfStranded(false);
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
  }, [clearCloseSafetyTimer, menuProgress, notifProgress, activePanelSV, setActivePanelJS, snapPagerIfStranded, scheduleCloseSafety]);

  const animateNotifTo = useCallback((target: 0 | 1) => {
    clearCloseSafetyTimer();
    if (target === 1) {
      menuProgress.value = 0;
      activePanelSV.value = -1;
      snapPagerIfStranded(false);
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
  }, [clearCloseSafetyTimer, menuProgress, notifProgress, activePanelSV, setActivePanelJS, snapPagerIfStranded, scheduleCloseSafety]);

  const handleOpenPanel = useCallback((panel: SidePanel) => {
    if (panel === 'menu') {
      animateMenuTo(1);
    } else {
      animateNotifTo(1);
    }
  }, [animateMenuTo, animateNotifTo]);

  useEffect(() => {
    registerScrollTo((target) => {
      scrollToPage(target, true);
    });
    registerOpenPanel(handleOpenPanel);
    return () => {
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
      if (webSettleTimerRef.current) clearTimeout(webSettleTimerRef.current);
      if (dragSettleTimerRef.current) clearTimeout(dragSettleTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      if (closeSafetyTimerRef.current) clearTimeout(closeSafetyTimerRef.current);
    };
  }, [registerScrollTo, registerOpenPanel, scrollToPage, handleOpenPanel]);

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
      commitArea(desired);
      scrollToPage(desired, false);
    }
  }, [settingsHydrated, pathname, settings.defaultStartArea, lastArea, commitArea, scrollToPage]);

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
      commitArea('investir');
      scrollToPage('investir', false);
    } else if (pathname.endsWith('/carteira')) {
      setInvestirTab('carteira');
      commitArea('investir');
      scrollToPage('investir', false);
    }
  }, [pathname, setInvestirTab, commitArea, scrollToPage]);

  // Ao voltar de telas internas (Perfil, Conta, detalhes), preserva a aba e o painel aberto
  useFocusEffect(
    useCallback(() => {
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      const id = requestAnimationFrame(() => {
        scrollToPage(target, false);
      });
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => {
        const w = pageWidthRef.current;
        if (w > 0) {
          const expected = target === 'investir' ? w : 0;
          if (Math.abs(lastOffsetXSV.value - expected) > 2) {
            scrollToPage(target, false);
          }
        }
      }, 90);
      return () => {
        cancelAnimationFrame(id);
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      };
    }, [scrollToPage, scrollProgress, lastOffsetXSV]),
  );

  // Mantém a página alinhada quando a largura muda (rotação/redimensionamento)
  useEffect(() => {
    if (pageWidth <= 0) return;
    const id = requestAnimationFrame(() => {
      const target = areaRef.current;
      const x = target === 'investir' ? pageWidth : 0;
      lastOffsetXSV.value = x;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      scrollRef.current?.scrollTo({
        x,
        animated: false,
      });
    });
    return () => cancelAnimationFrame(id);
  }, [pageWidth, scrollProgress, lastOffsetXSV]);

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextW = Math.round(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== pageWidthRef.current) {
      setMeasuredWidth(nextW);
    }
  }, []);

  const handlePagerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextH = Math.round(e.nativeEvent.layout.height);
    if (nextH > 0 && nextH !== pageHeightRef.current) {
      pageHeightRef.current = nextH;
      setMeasuredHeight(nextH);
    }
  }, []);

  const syncAreaFromOffset = useCallback((offsetX: number) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    const index = Math.round(offsetX / w);
    const nextArea: Area = index >= 1 ? 'investir' : 'credito';
    scrollProgress.value = nextArea === 'investir' ? 1 : 0;
    if (nextArea !== areaRef.current) {
      commitArea(nextArea);
    }
  }, [commitArea, scrollProgress]);

  const scheduleWebSettle = useCallback((offsetX: number) => {
    if (webSettleTimerRef.current) clearTimeout(webSettleTimerRef.current);
    webSettleTimerRef.current = setTimeout(() => {
      if (!isProgrammaticRef.current) {
        syncAreaFromOffset(offsetX);
      }
    }, 120);
  }, [syncAreaFromOffset]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      lastOffsetXSV.value = event.contentOffset.x;
      const w = pageWidthSV.value;
      if (w > 0) {
        const raw = event.contentOffset.x / w;
        scrollProgress.value = raw < 0 ? 0 : raw > 1 ? 1 : raw;
        if (Platform.OS === 'web') {
          runOnJS(scheduleWebSettle)(event.contentOffset.x);
        }
      }
    },
  });

  const handleMomentumScrollBegin = useCallback(() => {
    clearDragSettle();
  }, [clearDragSettle]);

  const handleMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    clearDragSettle();
    if (isProgrammaticRef.current) {
      isProgrammaticRef.current = false;
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
    }
    lastOffsetXSV.value = e.nativeEvent.contentOffset.x;
    syncAreaFromOffset(e.nativeEvent.contentOffset.x);
  }, [clearDragSettle, lastOffsetXSV, syncAreaFromOffset]);

  const handleScrollEndDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    lastOffsetXSV.value = e.nativeEvent.contentOffset.x;
    if (Platform.OS === 'web') {
      syncAreaFromOffset(e.nativeEvent.contentOffset.x);
    } else {
      schedulePagerSettle(140);
    }
  }, [lastOffsetXSV, syncAreaFromOffset, schedulePagerSettle]);

  const handleNavigateFromNotifications = useCallback((targetArea: Area, tab?: InvestirTab) => {
    if (tab) {
      setInvestirTab(tab);
      if (tab === 'ofertas') setHasVisitedOfertas(true);
    }
    commitArea(targetArea);
    scrollToPage(targetArea, false);
    animateNotifTo(0);
  }, [setInvestirTab, commitArea, scrollToPage, animateNotifTo]);

  // ── Gesto para ABRIR Menu (arrastar direita em Crédito) e Notificações (arrastar esquerda em Investimento) ──
  const nativeScrollGesture = useMemo(() => Gesture.Native(), []);

  const edgeOpenGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(openPanelState === 'none')
        .simultaneousWithExternalGesture(nativeScrollGesture)
        .activeOffsetX([-10, 10])
        .failOffsetY([-12, 12])
        .onStart(() => {
          'worklet';
          if (isGestureLocked.value || activePanelSV.value !== 0) {
            edgeMode.value = -2;
            return;
          }
          edgeMode.value = 0;
        })
        .onUpdate((e) => {
          'worklet';
          if (isGestureLocked.value || activePanelSV.value !== 0 || edgeMode.value === -2) {
            if (edgeMode.value === 1) menuProgress.value = 0;
            if (edgeMode.value === -1) notifProgress.value = 0;
            edgeMode.value = -2;
            return;
          }
          const w = pageWidthSV.value;
          if (w <= 0) return;

          if (edgeMode.value === 0) {
            if (scrollProgress.value <= 0.03 && e.translationX > 6) {
              edgeMode.value = 1;
            } else if (scrollProgress.value >= 0.97 && e.translationX < -6) {
              edgeMode.value = -1;
            } else if (Math.abs(e.translationX) > 6) {
              edgeMode.value = -2;
              return;
            } else {
              return;
            }
          }

          if (edgeMode.value === 1) {
            if (e.translationX < -4 || scrollProgress.value > 0.04) {
              edgeMode.value = -2;
              menuProgress.value = withTiming(0, { duration: 150 });
              return;
            }
            const next = e.translationX / w;
            menuProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
          } else if (edgeMode.value === -1) {
            if (e.translationX > 4 || scrollProgress.value < 0.96) {
              edgeMode.value = -2;
              notifProgress.value = withTiming(0, { duration: 150 });
              return;
            }
            const next = -e.translationX / w;
            notifProgress.value = next < 0 ? 0 : next > 1 ? 1 : next;
          }
        })
        .onEnd((e) => {
          'worklet';
          if (edgeMode.value === 1) {
            const shouldOpen = menuProgress.value >= SNAP_RATIO || (e.velocityX > VELOCITY_THRESHOLD && menuProgress.value > 0.04);
            if (shouldOpen) {
              activePanelSV.value = 1;
              runOnJS(setActivePanelJS)('menu');
              menuProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
            } else {
              menuProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            }
          } else if (edgeMode.value === -1) {
            const shouldOpen = notifProgress.value >= SNAP_RATIO || (e.velocityX < -VELOCITY_THRESHOLD && notifProgress.value > 0.04);
            if (shouldOpen) {
              activePanelSV.value = -1;
              runOnJS(setActivePanelJS)('notificacoes');
              notifProgress.value = withTiming(1, { duration: OPEN_DURATION, easing: EASE_OUT_CUBIC });
            } else {
              notifProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
            }
          }
          edgeMode.value = 0;
        })
        .onFinalize(() => {
          'worklet';
          if (edgeMode.value === 1 && activePanelSV.value !== 1) {
            menuProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
          } else if (edgeMode.value === -1 && activePanelSV.value !== -1) {
            notifProgress.value = withTiming(0, { duration: CLOSE_DURATION, easing: EASE_OUT_CUBIC });
          }
          if (activePanelSV.value === 0) {
            runOnJS(schedulePagerSettle)(160);
          }
          edgeMode.value = 0;
        }),
    [
      openPanelState,
      nativeScrollGesture,
      isGestureLocked,
      activePanelSV,
      scrollProgress,
      edgeMode,
      pageWidthSV,
      menuProgress,
      notifProgress,
      setActivePanelJS,
      schedulePagerSettle,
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

  // ── Animações paralax + overlay opaco (idênticas ao stack _layout.tsx) ──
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
      {/* Camada principal (Header + Pager Crédito/Investimento) com paralax */}
      <Animated.View
        style={[s.mainLayer, mainParallaxStyle]}
        pointerEvents={openPanelState === 'none' ? 'auto' : 'none'}
      >
        <GlobalHeader />

        <GestureDetector gesture={edgeOpenGesture}>
          <View style={s.pagerWrap} onLayout={handlePagerLayout}>
            <GestureDetector gesture={nativeScrollGesture}>
              <Animated.ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                scrollEnabled={openPanelState === 'none'}
                decelerationRate="fast"
                bounces={false}
                overScrollMode="never"
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={scrollHandler}
                scrollEventThrottle={16}
                onMomentumScrollBegin={handleMomentumScrollBegin}
                onMomentumScrollEnd={handleMomentumScrollEnd}
                onScrollEndDrag={handleScrollEndDrag}
                style={s.pager}
                contentContainerStyle={[
                  s.pagerContent,
                  { width: pageWidth * 2, height: measuredHeight > 0 ? measuredHeight : '100%' },
                ]}
              >
                {/* Página 1: Crédito (Início + Meus empréstimos + Saldo) */}
                <View style={[s.page, { width: pageWidth, height: measuredHeight > 0 ? measuredHeight : '100%' }]}>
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

                {/* Página 2: Investimento (Início + Ofertas) */}
                <View style={[s.page, { width: pageWidth, height: measuredHeight > 0 ? measuredHeight : '100%' }]}>
                  <View style={[s.tabPane, investirTab !== 'carteira' && s.hidden]}>
                    <CarteiraView />
                  </View>
                  {hasVisitedOfertas && (
                    <View style={[s.tabPane, investirTab !== 'ofertas' && s.hidden]}>
                      <OfertasView />
                    </View>
                  )}
                </View>
              </Animated.ScrollView>
            </GestureDetector>
          </View>
        </GestureDetector>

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

const s = StyleSheet.create({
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
  pager: {
    flex: 1,
    width: '100%',
  },
  pagerContent: {
    flexDirection: 'row',
    flexGrow: 0,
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
