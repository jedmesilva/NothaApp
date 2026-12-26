import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Slot, usePathname, useFocusEffect } from 'expo-router';
import Animated, { useSharedValue, useAnimatedScrollHandler } from 'react-native-reanimated';
import GlobalHeader from '@/components/GlobalHeader';
import BottomNav from '@/components/BottomNav';
import CreditoHome from '@/components/CreditoHome';
import CarteiraView from '@/components/CarteiraView';
import OfertasView from '@/components/OfertasView';
import { useArea, type Area } from '@/contexts/AreaContext';
import { palette as C } from '@/constants/theme';

export default function TabLayout() {
  const { width: windowWidth } = useWindowDimensions();
  const pathname = usePathname();
  const {
    area,
    investirTab,
    scrollProgress,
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

  // Ao voltar de telas internas (Menu, Perfil, detalhes), mantém a área alinhada
  useFocusEffect(
    useCallback(() => {
      const target = areaRef.current;
      scrollProgress.value = target === 'investir' ? 1 : 0;
      const id = requestAnimationFrame(() => {
        scrollToPage(target, false);
      });
      return () => cancelAnimationFrame(id);
    }, [scrollToPage, scrollProgress]),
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

  return (
    <View style={s.root}>
      <GlobalHeader />

      <View style={s.pagerWrap} onLayout={handleContainerLayout}>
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
      </View>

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
});
