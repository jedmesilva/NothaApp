import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Slot, router, usePathname, useFocusEffect } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  interpolateColor,
  Extrapolation,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Bell, Menu } from 'lucide-react-native';
import GlobalHeader from '@/components/GlobalHeader';
import BottomNav from '@/components/BottomNav';
import CreditoHome from '@/components/CreditoHome';
import CarteiraView from '@/components/CarteiraView';
import OfertasView from '@/components/OfertasView';
import { useArea, type Area } from '@/contexts/AreaContext';
import { palette as C } from '@/constants/theme';

const DRAG_THRESHOLD = 56;
const VELOCITY_THRESHOLD = 450;
const RUBBER_FACTOR = 0.38;
const MAX_PULL = 72;
const TRIGGER_PULL = DRAG_THRESHOLD * RUBBER_FACTOR; // ~21.3px

export default function TabLayout() {
  const { width: windowWidth } = useWindowDimensions();
  const pathname = usePathname();
  const {
    area,
    investirTab,
    scrollProgress,
    isGestureLocked,
    commitArea,
    setInvestirTab,
    registerScrollTo,
  } = useArea();

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth);

  const scrollRef = useRef<Animated.ScrollView>(null);
  const areaRef = useRef<Area>(area);
  const pageWidthRef = useRef<number>(pageWidth);
  const pageWidthSV = useSharedValue<number>(pageWidth);
  const isProgrammaticRef = useRef(false);
  const progTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigatingRef = useRef(false);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasVisitedOfertas, setHasVisitedOfertas] = useState(false);

  // Estado animado do overscroll nas extremidades do snap
  const overscrollX = useSharedValue(0);
  const edgeMode = useSharedValue<0 | 1 | -1>(0); // 1 = início (Crédito -> Menu), -1 = fim (Investir -> Notificações)
  const thresholdCrossed = useSharedValue(false);

  areaRef.current = area;
  pageWidthRef.current = pageWidth;

  useEffect(() => {
    pageWidthSV.value = pageWidth;
  }, [pageWidth, pageWidthSV]);

  useEffect(() => {
    if (investirTab === 'ofertas' && !hasVisitedOfertas) {
      setHasVisitedOfertas(true);
    }
  }, [investirTab, hasVisitedOfertas]);

  const scrollToPage = useCallback((target: Area, animated: boolean) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    if (progTimerRef.current) clearTimeout(progTimerRef.current);
    isProgrammaticRef.current = true;
    if (!animated) {
      scrollProgress.value = target === 'investir' ? 1 : 0;
    }
    scrollRef.current?.scrollTo({ x: target === 'investir' ? w : 0, animated });
    progTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, animated ? 450 : 60);
  }, [scrollProgress]);

  useEffect(() => {
    registerScrollTo((target) => {
      scrollToPage(target, true);
    });
    return () => {
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [registerScrollTo, scrollToPage]);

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

  // Ao voltar de telas internas (Menu, Perfil, Notificações, detalhes), mantém a área alinhada
  useFocusEffect(
    useCallback(() => {
      navigatingRef.current = false;
      overscrollX.value = 0;
      edgeMode.value = 0;
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      const id = requestAnimationFrame(() => {
        scrollToPage(target, false);
      });
      return () => cancelAnimationFrame(id);
    }, [scrollToPage, scrollProgress, overscrollX, edgeMode]),
  );

  // Mantém a página alinhada quando a largura muda (rotação/redimensionamento)
  useEffect(() => {
    if (pageWidth <= 0) return;
    const id = requestAnimationFrame(() => {
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      scrollRef.current?.scrollTo({
        x: target === 'investir' ? pageWidth : 0,
        animated: false,
      });
    });
    return () => cancelAnimationFrame(id);
  }, [pageWidth, scrollProgress]);

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextW = Math.round(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== pageWidthRef.current) {
      setMeasuredWidth(nextW);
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

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      const w = pageWidthSV.value;
      if (w > 0) {
        const raw = event.contentOffset.x / w;
        scrollProgress.value = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      }
    },
  });

  const handleMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticRef.current) {
      isProgrammaticRef.current = false;
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
    }
    syncAreaFromOffset(e.nativeEvent.contentOffset.x);
  }, [syncAreaFromOffset]);

  const handleScrollEndDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS === 'web') {
      syncAreaFromOffset(e.nativeEvent.contentOffset.x);
    }
  }, [syncAreaFromOffset]);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, []);

  const openEdgeScreen = useCallback((target: 'menu' | 'notificacoes') => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    router.push(target === 'menu' ? ('/menu' as any) : ('/notificacoes' as any));
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navigatingRef.current = false;
    }, 600);
  }, []);

  const nativeScrollGesture = useMemo(() => Gesture.Native(), []);

  const edgePanGesture = useMemo(
    () =>
      Gesture.Pan()
        .simultaneousWithExternalGesture(nativeScrollGesture)
        .activeOffsetX([-14, 14])
        .failOffsetY([-12, 12])
        .onStart(() => {
          'worklet';
          thresholdCrossed.value = false;
          if (isGestureLocked.value) {
            edgeMode.value = 0;
            return;
          }
          if (scrollProgress.value <= 0.03) {
            edgeMode.value = 1;
          } else if (scrollProgress.value >= 0.97) {
            edgeMode.value = -1;
          } else {
            edgeMode.value = 0;
          }
        })
        .onUpdate((e) => {
          'worklet';
          if (isGestureLocked.value) {
            edgeMode.value = 0;
            overscrollX.value = 0;
            return;
          }

          if (edgeMode.value === 1) {
            if (e.translationX < -4 || scrollProgress.value > 0.03) {
              edgeMode.value = 0;
              overscrollX.value = withTiming(0, { duration: 150 });
              return;
            }
            if (e.translationX > 0) {
              overscrollX.value = Math.min(MAX_PULL, e.translationX * RUBBER_FACTOR);
              const crossed = e.translationX >= DRAG_THRESHOLD;
              if (crossed && !thresholdCrossed.value) {
                thresholdCrossed.value = true;
                runOnJS(triggerHaptic)();
              } else if (!crossed && thresholdCrossed.value) {
                thresholdCrossed.value = false;
              }
            } else {
              overscrollX.value = 0;
            }
          } else if (edgeMode.value === -1) {
            if (e.translationX > 4 || scrollProgress.value < 0.97) {
              edgeMode.value = 0;
              overscrollX.value = withTiming(0, { duration: 150 });
              return;
            }
            if (e.translationX < 0) {
              overscrollX.value = Math.max(-MAX_PULL, e.translationX * RUBBER_FACTOR);
              const crossed = e.translationX <= -DRAG_THRESHOLD;
              if (crossed && !thresholdCrossed.value) {
                thresholdCrossed.value = true;
                runOnJS(triggerHaptic)();
              } else if (!crossed && thresholdCrossed.value) {
                thresholdCrossed.value = false;
              }
            } else {
              overscrollX.value = 0;
            }
          }
        })
        .onEnd((e) => {
          'worklet';
          if (edgeMode.value === 1 && scrollProgress.value <= 0.03) {
            const shouldOpen =
              e.translationX >= DRAG_THRESHOLD ||
              (e.velocityX > VELOCITY_THRESHOLD && e.translationX > 24);
            if (shouldOpen) {
              runOnJS(openEdgeScreen)('menu');
            }
          } else if (edgeMode.value === -1 && scrollProgress.value >= 0.97) {
            const shouldOpen =
              e.translationX <= -DRAG_THRESHOLD ||
              (e.velocityX < -VELOCITY_THRESHOLD && e.translationX < -24);
            if (shouldOpen) {
              runOnJS(openEdgeScreen)('notificacoes');
            }
          }
        })
        .onFinalize(() => {
          'worklet';
          edgeMode.value = 0;
          thresholdCrossed.value = false;
          overscrollX.value = withTiming(0, { duration: 180 });
        }),
    [
      nativeScrollGesture,
      isGestureLocked,
      scrollProgress,
      edgeMode,
      overscrollX,
      thresholdCrossed,
      triggerHaptic,
      openEdgeScreen,
    ],
  );

  const pagerOverscrollStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: overscrollX.value }],
  }));

  const leftPeekStyle = useAnimatedStyle(() => ({
    opacity: interpolate(overscrollX.value, [4, 18], [0, 1], Extrapolation.CLAMP),
    backgroundColor: interpolateColor(
      overscrollX.value,
      [TRIGGER_PULL - 4, TRIGGER_PULL + 2],
      [C.card, C.dark],
    ),
    borderColor: interpolateColor(
      overscrollX.value,
      [TRIGGER_PULL - 4, TRIGGER_PULL + 2],
      [C.line, C.dark],
    ),
    transform: [
      { translateX: interpolate(overscrollX.value, [0, MAX_PULL], [-16, 4], Extrapolation.CLAMP) },
      { scale: interpolate(overscrollX.value, [0, TRIGGER_PULL, MAX_PULL], [0.75, 1, 1.08], Extrapolation.CLAMP) },
    ],
  }));

  const leftPeekWhiteIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(overscrollX.value, [TRIGGER_PULL - 4, TRIGGER_PULL + 2], [0, 1], Extrapolation.CLAMP),
  }));

  const rightPeekStyle = useAnimatedStyle(() => ({
    opacity: interpolate(overscrollX.value, [-18, -4], [1, 0], Extrapolation.CLAMP),
    backgroundColor: interpolateColor(
      overscrollX.value,
      [-TRIGGER_PULL - 2, -TRIGGER_PULL + 4],
      [C.dark, C.card],
    ),
    borderColor: interpolateColor(
      overscrollX.value,
      [-TRIGGER_PULL - 2, -TRIGGER_PULL + 4],
      [C.dark, C.line],
    ),
    transform: [
      { translateX: interpolate(overscrollX.value, [-MAX_PULL, 0], [-4, 16], Extrapolation.CLAMP) },
      { scale: interpolate(overscrollX.value, [-MAX_PULL, -TRIGGER_PULL, 0], [1.08, 1, 0.75], Extrapolation.CLAMP) },
    ],
  }));

  const rightPeekWhiteIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(overscrollX.value, [-TRIGGER_PULL - 2, -TRIGGER_PULL + 4], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={s.root}>
      <GlobalHeader />

      <GestureDetector gesture={edgePanGesture}>
        <View style={s.pagerWrap} onLayout={handleContainerLayout}>
          {/* Indicador lateral esquerdo (Menu) */}
          <Animated.View style={[s.peekBadge, s.peekLeft, leftPeekStyle]} pointerEvents="none">
            <Menu size={20} color={C.ink} strokeWidth={2} />
            <Animated.View style={[s.peekWhiteIcon, leftPeekWhiteIconStyle]}>
              <Menu size={20} color="#ffffff" strokeWidth={2} />
            </Animated.View>
          </Animated.View>

          {/* Indicador lateral direito (Notificações) */}
          <Animated.View style={[s.peekBadge, s.peekRight, rightPeekStyle]} pointerEvents="none">
            <Bell size={20} color={C.ink} strokeWidth={2} />
            <Animated.View style={[s.peekWhiteIcon, rightPeekWhiteIconStyle]}>
              <Bell size={20} color="#ffffff" strokeWidth={2} />
            </Animated.View>
          </Animated.View>

          <Animated.View style={[s.pagerSlideWrap, pagerOverscrollStyle]}>
            <GestureDetector gesture={nativeScrollGesture}>
              <Animated.ScrollView
                ref={scrollRef}
                horizontal
                pagingEnabled
                snapToInterval={pageWidth}
                snapToAlignment="start"
                decelerationRate="fast"
                disableIntervalMomentum
                bounces={false}
                overScrollMode="never"
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={scrollHandler}
                scrollEventThrottle={16}
                onMomentumScrollEnd={handleMomentumScrollEnd}
                onScrollEndDrag={handleScrollEndDrag}
                style={s.pager}
                contentContainerStyle={[s.pagerContent, { width: pageWidth * 2 }]}
              >
                {/* Página 1: Crédito */}
                <View style={[s.page, { width: pageWidth }]}>
                  <CreditoHome />
                </View>

                {/* Página 2: Área Investir inteira (Início + Ofertas + BottomNav deslizam juntos) */}
                <View style={[s.page, { width: pageWidth }]}>
                  <View style={[s.tabPane, investirTab !== 'carteira' && s.hidden]}>
                    <CarteiraView />
                  </View>
                  {hasVisitedOfertas && (
                    <View style={[s.tabPane, investirTab !== 'ofertas' && s.hidden]}>
                      <OfertasView />
                    </View>
                  )}
                  <BottomNav />
                </View>
              </Animated.ScrollView>
            </GestureDetector>
          </Animated.View>
        </View>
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
  pagerWrap: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
    overflow: 'hidden',
    position: 'relative',
  },
  pagerSlideWrap: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
  },
  pager: {
    flex: 1,
    width: '100%',
  },
  pagerContent: {
    flexDirection: 'row',
    flexGrow: 0,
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
    width: '100%',
  },
  hidden: {
    display: 'none',
  },
  peekBadge: {
    position: 'absolute',
    top: '42%',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  peekLeft: {
    left: 14,
  },
  peekRight: {
    right: 14,
  },
  peekWhiteIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
