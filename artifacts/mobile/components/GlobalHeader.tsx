import React, { useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Menu, Bell } from 'lucide-react-native';
import {
  SaldoIcon,
  EmprestimoP2PIcon,
  InvestimentoIcon,
  type NothaIconProps,
} from '@/components/icons/NothaIcons';
import {
  TAB_CHROME_FADE,
  useArea,
  useTabContentInsets,
  type Area,
} from '@/contexts/AreaContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from '@/components/ds';

const TOGGLE_PADDING = 3;
const TOGGLE_MAX_W = 268;
const INACTIVE_MIN_W = 38;
const INACTIVE_MAX_W = 46;
const ICON_SIZE = 19;
const ICON_LABEL_GAP = 6;

interface NavSegmentDef {
  id: Area;
  index: 0 | 1 | 2;
  label: string;
  Icon: React.ComponentType<NothaIconProps>;
  estimatedLabelW: number;
}

const SEGMENTS: NavSegmentDef[] = [
  { id: 'saldo', index: 0, label: 'Saldo', Icon: SaldoIcon, estimatedLabelW: 36 },
  { id: 'credito', index: 1, label: 'Crédito', Icon: EmprestimoP2PIcon, estimatedLabelW: 48 },
  { id: 'investir', index: 2, label: 'Investimento', Icon: InvestimentoIcon, estimatedLabelW: 84 },
];

function getBaseWidth(innerW: number): number {
  'worklet';
  return Math.max(INACTIVE_MIN_W, Math.min(INACTIVE_MAX_W, innerW * 0.19));
}

function getIconXForState(
  itemIndex: 0 | 1 | 2,
  state: 0 | 1 | 2,
  innerW: number,
  labelW: number,
): number {
  'worklet';
  const baseW = getBaseWidth(innerW);
  const activeW = Math.max(baseW, innerW - baseW * 2);

  // Item ativo neste estado: centraliza [ícone + gap + label] dentro da pílula ativa
  if (itemIndex === state) {
    const maxLabel = Math.max(0, activeW - ICON_SIZE - ICON_LABEL_GAP - 14);
    const effLabel = Math.min(labelW, maxLabel);
    const groupW = ICON_SIZE + ICON_LABEL_GAP + effLabel;
    const slotLeft = itemIndex * baseW;
    return slotLeft + (activeW - groupW) / 2;
  }

  // Item inativo neste estado: centraliza apenas o ícone no slot compacto
  let slotLeft = 0;
  if (itemIndex === 0) {
    slotLeft = 0;
  } else if (itemIndex === 1) {
    slotLeft = state === 0 ? activeW : baseW;
  } else {
    slotLeft = baseW + activeW;
  }
  return slotLeft + (baseW - ICON_SIZE) / 2;
}

interface ToggleVisualProps {
  def: NavSegmentDef;
  scrollProgress: SharedValue<number>;
  innerWSV: SharedValue<number>;
  labelWSV: SharedValue<number>;
  activeColor: string;
  inactiveColor: string;
  compactFont: boolean;
  onMeasureLabel: (width: number) => void;
}

/**
 * Camada puramente visual e 100% compositada na GPU (somente `transform` e `opacity`).
 * Não anima `width`, `left`, `maxWidth` ou `marginLeft` — zero recalculo de layout Yoga
 * durante o arraste do pager.
 */
function ToggleSegmentVisual({
  def,
  scrollProgress,
  innerWSV,
  labelWSV,
  activeColor,
  inactiveColor,
  compactFont,
  onMeasureLabel,
}: ToggleVisualProps) {
  const s = useThemedStyles(makeStyles);
  const { Icon } = def;

  const iconWrapStyle = useAnimatedStyle(() => {
    const innerW = innerWSV.value;
    const labelW = labelWSV.value;
    const p = scrollProgress.value;
    const x0 = getIconXForState(def.index, 0, innerW, labelW);
    const x1 = getIconXForState(def.index, 1, innerW, labelW);
    const x2 = getIconXForState(def.index, 2, innerW, labelW);
    return {
      transform: [
        { translateX: interpolate(p, [0, 1, 2], [x0, x1, x2], Extrapolation.CLAMP) },
      ],
    };
  }, [def.index]);

  const activeIconOpacity = useAnimatedStyle(() => {
    const w = Math.max(0, 1 - Math.abs(scrollProgress.value - def.index));
    return {
      opacity: interpolate(w, [0.18, 0.72], [0, 1], Extrapolation.CLAMP),
    };
  }, [def.index]);

  const inactiveIconOpacity = useAnimatedStyle(() => {
    const w = Math.max(0, 1 - Math.abs(scrollProgress.value - def.index));
    return {
      opacity: interpolate(w, [0.18, 0.72], [1, 0], Extrapolation.CLAMP),
    };
  }, [def.index]);

  const labelStyle = useAnimatedStyle(() => {
    const innerW = innerWSV.value;
    const labelW = labelWSV.value;
    const w = Math.max(0, 1 - Math.abs(scrollProgress.value - def.index));
    const activeIconX = getIconXForState(def.index, def.index, innerW, labelW);
    const restX = activeIconX + ICON_SIZE + ICON_LABEL_GAP;
    const slideOffset = interpolate(w, [0, 1], [-8, 0], Extrapolation.CLAMP);
    return {
      opacity: interpolate(w, [0.45, 0.92], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateX: restX + slideOffset }],
    };
  }, [def.index]);

  const handleLabelLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      onMeasureLabel(w);
    }
  }, [onMeasureLabel]);

  return (
    <>
      <Animated.View style={[s.iconBox, iconWrapStyle]} pointerEvents="none">
        <Animated.View style={[s.iconLayer, inactiveIconOpacity]}>
          <Icon size={ICON_SIZE} color={inactiveColor} filled={false} strokeWidth={2} />
        </Animated.View>
        <Animated.View style={[s.iconLayer, activeIconOpacity]}>
          <Icon size={ICON_SIZE} color={activeColor} filled={true} strokeWidth={2} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[s.labelAbs, labelStyle]} pointerEvents="none">
        <Text
          onLayout={handleLabelLayout}
          numberOfLines={1}
          style={[
            s.tabLabel,
            compactFont && s.tabLabelCompact,
            { color: activeColor },
          ]}
        >
          {def.label}
        </Text>
      </Animated.View>
    </>
  );
}

export default function GlobalHeader() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const { topPad } = useTabContentInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { area, scrollProgress, scrollToArea, openPanel } = useArea();
  const { user } = useAuth();
  const { data: notifData } = useNotifications(Boolean(user));
  const hasUnreadNotifs = (notifData?.unreadCount ?? 0) > 0;

  const estimatedOuterW = Math.min(
    TOGGLE_MAX_W,
    Math.max(180, windowWidth - spacing[4] * 2 - spacing[3] * 2 - layout.headerButtonSize * 2),
  );
  const innerWSV = useSharedValue(Math.max(140, estimatedOuterW - TOGGLE_PADDING * 2));
  const labelW0 = useSharedValue(SEGMENTS[0].estimatedLabelW);
  const labelW1 = useSharedValue(SEGMENTS[1].estimatedLabelW);
  const labelW2 = useSharedValue(SEGMENTS[2].estimatedLabelW);

  const labelSVs = [labelW0, labelW1, labelW2] as const;
  const compactFont = windowWidth < 380;

  const [measuredInnerW, setMeasuredInnerW] = React.useState(
    Math.max(140, estimatedOuterW - TOGGLE_PADDING * 2),
  );

  const handleToggleLayout = useCallback((e: LayoutChangeEvent) => {
    const innerW = Math.max(0, e.nativeEvent.layout.width - TOGGLE_PADDING * 2);
    if (innerW > 0) {
      innerWSV.value = innerW;
      setMeasuredInnerW((prev) => (Math.abs(prev - innerW) > 0.5 ? innerW : prev));
    }
  }, [innerWSV]);

  const handleMeasure0 = useCallback((w: number) => { labelW0.value = w; }, [labelW0]);
  const handleMeasure1 = useCallback((w: number) => { labelW1.value = w; }, [labelW1]);
  const handleMeasure2 = useCallback((w: number) => { labelW2.value = w; }, [labelW2]);
  const measureHandlers = [handleMeasure0, handleMeasure1, handleMeasure2] as const;

  const baseW = Math.max(INACTIVE_MIN_W, Math.min(INACTIVE_MAX_W, measuredInnerW * 0.19));
  const activeW = Math.max(baseW, measuredInnerW - baseW * 2);

  // Pílula com largura fixa e movimento exclusivo por translateX (GPU)
  const pillStyle = useAnimatedStyle(() => {
    const innerW = innerWSV.value;
    const bW = getBaseWidth(innerW);
    const p = scrollProgress.value < 0 ? 0 : scrollProgress.value > 2 ? 2 : scrollProgress.value;
    return {
      transform: [{ translateX: p * bW }],
    };
  });

  return (
    <View style={s.wrapper} pointerEvents="box-none">
      <View style={[s.outer, { paddingTop: topPad }]} pointerEvents="box-none">
        <View style={s.header} pointerEvents="box-none">
          {/* Menu */}
          <ScalePressable
            variant="small"
            style={s.iconBtn}
            onPress={() => openPanel('menu')}
            accessibilityRole="button"
            accessibilityLabel="Abrir menu"
          >
            <Menu size={21} color={C.ink} strokeWidth={2} />
          </ScalePressable>

          {/* Toggle global Saldo / Crédito / Investimento (GPU-composited) */}
          <View style={s.tabSlot} pointerEvents="box-none">
            <View style={s.tabWrap} onLayout={handleToggleLayout}>
              <Animated.View
                style={[s.activePill, { width: activeW }, pillStyle]}
                pointerEvents="none"
              />

              {/* Camada visual animada apenas com transform/opacity */}
              <View style={s.visualLayer} pointerEvents="none">
                {SEGMENTS.map((def, i) => (
                  <ToggleSegmentVisual
                    key={def.id}
                    def={def}
                    scrollProgress={scrollProgress}
                    innerWSV={innerWSV}
                    labelWSV={labelSVs[i]}
                    activeColor={C.ctaText}
                    inactiveColor={C.inkSoft}
                    compactFont={compactFont}
                    onMeasureLabel={measureHandlers[i]}
                  />
                ))}
              </View>

              {/* Camada de toque estática (não recalcula durante o drag) */}
              <View style={s.hitLayer}>
                {SEGMENTS.map((def) => {
                  const selected = area === def.id;
                  return (
                    <Pressable
                      key={def.id}
                      style={[s.hitBtn, { width: selected ? activeW : baseW }]}
                      onPress={() => scrollToArea(def.id)}
                      accessibilityRole="tab"
                      accessibilityLabel={def.label}
                      accessibilityState={{ selected }}
                    />
                  );
                })}
              </View>
            </View>
          </View>

          {/* Bell */}
          <ScalePressable
            variant="small"
            style={s.iconBtn}
            onPress={() => openPanel('notificacoes')}
            accessibilityRole="button"
            accessibilityLabel="Notificações"
          >
            <Bell size={21} color={C.ink} strokeWidth={2} />
            {hasUnreadNotifs && <View style={s.bellDot} />}
          </ScalePressable>
        </View>
      </View>

      <View style={s.fadeWrap} pointerEvents="none">
        <LinearGradient
          colors={[C.bg, C.chromeFade2, C.chromeFade1, C.chromeFade0]}
          locations={[0, 0.32, 0.68, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  outer: {
    width: '100%',
    backgroundColor: C.bg,
    paddingBottom: spacing[2],
  },
  fadeWrap: {
    width: '100%',
    height: TAB_CHROME_FADE,
  },
  header: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  iconBtn: {
    width: layout.headerButtonSize,
    height: layout.headerButtonSize,
    borderRadius: layout.headerButtonSize / 2,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tabSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabWrap: {
    position: 'relative',
    width: '100%',
    maxWidth: TOGGLE_MAX_W,
    height: layout.headerButtonSize,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: radii.full,
    padding: TOGGLE_PADDING,
    overflow: 'hidden',
  },
  activePill: {
    position: 'absolute',
    top: TOGGLE_PADDING,
    bottom: TOGGLE_PADDING,
    left: TOGGLE_PADDING,
    borderRadius: radii.full,
    backgroundColor: C.ctaBg,
  },
  visualLayer: {
    position: 'absolute',
    top: TOGGLE_PADDING,
    bottom: TOGGLE_PADDING,
    left: TOGGLE_PADDING,
    right: TOGGLE_PADDING,
    justifyContent: 'center',
    zIndex: 1,
  },
  iconBox: {
    position: 'absolute',
    left: 0,
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  iconLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelAbs: {
    position: 'absolute',
    left: 0,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
  tabLabelCompact: {
    fontSize: fontSize.sm,
  },
  hitLayer: {
    flex: 1,
    flexDirection: 'row',
    zIndex: 2,
  },
  hitBtn: {
    height: '100%',
    borderRadius: radii.full,
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.focus,
    borderWidth: 1.5,
    borderColor: C.card,
  },
});
