/**
 * Card primitives — Notha DS v2.1 surface levels.
 */
import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { radii, spacing, type AppPalette } from '@/constants/theme';
import { useThemedStyles } from '@/contexts/ThemeContext';

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function DarkCard({ children, style }: CardProps) {
  const s = useThemedStyles(makeStyles);
  return <View style={[s.dark, style]}>{children}</View>;
}

export function LightCard({ children, style }: CardProps) {
  const s = useThemedStyles(makeStyles);
  return <View style={[s.light, style]}>{children}</View>;
}

export function ListCard({ children, style }: CardProps) {
  const s = useThemedStyles(makeStyles);
  return <View style={[s.list, style]}>{children}</View>;
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  dark: {
    alignSelf: 'stretch',
    borderRadius: radii.hero,
    marginHorizontal: spacing[4],
    marginBottom: 14,
    padding: spacing[6],
    backgroundColor: C.heroBg,
    borderWidth: C.isDark ? 1 : 0,
    borderColor: C.heroBorder,
    overflow: 'hidden',
  },
  light: {
    alignSelf: 'stretch',
    borderRadius: radii.card,
    marginHorizontal: spacing[4],
    marginBottom: 14,
    padding: 22,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  list: {
    alignSelf: 'stretch',
    borderRadius: radii.card,
    marginHorizontal: spacing[4],
    marginTop: 14,
    padding: spacing[5],
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
});
