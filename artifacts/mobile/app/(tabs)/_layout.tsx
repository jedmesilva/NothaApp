import React, { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import {
  View,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Slot, router, usePathname, useFocusEffect } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS,
} from 'react-native-reanimated';
import GlobalHeader from '@/components/GlobalHeader';
import BottomNav from '@/components/BottomNav';
import CreditoHome from '@/components/CreditoHome';
import CarteiraView from '@/components/CarteiraView';
import OfertasView from '@/components/OfertasView';
import MenuView from '@/components/MenuView';
import NotificacoesView from '@/components/NotificacoesView';
import { useArea, type Area, type InvestirTab, type SidePanel } from '@/contexts/AreaContext';
import { palette as C, layout, spacing } from '@/constants/theme';

const PAGE_MENU = 0;
const PAGE_CREDITO = 1;
const PAGE_INVESTIR = 2;
const PAGE_NOTIFICACOES = 3;
const TOTAL_PAGES = 4;

type PageIndex = 0 | 1 | 2 | 3;

export default function TabLayout() {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const {
    area,
    investirTab,
    scrollProgress,
    commitArea,
    setInvestirTab,
    registerScrollTo,
    registerOpenPanel,
  } = useArea();

  const initialTopPad = Platform.OS === 'web' ? 16 : Math.max(insets.top, 8) + 6;
  const estimatedHeaderH = initialTopPad + layout.headerButtonSize + spacing[2];

  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(estimatedHeaderH);
  const [initialPositioned, setInitialPositioned] = useState(Platform.OS === 'ios');

  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth);

  const scrollRef = useRef<Animated.ScrollView>(null);
  const activePageRef = useRef<PageIndex>(area === 'investir' ? PAGE_INVESTIR : PAGE_CREDITO);
  const areaRef = useRef<Area>(area);
  const pageWidthRef = useRef<number>(pageWidth);
  const pageWidthSV = useSharedValue<number>(pageWidth);
  const pagerProgress = useSharedValue<number>(activePageRef.current);
  const isProgrammaticRef = useRef(false);
  const progTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasVisitedOfertas, setHasVisitedOfertas] = useState(false);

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

  const scrollToPageIndex = useCallback((index: PageIndex, animated: boolean) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;

    if (progTimerRef.current) clearTimeout(progTimerRef.current);
    isProgrammaticRef.current = true;
    activePageRef.current = index;

    if (index === PAGE_CREDITO && areaRef.current !== 'credito') {
      commitArea('credito');
    } else if (index === PAGE_INVESTIR && areaRef.current !== 'investir') {
      commitArea('investir');
    }

    if (!animated) {
      pagerProgress.value = index;
      scrollProgress.value = index <= PAGE_CREDITO ? 0 : 1;
    }

    scrollRef.current?.scrollTo({ x: index * w, animated });
    progTimerRef.current = setTimeout(() => {
      isProgrammaticRef.current = false;
    }, animated ? 450 : 60);
  }, [commitArea, pagerProgress, scrollProgress]);

  const scrollToArea = useCallback((target: Area, animated: boolean) => {
    scrollToPageIndex(target === 'investir' ? PAGE_INVESTIR : PAGE_CREDITO, animated);
  }, [scrollToPageIndex]);

  // Posiciona imediatamente na página inicial (Crédito) sem flash do Menu
  useLayoutEffect(() => {
    if (pageWidth <= 0) return;
    const x = activePageRef.current * pageWidth;
    pagerProgress.value = activePageRef.current;
    scrollProgress.value = activePageRef.current <= PAGE_CREDITO ? 0 : 1;
    scrollRef.current?.scrollTo({ x, animated: false });
    if (!initialPositioned) {
      const id = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ x, animated: false });
        setInitialPositioned(true);
      });
      return () => cancelAnimationFrame(id);
    }
  }, [pageWidth, initialPositioned, pagerProgress, scrollProgress]);

  const handleOpenPanel = useCallback((panel: SidePanel) => {
    const cur = activePageRef.current;
    if (panel === 'menu') {
      if (cur === PAGE_CREDITO) {
        scrollToPageIndex(PAGE_MENU, true);
      } else if (cur === PAGE_INVESTIR) {
        // Evita passar por Crédito no meio — abre Menu direto pela esquerda
        router.push('/menu' as any);
      }
    } else {
      if (cur === PAGE_INVESTIR) {
        scrollToPageIndex(PAGE_NOTIFICACOES, true);
      } else if (cur === PAGE_CREDITO) {
        // Evita passar por Investir no meio — abre Notificações direto pela direita
        router.push('/notificacoes' as any);
      }
    }
  }, [scrollToPageIndex]);

  useEffect(() => {
    registerScrollTo((target) => {
      scrollToArea(target, true);
    });
    registerOpenPanel(handleOpenPanel);
    return () => {
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
      if (webSettleTimerRef.current) clearTimeout(webSettleTimerRef.current);
    };
  }, [registerScrollTo, registerOpenPanel, scrollToArea, handleOpenPanel]);

  // Suporta deep links / notificações que navegam para /(tabs)/ofertas ou /(tabs)/carteira
  useEffect(() => {
    if (pathname.endsWith('/ofertas')) {
      setInvestirTab('ofertas');
      setHasVisitedOfertas(true);
      commitArea('investir');
      scrollToPageIndex(PAGE_INVESTIR, false);
    } else if (pathname.endsWith('/carteira')) {
      setInvestirTab('carteira');
      commitArea('investir');
      scrollToPageIndex(PAGE_INVESTIR, false);
    }
  }, [pathname, setInvestirTab, commitArea, scrollToPageIndex]);

  // Ao voltar de telas internas (Perfil, Conta, detalhes), preserva a página ativa (Menu/Crédito/Investir/Notificações)
  useFocusEffect(
    useCallback(() => {
      const target = activePageRef.current;
      pagerProgress.value = target;
      scrollProgress.value = target <= PAGE_CREDITO ? 0 : 1;
      const id = requestAnimationFrame(() => {
        scrollToPageIndex(target, false);
      });
      return () => cancelAnimationFrame(id);
    }, [scrollToPageIndex, pagerProgress, scrollProgress]),
  );

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const nextW = Math.round(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== pageWidthRef.current) {
      setMeasuredWidth(nextW);
    }
  }, []);

  const handleHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0 && h !== headerHeight) {
      setHeaderHeight(h);
    }
  }, [headerHeight]);

  const syncPageFromOffset = useCallback((offsetX: number) => {
    const w = pageWidthRef.current;
    if (w <= 0) return;
    const raw = Math.round(offsetX / w);
    const clamped = Math.max(0, Math.min(TOTAL_PAGES - 1, raw)) as PageIndex;
    activePageRef.current = clamped;
    pagerProgress.value = clamped;
    scrollProgress.value = clamped <= PAGE_CREDITO ? 0 : 1;

    if (clamped === PAGE_CREDITO && areaRef.current !== 'credito') {
      commitArea('credito');
    } else if (clamped === PAGE_INVESTIR && areaRef.current !== 'investir') {
      commitArea('investir');
    }
  }, [commitArea, pagerProgress, scrollProgress]);

  const scheduleWebSettle = useCallback((offsetX: number) => {
    if (webSettleTimerRef.current) clearTimeout(webSettleTimerRef.current);
    webSettleTimerRef.current = setTimeout(() => {
      if (!isProgrammaticRef.current) {
        syncPageFromOffset(offsetX);
      }
    }, 120);
  }, [syncPageFromOffset]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      const w = pageWidthSV.value;
      if (w > 0) {
        const p = event.contentOffset.x / w;
        const clampedP = p < 0 ? 0 : p > TOTAL_PAGES - 1 ? TOTAL_PAGES - 1 : p;
        pagerProgress.value = clampedP;
        const tabP = clampedP - PAGE_CREDITO;
        scrollProgress.value = tabP < 0 ? 0 : tabP > 1 ? 1 : tabP;
        if (Platform.OS === 'web') {
          runOnJS(scheduleWebSettle)(event.contentOffset.x);
        }
      }
    },
  });

  const handleMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticRef.current) {
      isProgrammaticRef.current = false;
      if (progTimerRef.current) clearTimeout(progTimerRef.current);
    }
    syncPageFromOffset(e.nativeEvent.contentOffset.x);
  }, [syncPageFromOffset]);

  const handleScrollEndDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS === 'web') {
      syncPageFromOffset(e.nativeEvent.contentOffset.x);
    }
  }, [syncPageFromOffset]);

  const handleNavigateFromNotifications = useCallback((targetArea: Area, tab?: InvestirTab) => {
    if (tab) {
      setInvestirTab(tab);
      if (tab === 'ofertas') setHasVisitedOfertas(true);
    }
    scrollToArea(targetArea, true);
  }, [setInvestirTab, scrollToArea]);

  // GlobalHeader fica fixo entre Crédito (1) e Investir (2), e desliza junto
  // com a tela quando Menu (0) entra pela esquerda ou Notificações (3) entra pela direita.
  const headerAnimatedStyle = useAnimatedStyle(() => {
    const w = pageWidthSV.value;
    const tx = interpolate(
      pagerProgress.value,
      [PAGE_MENU, PAGE_CREDITO, PAGE_INVESTIR, PAGE_NOTIFICACOES],
      [w, 0, 0, -w],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX: tx }],
    };
  });

  return (
    <View style={s.root} onLayout={handleContainerLayout}>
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
        contentOffset={{ x: pageWidth * PAGE_CREDITO, y: 0 }}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        onScrollEndDrag={handleScrollEndDrag}
        style={[s.pager, !initialPositioned && s.hiddenUntilReady]}
        contentContainerStyle={[s.pagerContent, { width: pageWidth * TOTAL_PAGES }]}
      >
        {/* Página 0: Menu real — surge da esquerda ao arrastar Crédito para a direita */}
        <View style={[s.page, s.menuPage, { width: pageWidth }]}>
          <MenuView onBack={() => scrollToPageIndex(PAGE_CREDITO, true)} />
        </View>

        {/* Página 1: Crédito */}
        <View style={[s.page, { width: pageWidth, paddingTop: headerHeight }]}>
          <CreditoHome />
        </View>

        {/* Página 2: Área Investir (Início + Ofertas + BottomNav deslizam juntos) */}
        <View style={[s.page, { width: pageWidth, paddingTop: headerHeight }]}>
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

        {/* Página 3: Notificações real — surge da direita ao arrastar Investir para a esquerda */}
        <View style={[s.page, s.notifPage, { width: pageWidth }]}>
          <NotificacoesView
            onBack={() => scrollToPageIndex(PAGE_INVESTIR, true)}
            onNavigateTab={handleNavigateFromNotifications}
          />
        </View>
      </Animated.ScrollView>

      {/* Header global flutuante: fixo entre Crédito/Investir e sai junto ao abrir Menu ou Notificações */}
      <Animated.View
        style={[s.headerOverlay, headerAnimatedStyle, !initialPositioned && s.hiddenUntilReady]}
        onLayout={handleHeaderLayout}
      >
        <GlobalHeader />
      </Animated.View>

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
  pager: {
    flex: 1,
    width: '100%',
    backgroundColor: C.bg,
  },
  hiddenUntilReady: {
    opacity: 0,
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
  menuPage: {
    borderRightWidth: 1,
    borderRightColor: C.line,
  },
  notifPage: {
    borderLeftWidth: 1,
    borderLeftColor: C.line,
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  tabPane: {
    flex: 1,
    width: '100%',
  },
  hidden: {
    display: 'none',
  },
});
