/**
 * ScreenLayout primitives — consistent flat screen chrome and bottom CTA bar.
 *
 *  ScreenContainer — full-screen C.bg wrapper with safe-area top inset
 *  ScreenTopBar    — back button (or custom slots) + ScreenTitle
 *  BottomActionBar — fixed bottom action bar with hairline border + safe-area inset
 */
import React from 'react';
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette as C, spacing } from '@/constants/theme';
import { BackButton } from './BackButton';
import { ScreenTitle } from './Typography';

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

      <ScreenTitle
        style={[centered ? s.titleCentered : s.titleFlex]}
        numberOfLines={1}
      >
        {title}
      </ScreenTitle>

      {centered ? (
        <View style={[s.sideSlot, s.sideRight]}>{right}</View>
      ) : (
        right
      )}
    </View>
  );
}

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
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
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
  titleFlex: {
    flex: 1,
    minWidth: 0,
  },
  titleCentered: {
    flex: 1,
    textAlign: 'center',
  },
  ctaBar: {
    paddingHorizontal: spacing[4],
    paddingTop: 14,
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
});
