import React, { useCallback } from 'react';
import {
  View,
  StyleSheet,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Menu, Bell, Wallet, CreditCard, TrendingUp, type LucideIcon } from 'lucide-react-native';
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
const ICON_SIZE = 17;

interface NavSegmentDef {
  id: Area;
  index: 0 | 1 | 2;
  label: string;
  Icon: LucideIcon;
}

const SEGMENTS: NavSegmentDef[] = [
  { id: 'saldo', index: 0, label: 'Saldo', Icon: Wallet },
  { id: 'credito', index: 1, label: 'Crédito', Icon: CreditCard },
  { id: 'investir', index: 2, label: 'Investimento', Icon: TrendingUp },
];

function computeSegmentGeometry(innerW: number, progress: number) {
  'worklet';
  const clamped = progress < 0 ? 0 : progress > 2 ? 2 : progress;
  const baseW = Math.max(INACTIVE_MIN_W, Math.min(INACTIVE_MAX_W, innerW * 0.19));
  const extraTotal = Math.max(0, innerW - baseW * 3);
  const w0 = Math.max(0, 1 - Math.abs(clamped - 0));
  const w1 = Math.max(0, 1 - Math.abs(clamped - 1));
  const w2 = Math.max(0, 1 - Math.abs(clamped - 2));
  const width0 = baseW + w0 * extraTotal;
  const width1 = baseW + w1 * extraTotal;
  const width2 = baseW + w2 * extraTotal;
  return {
    clamped,
    baseW,
    extraTotal,
    weights: [w0, w1, w2] as const,
    widths: [width0, width1, width2] as const,
    lefts: [0, width0, width0 + width1] as const,
  };
}

interface ToggleSegmentProps {
  def: NavSegmentDef;
  selected: boolean;
  scrollProgress: SharedValue<number>;
  innerWSV: SharedValue<number>;
  activeColor: string;
  inactiveColor: string;
  onPress: (area: Area) => void;
}

function ToggleSegment({
  def,
  selected,
  scrollProgress,
  innerWSV,
  activeColor,
  inactiveColor,
  onPress,
}: ToggleSegmentProps) {
  const s = useThemedStyles(makeStyles);

  const slotStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    return {
      left: TOGGLE_PADDING + geom.lefts[def.index],
      width: geom.widths[def.index],
    };
  }, [def.index]);

  const activeIconStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    const w = geom.weights[def.index];
    return {
      opacity: interpolate(w, [0.15, 0.7], [0, 1], Extrapolation.CLAMP),
    };
  }, [def.index]);

  const inactiveIconStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    const w = geom.weights[def.index];
    return {
      opacity: interpolate(w, [0.15, 0.7], [1, 0], Extrapolation.CLAMP),
    };
  }, [def.index]);

  const labelWrapStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    const w = geom.weights[def.index];
    const maxLabel = Math.max(0, geom.extraTotal + geom.baseW - ICON_SIZE - 18);
    return {
      maxWidth: w * maxLabel,
      marginLeft: w * 6,
      opacity: interpolate(w, [0.28, 0.82], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(w, [0, 1], [-4, 0], Extrapolation.CLAMP) }],
    };
  }, [def.index]);

  const labelColorStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    const w = geom.weights[def.index];
    return {
      color: interpolateColor(w, [0.2, 0.8], [inactiveColor, activeColor]),
    };
  }, [def.index, activeColor, inactiveColor]);

  const { Icon } = def;

  return (
    <Animated.View style={[s.tabSlotItem, slotStyle]}>
      <ScalePressable
        style={s.tabBtn}
        onPress={() => onPress(def.id)}
        accessibilityRole="tab"
        accessibilityLabel={def.label}
        accessibilityState={{ selected }}
      >
        <View style={s.iconBox}>
          <Animated.View style={[s.iconLayer, inactiveIconStyle]}>
            <Icon size={ICON_SIZE} color={inactiveColor} strokeWidth={2} />
          </Animated.View>
          <Animated.View style={[s.iconLayer, activeIconStyle]}>
            <Icon size={ICON_SIZE} color={activeColor} strokeWidth={2.2} />
          </Animated.View>
        </View>

        <Animated.View style={[s.labelClip, labelWrapStyle]}>
          <Animated.Text
            style={[s.tabLabel, labelColorStyle]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {def.label}
          </Animated.Text>
        </Animated.View>
      </ScalePressable>
    </Animated.View>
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

  const handleToggleLayout = useCallback((e: LayoutChangeEvent) => {
    const innerW = Math.max(0, e.nativeEvent.layout.width - TOGGLE_PADDING * 2);
    if (innerW > 0) {
      innerWSV.value = innerW;
    }
  }, [innerWSV]);

  const pillStyle = useAnimatedStyle(() => {
    const geom = computeSegmentGeometry(innerWSV.value, scrollProgress.value);
    return {
      width: geom.baseW + geom.extraTotal,
      transform: [{ translateX: geom.clamped * geom.baseW }],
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

          {/* Centered Saldo / Crédito / Investimento expanding toggle */}
          <View style={s.tabSlot} pointerEvents="box-none">
            <View style={s.tabWrap} onLayout={handleToggleLayout}>
              <Animated.View style={[s.activePill, pillStyle]} pointerEvents="none" />

              {SEGMENTS.map((def) => (
                <ToggleSegment
                  key={def.id}
                  def={def}
                  selected={area === def.id}
                  scrollProgress={scrollProgress}
                  innerWSV={innerWSV}
                  activeColor={C.ctaText}
                  inactiveColor={C.inkSoft}
                  onPress={scrollToArea}
                />
              ))}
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
  tabSlotItem: {
    position: 'absolute',
    top: TOGGLE_PADDING,
    bottom: TOGGLE_PADDING,
    zIndex: 1,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    position: 'relative',
    flexShrink: 0,
  },
  iconLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelClip: {
    overflow: 'hidden',
    flexShrink: 1,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.semibold,
    includeFontPadding: false,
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
