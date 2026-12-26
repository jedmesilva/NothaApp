/**
 * BackButton — 44×44 borderless icon touch target used as a page back control.
 * Defaults to routing back via expo-router; pass onPress to override.
 */
import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { router } from 'expo-router';
import { palette as C } from '@/constants/theme';
import { ScalePressable } from './ScalePressable';

type Props = {
  onPress?: () => void;
  color?: string;
  bgColor?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function BackButton({
  onPress,
  color = C.ink,
  bgColor = 'transparent',
  size = 22,
  style,
}: Props) {
  return (
    <ScalePressable
      variant="small"
      style={[s.btn, bgColor !== 'transparent' && { backgroundColor: bgColor }, style]}
      onPress={onPress ?? (() => router.back())}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
    >
      <ArrowLeft size={size} color={color} strokeWidth={2} />
    </ScalePressable>
  );
}

const s = StyleSheet.create({
  btn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
