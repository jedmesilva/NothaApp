import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Briefcase,
} from 'lucide-react-native';
import {
  SaldoIcon,
  EmprestimoP2PIcon,
  MeusEmprestimosIcon,
  TransacoesIcon,
  InvestimentoIcon,
  OfertasInvestimentoIcon,
} from '@/components/icons/NothaIcons';
import {
  TAB_CHROME_FADE,
  useArea,
  useTabContentInsets,
  type SaldoTab,
  type CreditoTab,
  type InvestirTab,
} from '@/contexts/AreaContext';
import { radii, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from '@/components/ds';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';

type TabDef<T extends string> = {
  id: T;
  label: string;
  renderIcon: (active: boolean, activeColor: string, inactiveColor: string) => React.ReactNode;
};

const ICON_SIZE = 22;

const SALDO_TABS: TabDef<SaldoTab>[] = [
  {
    id: 'inicio',
    label: 'Início',
    renderIcon: (active, activeColor, inactiveColor) => (
      <SaldoIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
  {
    id: 'extrato',
    label: 'Extrato',
    renderIcon: (active, activeColor, inactiveColor) => (
      <TransacoesIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
];

const CREDITO_TABS: TabDef<CreditoTab>[] = [
  {
    id: 'inicio',
    label: 'Início',
    renderIcon: (active, activeColor, inactiveColor) => (
      <EmprestimoP2PIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
  {
    id: 'emprestimos',
    label: 'Meus empréstimos',
    renderIcon: (active, activeColor, inactiveColor) => (
      <MeusEmprestimosIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
];

const INVESTIR_TABS: TabDef<InvestirTab>[] = [
  {
    id: 'carteira',
    label: 'Dashboard',
    renderIcon: (active, activeColor, inactiveColor) => (
      <InvestimentoIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
  {
    id: 'ativos',
    label: 'Posições',
    renderIcon: (active, activeColor, inactiveColor) => (
      <Briefcase
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        strokeWidth={active ? 2.25 : 1.8}
      />
    ),
  },
  {
    id: 'ofertas',
    label: 'Ofertas',
    renderIcon: (active, activeColor, inactiveColor) => (
      <OfertasInvestimentoIcon
        size={ICON_SIZE}
        color={active ? activeColor : inactiveColor}
        filled={active}
        strokeWidth={2}
      />
    ),
  },
];

export default function BottomNav() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { bottomPad } = useTabContentInsets();
  const {
    area,
    saldoTab,
    creditoTab,
    investirTab,
    scrollProgress,
    setSaldoTab,
    setCreditoTab,
    setInvestirTab,
  } = useArea();
  const { isInvestorActive } = useIsInvestorActive();

  // scrollProgress: 0 = Saldo, 1 = Crédito, 2 = Investimento (só oculta em Investimento inativo)
  const wrapperStyle = useAnimatedStyle(() => {
    if (isInvestorActive) {
      return {
        opacity: 1,
        transform: [{ translateY: 0 }],
      };
    }
    const p = scrollProgress.value;
    return {
      opacity: interpolate(p, [1, 1.45], [1, 0], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(p, [1, 1.6], [0, 28], Extrapolation.CLAMP),
        },
      ],
    };
  }, [isInvestorActive]);

  const saldoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollProgress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(scrollProgress.value, [0, 0.5], [0, -18], Extrapolation.CLAMP),
      },
    ],
  }));

  const creditoStyle = useAnimatedStyle(() => {
    const p = scrollProgress.value;
    if (!isInvestorActive) {
      return {
        opacity: interpolate(p, [0.55, 1], [0, 1], Extrapolation.CLAMP),
        transform: [
          {
            translateX: interpolate(p, [0.5, 1], [18, 0], Extrapolation.CLAMP),
          },
        ],
      };
    }
    return {
      opacity: interpolate(p, [0.55, 0.95, 1.05, 1.45], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [
        {
          translateX: interpolate(p, [0.5, 1, 1.5], [18, 0, -18], Extrapolation.CLAMP),
        },
      ],
    };
  }, [isInvestorActive]);

  const investirStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollProgress.value, [1.55, 2], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(scrollProgress.value, [1.5, 2], [18, 0], Extrapolation.CLAMP),
      },
    ],
  }));

  const footerInteractive = area === 'saldo' || area === 'credito' || (area === 'investir' && isInvestorActive);

  return (
    <Animated.View
      style={[s.wrapper, wrapperStyle]}
      pointerEvents={footerInteractive ? 'box-none' : 'none'}
    >
      <View style={s.fadeWrap} pointerEvents="none">
        <LinearGradient
          colors={[C.chromeFade0, C.chromeFade1, C.chromeFade2, C.bg]}
          locations={[0, 0.32, 0.68, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      </View>

      <View style={[s.footer, { paddingBottom: bottomPad }]}>
        <View style={s.slot}>
          <Animated.View
            style={[s.cluster, saldoStyle]}
            pointerEvents={area === 'saldo' ? 'auto' : 'none'}
          >
            {SALDO_TABS.map((tab) => {
              const isActive = saldoTab === tab.id;
              return (
                <ScalePressable
                  key={tab.id}
                  variant="small"
                  style={[s.iconPill, isActive && s.iconPillActive]}
                  onPress={() => setSaldoTab(tab.id)}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected: isActive }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  {tab.renderIcon(isActive, C.ink, C.inkFaint)}
                </ScalePressable>
              );
            })}
          </Animated.View>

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
                  {tab.renderIcon(isActive, C.ink, C.inkFaint)}
                </ScalePressable>
              );
            })}
          </Animated.View>

          {isInvestorActive && (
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
                    {tab.renderIcon(isActive, C.ink, C.inkFaint)}
                  </ScalePressable>
                );
              })}
            </Animated.View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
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
    backgroundColor: C.pillActiveBg,
  },
});
