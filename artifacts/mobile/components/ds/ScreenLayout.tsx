/**
 * ScreenLayout primitives — consistent flat screen chrome and bottom CTA bar.
 *
 *  ScreenContainer  — full-screen C.bg wrapper with safe-area top inset
 *  ScreenTopBar     — compact fixed 17px header (back button / slots + title)
 *  CollapsingScreen — 28px large scrolling title that fades into a compact
 *                     52px fixed borderless header with gradient fade
 *  FadeScrollView   — ScrollView with smooth top transparent-to-opaque fade
 *  BottomActionBar  — fixed bottom action bar with hairline border + safe-area inset
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Platform,
  StyleProp,
  ViewStyle,
  type ScrollViewProps,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import {
  palette as C,
  fonts,
  fontSize,
  layout,
  spacing,
} from '@/constants/theme';
import { BackButton } from './BackButton';

type ScreenContainerProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  withTopInset?: boolean;
};

export function ScreenContainer({
  children,
  style,
  withTopInset = true,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const topPad = withTopInset ? (Platform.OS === 'web' ? 20 : insets.top) : 0;

  return (
    <View style={[s.screen, { paddingTop: topPad }, style]}>
      {children}
    </View>
  );
}

type ScreenTopBarProps = {
  title: string;
  onBack?: () => void;
  left?: React.ReactNode;
  right?: React.ReactNode;
  centered?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ScreenTopBar({
  title,
  onBack,
  left,
  right,
  centered = false,
  style,
}: ScreenTopBarProps) {
  const leftNode = left ?? (onBack ? <BackButton onPress={onBack} /> : null);

  return (
    <View style={[s.header, centered && s.headerCentered, style]}>
      {centered ? (
        <View style={s.sideSlot}>{leftNode}</View>
      ) : (
        leftNode
      )}

      <Text
        style={[s.compactTitle, centered ? s.titleCentered : s.titleFlex]}
        numberOfLines={1}
      >
        {title}
      </Text>

      {centered ? (
        <View style={[s.sideSlot, s.sideRight]}>{right}</View>
      ) : (
        right
      )}
    </View>
  );
}

export type CollapsingScreenProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  nestedScrollEnabled?: boolean;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  scrollContentStyle?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  withTopInset?: boolean;
  children: React.ReactNode;
};

export function CollapsingScreen({
  title,
  subtitle,
  onBack,
  showBack = true,
  left,
  right,
  nestedScrollEnabled,
  keyboardShouldPersistTaps,
  scrollContentStyle,
  innerStyle,
  footer,
  style,
  withTopInset = true,
  children,
}: CollapsingScreenProps) {
  const insets = useSafeAreaInsets();
  const topPad = withTopInset ? (Platform.OS === 'web' ? 20 : insets.top) : 0;
  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const compactTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [24, 54], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [24, 54],
          [6, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const largeHeaderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 52], [1, 0.25], Extrapolation.CLAMP),
  }));

  const leftNode = left ?? (showBack ? <BackButton onPress={onBack} /> : null);

  return (
    <View style={[s.screen, style]}>
      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={nestedScrollEnabled}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={[
          {
            paddingTop: topPad + 52 + 12,
            paddingBottom: Math.max(insets.bottom, 20) + spacing[6],
          },
          scrollContentStyle,
        ]}
      >
        <View style={[s.collapsingInner, innerStyle]}>
          <Animated.View style={[s.largeHeader, largeHeaderStyle]}>
            <Text style={s.largeTitle}>{title}</Text>
            {subtitle ? <Text style={s.largeSubtitle}>{subtitle}</Text> : null}
          </Animated.View>
          {children}
        </View>
      </Animated.ScrollView>

      <View style={s.collapsingHeaderWrap} pointerEvents="box-none">
        <View style={[s.collapsingTopBar, { paddingTop: topPad }]} pointerEvents="box-none">
          {leftNode}
          <Animated.Text
            style={[s.compactTitle, s.titleFlex, compactTitleStyle]}
            numberOfLines={1}
          >
            {title}
          </Animated.Text>
          {right}
        </View>
        <View style={s.headerFadeSkirt} pointerEvents="none">
          <LinearGradient
            colors={[
              '#FFFFFF',
              'rgba(255, 255, 255, 0.84)',
              'rgba(255, 255, 255, 0.36)',
              'rgba(255, 255, 255, 0)',
            ]}
            locations={[0, 0.32, 0.68, 1]}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
      </View>

      {footer}
    </View>
  );
}

export type FadeScrollViewProps = ScrollViewProps & {
  fadeTop?: boolean;
  fadeHeight?: number;
  containerStyle?: StyleProp<ViewStyle>;
};

export const FadeScrollView = React.forwardRef<ScrollView, FadeScrollViewProps>(
  function FadeScrollView(
    {
      fadeTop = true,
      fadeHeight = 24,
      containerStyle,
      showsVerticalScrollIndicator = false,
      children,
      ...rest
    },
    ref,
  ) {
    return (
      <View style={[s.fadeScrollWrap, containerStyle]}>
        <ScrollView
          ref={ref}
          showsVerticalScrollIndicator={showsVerticalScrollIndicator}
          {...rest}
        >
          {children}
        </ScrollView>
        {fadeTop && (
          <View style={[s.headerFadeOverlay, { height: fadeHeight }]} pointerEvents="none">
            <LinearGradient
              colors={[
                '#FFFFFF',
                'rgba(255, 255, 255, 0.84)',
                'rgba(255, 255, 255, 0.36)',
                'rgba(255, 255, 255, 0)',
              ]}
              locations={[0, 0.32, 0.68, 1]}
              style={StyleSheet.absoluteFillObject}
            />
          </View>
        )}
      </View>
    );
  },
);

type BottomActionBarProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function BottomActionBar({ children, style }: BottomActionBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 18);

  return (
    <View style={[s.ctaBar, { paddingBottom: bottomPad }, style]}>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[2.5],
  },
  headerCentered: {
    justifyContent: 'space-between',
  },
  sideSlot: {
    width: 38,
    minHeight: 38,
    justifyContent: 'center',
  },
  sideRight: {
    alignItems: 'flex-end',
  },
  compactTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: C.ink,
    includeFontPadding: false,
  },
  titleFlex: {
    flex: 1,
    minWidth: 0,
  },
  titleCentered: {
    flex: 1,
    textAlign: 'center',
  },
  collapsingHeaderWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  collapsingTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[2],
    backgroundColor: C.bg,
  },
  headerFadeSkirt: {
    width: '100%',
    height: 24,
  },
  fadeScrollWrap: {
    flex: 1,
    position: 'relative',
  },
  headerFadeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  collapsingInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  largeHeader: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
    paddingBottom: spacing[3],
  },
  largeTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize['6xl'],
    lineHeight: 34,
    letterSpacing: -0.6,
    color: C.ink,
    includeFontPadding: false,
  },
  largeSubtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSize['base+'],
    lineHeight: 21,
    color: C.inkSoft,
    marginTop: spacing[1],
  },
  ctaBar: {
    paddingHorizontal: spacing[4],
    paddingTop: 14,
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
});
