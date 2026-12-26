/**
 * ScalePressable — Notha Design System v2.4 tactile press feedback primitive.
 *
 * Matches the DS v2.4 specification:
 *  - variant="default" (.toque / button)  → scale(0.97), 120ms ease-out
 *  - variant="small"   (.toque-p / icon)  → scale(0.90), 120ms ease-out
 *
 * Drop-in replacement for TouchableOpacity using a single animated Pressable node
 * so flex, padding, margin, borders, and radius behave identically on native & web.
 */
import React, { useRef, useCallback } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { touch } from '@/constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ScalePressableProps = Omit<PressableProps, 'style'> & {
  /** 'default' = 0.97 (buttons/cards/rows), 'small' = 0.9 (circular/icon buttons) */
  variant?: 'default' | 'small';
  /** Optional override for pressed scale value */
  scaleTo?: number;
  /** Compatibility prop — ignored because DS v2.4 uses pure scale feedback */
  activeOpacity?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export function ScalePressable({
  variant = 'default',
  scaleTo,
  activeOpacity: _activeOpacity,
  disabled,
  style,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: ScalePressableProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const targetScale = scaleTo ?? (variant === 'small' ? touch.scaleSmall : touch.scale);

  const animateTo = useCallback(
    (value: number) => {
      Animated.timing(scaleAnim, {
        toValue: value,
        duration: touch.duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    },
    [scaleAnim],
  );

  const handlePressIn = useCallback(
    (e: GestureResponderEvent) => {
      if (!disabled) {
        animateTo(targetScale);
      }
      onPressIn?.(e);
    },
    [disabled, animateTo, targetScale, onPressIn],
  );

  const handlePressOut = useCallback(
    (e: GestureResponderEvent) => {
      animateTo(1);
      onPressOut?.(e);
    },
    [animateTo, onPressOut],
  );

  const flattened = style ? StyleSheet.flatten(style) : undefined;
  const baseTransform = flattened?.transform;
  const mergedTransform = Array.isArray(baseTransform)
    ? [...baseTransform, { scale: scaleAnim }]
    : [{ scale: scaleAnim }];

  const webCursorStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          cursor: disabled ? 'default' : 'pointer',
          userSelect: 'none',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        style,
        webCursorStyle,
        { transform: mergedTransform as any },
      ]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
