/**
 * ModalSheet — bottom-sheet animado com Reanimated + Gesture Handler.
 *
 * Features:
 *   - GestureHandlerRootView próprio dentro do Modal (obrigatório em portais/Android)
 *   - Entrada com spring / saída com timing suave
 *   - Backdrop com opacidade animada proporcional ao arrasto
 *   - Drag-to-dismiss em todo o sheet (e na alça) com posição, velocidade e rubber-band
 *   - Tap no backdrop fecha o sheet
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette as C, radii } from '@/constants/theme';

const SPRING: Parameters<typeof withSpring>[1] = {
  damping: 34,
  stiffness: 380,
  mass: 0.8,
};
const OPEN_BACKDROP_MS = 220;
const OUT_MS = 220;
const DISMISS_PX = 80;
const DISMISS_VEL = 700;
const EASE_OUT = Easing.out(Easing.cubic);

type Props = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  bottomPad?: number;
  bgColor?: string;
  style?: ViewStyle;
  grabber?: boolean;
};

export function ModalSheet({
  visible,
  onClose,
  children,
  bottomPad,
  bgColor = C.card,
  style,
  grabber = true,
}: Props) {
  const { height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const botPad =
    bottomPad ??
    (Platform.OS === 'web' ? 28 : insets.bottom > 0 ? insets.bottom + 12 : 28);

  const [mounted, setMounted] = useState(visible);

  const fallbackH = screenH || 800;
  const translateY = useSharedValue(fallbackH);
  const backdropOpacity = useSharedValue(0);
  const sheetHSV = useSharedValue(fallbackH);
  const isClosingSV = useSharedValue(false);

  const closing = useRef(false);
  const mountedRef = useRef(mounted);
  mountedRef.current = mounted;

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleDismissed = useCallback(() => {
    setMounted(false);
    closing.current = false;
    isClosingSV.value = false;
    onCloseRef.current();
  }, [isClosingSV]);

  const animateOut = useCallback(() => {
    const targetY = Math.max(sheetHSV.value, 320);
    isClosingSV.value = true;
    backdropOpacity.value = withTiming(0, { duration: OUT_MS, easing: EASE_OUT });
    translateY.value = withTiming(
      targetY,
      { duration: OUT_MS, easing: EASE_OUT },
      (finished) => {
        if (finished) {
          runOnJS(handleDismissed)();
        }
      },
    );
  }, [backdropOpacity, handleDismissed, isClosingSV, sheetHSV, translateY]);

  const dismiss = useCallback(() => {
    if (!mountedRef.current || closing.current) return;
    closing.current = true;
    animateOut();
  }, [animateOut]);

  // Abre o sheet ao montar
  useEffect(() => {
    if (!mounted) return;
    closing.current = false;
    isClosingSV.value = false;
    const startY = Math.max(sheetHSV.value, 320);
    translateY.value = startY;
    backdropOpacity.value = 0;
    const id = requestAnimationFrame(() => {
      translateY.value = withSpring(0, SPRING);
      backdropOpacity.value = withTiming(1, { duration: OPEN_BACKDROP_MS, easing: EASE_OUT });
    });
    return () => cancelAnimationFrame(id);
  }, [mounted, backdropOpacity, isClosingSV, sheetHSV, translateY]);

  // Reage a mudanças externas de visible (sem disparar onClose ao montar fechado)
  useEffect(() => {
    if (visible) {
      setMounted(true);
    } else if (mountedRef.current) {
      dismiss();
    }
  }, [visible, dismiss]);

  // ── Gesto de arrastar para baixo ─────────────────────────────────────────
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([6, 9999])
        .failOffsetX([-20, 20])
        .onUpdate((e) => {
          'worklet';
          if (isClosingSV.value) return;
          const h = sheetHSV.value > 0 ? sheetHSV.value : 600;
          if (e.translationY >= 0) {
            translateY.value = e.translationY;
            backdropOpacity.value = Math.max(0, 1 - e.translationY / h);
          } else {
            // Resistência suave (rubber-band) ao puxar para cima
            translateY.value = e.translationY * 0.12;
            backdropOpacity.value = 1;
          }
        })
        .onEnd((e) => {
          'worklet';
          if (isClosingSV.value) return;
          const h = sheetHSV.value > 0 ? sheetHSV.value : 600;
          const threshold = Math.min(DISMISS_PX, h * 0.25);
          const shouldDismiss =
            e.translationY > threshold || (e.velocityY > DISMISS_VEL && e.translationY > 12);
          if (shouldDismiss) {
            isClosingSV.value = true;
            runOnJS(dismiss)();
          } else {
            translateY.value = withSpring(0, SPRING);
            backdropOpacity.value = withTiming(1, { duration: OPEN_BACKDROP_MS, easing: EASE_OUT });
          }
        })
        .onFinalize(() => {
          'worklet';
          if (!isClosingSV.value) {
            translateY.value = withSpring(0, SPRING);
            backdropOpacity.value = withTiming(1, { duration: OPEN_BACKDROP_MS, easing: EASE_OUT });
          }
        }),
    [backdropOpacity, dismiss, isClosingSV, sheetHSV, translateY],
  );

  // ── Estilos animados ─────────────────────────────────────────────────────
  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <GestureHandlerRootView style={s.root}>
        {/* Backdrop com opacidade animada */}
        <Animated.View style={[s.backdrop, backdropAnimStyle]}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={dismiss} />
        </Animated.View>

        {/* Sheet arrastável */}
        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              s.sheet,
              { backgroundColor: bgColor, paddingBottom: botPad },
              style,
              sheetAnimStyle,
            ]}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              if (h > 0) {
                sheetHSV.value = h;
              }
            }}
          >
            {grabber && (
              <View style={s.grabberArea}>
                <View style={s.grabber} />
              </View>
            )}
            {children}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: C.scrim,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    borderTopLeftRadius: radii.hero,
    borderTopRightRadius: radii.hero,
    padding: 24,
    paddingTop: 12,
    ...(Platform.OS === 'web'
      ? ({
          touchAction: 'none',
          userSelect: 'none',
        } as unknown as ViewStyle)
      : null),
  },
  grabberArea: {
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 16,
    ...(Platform.OS === 'web'
      ? ({ cursor: 'grab' } as unknown as ViewStyle)
      : null),
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: C.line,
  },
});
