import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Home, HandCoins, Wallet, TrendingUp, Briefcase, Compass } from 'lucide-react-native';
import {
  TAB_CHROME_FADE,
  useArea,
  useTabContentInsets,
  type CreditoTab,
  type InvestirTab,
} from '@/contexts/AreaContext';
import { palette as C, radii } from '@/constants/theme';
import { ScalePressable } from '@/components/ds';

type TabDef<T extends string> = {
  id: T;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
};

const ACTIVE_PILL_BG = '#F1F2F1';
const ICON_SIZE = 22;

const CREDITO_TABS: TabDef<CreditoTab>[] = [
  {
    id: 'inicio',
    label: 'Início',
    renderIcon: (active) => (
      <Home
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
  {
    id: 'emprestimos',
    label: 'Meus empréstimos',
    renderIcon: (active) => (
      <HandCoins
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
  {
    id: 'saldo',
    label: 'Saldo',
    renderIcon: (active) => (
      <Wallet
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
];

const INVESTIR_TABS: TabDef<InvestirTab>[] = [
  {
    id: 'carteira',
    label: 'Dashboard',
    renderIcon: (active) => (
      <TrendingUp
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
  {
    id: 'ativos',
    label: 'Meus ativos',
    renderIcon: (active) => (
      <Briefcase
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
  {
    id: 'ofertas',
    label: 'Ofertas',
    renderIcon: (active) => (
      <Compass
        size={ICON_SIZE}
        color={active ? C.ink : C.inkFaint}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
];

export default function BottomNav() {
  const { bottomPad } = useTabContentInsets();
  const {
    area,
    creditoTab,
    investirTab,
    scrollProgress,
    setCreditoTab,
    setInvestirTab,
  } = useArea();

  const creditoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollProgress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(scrollProgress.value, [0, 0.5], [0, -18], Extrapolation.CLAMP),
      },
    ],
  }));

  const investirStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollProgress.value, [0.55, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(scrollProgress.value, [0.5, 1], [18, 0], Extrapolation.CLAMP),
      },
    ],
  }));

  return (
    <View style={s.wrapper} pointerEvents="box-none">
      <View style={s.fadeWrap} pointerEvents="none">
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0)',
            'rgba(255, 255, 255, 0.36)',
            'rgba(255, 255, 255, 0.84)',
            '#FFFFFF',
          ]}
          locations={[0, 0.32, 0.68, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      </View>

      <View style={[s.footer, { paddingBottom: bottomPad }]}>
        <View style={s.slot}>
          <Animated.View
            style={[s.cluster, creditoStyle]}
            pointerEvents={area === 'credito' ? 'auto' : 'none'}
          >
            {CREDITO_TABS.map((tab) => {
              const isActive = creditoTab === tab.id;
              return (
                <ScalePressable
                  key={tab.id}
                  variant="small"
                  style={[s.iconPill, isActive && s.iconPillActive]}
                  onPress={() => setCreditoTab(tab.id)}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected: isActive }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  {tab.renderIcon(isActive)}
                </ScalePressable>
              );
            })}
          </Animated.View>

          <Animated.View
            style={[s.cluster, investirStyle]}
            pointerEvents={area === 'investir' ? 'auto' : 'none'}
          >
            {INVESTIR_TABS.map((tab) => {
              const isActive = investirTab === tab.id;
              return (
                <ScalePressable
                  key={tab.id}
                  variant="small"
                  style={[s.iconPill, isActive && s.iconPillActive]}
                  onPress={() => setInvestirTab(tab.id)}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected: isActive }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  {tab.renderIcon(isActive)}
                </ScalePressable>
              );
            })}
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  fadeWrap: {
    width: '100%',
    height: TAB_CHROME_FADE,
  },
  footer: {
    width: '100%',
    backgroundColor: C.bg,
    paddingTop: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    width: '100%',
    height: 44,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cluster: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  iconPill: {
    width: 68,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  iconPillActive: {
    backgroundColor: ACTIVE_PILL_BG,
  },
});
