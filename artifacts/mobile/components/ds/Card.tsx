/**
 * Card primitives — Notha DS v2.1 surface levels.
 *
 *  DarkCard  — hero section, #15301f bg, r32, p24, mx16
 *  LightCard — section card, white bg + 1px #d3d6d5 border, r24, p22, mx16
 *  ListCard  — list items,   white bg + 1px #d3d6d5 border, r24, p20, mx16
 */
import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { palette as C, radii, spacing } from '@/constants/theme';

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function DarkCard({ children, style }: CardProps) {
  return <View style={[s.dark, style]}>{children}</View>;
}

export function LightCard({ children, style }: CardProps) {
  return <View style={[s.light, style]}>{children}</View>;
}

export function ListCard({ children, style }: CardProps) {
  return <View style={[s.list, style]}>{children}</View>;
}

const s = StyleSheet.create({
  dark: {
    alignSelf: 'stretch',
    borderRadius: radii.hero,
    marginHorizontal: spacing[4],
    marginBottom: 14,
    padding: spacing[6],
    backgroundColor: C.dark,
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
