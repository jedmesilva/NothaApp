import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, Pressable,
} from 'react-native';
import { CheckCirculoIcon, FecharIcon } from '@/components/icons/NothaIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from '@/components/ds';
import type { ToastState } from '@/contexts/ToastContext';

interface Props {
  toast: ToastState;
  onClose: () => void;
}

export default function GlobalToast({ toast, onClose }: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets     = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const progress   = useRef(new Animated.Value(1)).current;
  const exitAnim   = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.duration ?? 5000;

    translateY.setValue(-120);
    opacity.setValue(0);
    progress.setValue(1);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        damping: 22,
        stiffness: 300,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();

    exitAnim.current = Animated.timing(progress, {
      toValue: 0,
      duration,
      useNativeDriver: false,
    });
    exitAnim.current.start(({ finished }) => {
      if (finished) {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => onClose());
      }
    });

    return () => exitAnim.current?.stop();
  }, [toast?.id]);

  if (!toast) return null;

  const topOffset = Math.max(insets.top, 8) + 8;

  const widthInterp = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Pressable
      style={[StyleSheet.absoluteFill, { justifyContent: 'flex-start' }]}
      onPress={onClose}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[
          s.card,
          { top: topOffset, opacity, transform: [{ translateY }] },
        ]}
        onStartShouldSetResponder={() => true}
      >
        {/* Conteúdo principal */}
        <View style={s.row}>
          {/* Ícone */}
          <View style={s.iconWrap}>
            <CheckCirculoIcon size={20} color={C.green} strokeWidth={2.2} />
          </View>

          {/* Textos */}
          <View style={s.textWrap}>
            <Text style={s.title} numberOfLines={1}>{toast.title}</Text>
            {toast.subtitle ? (
              <Text style={s.subtitle} numberOfLines={2}>{toast.subtitle}</Text>
            ) : null}
          </View>

          {/* Ação ou fechar */}
          {toast.actionLabel && toast.onAction ? (
            <ScalePressable
              style={s.actionBtn}
              onPress={() => { onClose(); toast.onAction?.(); }}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <Text style={s.actionBtnText}>{toast.actionLabel}</Text>
            </ScalePressable>
          ) : (
            <ScalePressable
              variant="small"
              style={s.closeBtn}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <FecharIcon size={15} color={C.inkFaint} strokeWidth={2.2} />
            </ScalePressable>
          )}
        </View>

        {/* Barra de progresso */}
        <View style={s.progressTrack}>
          <Animated.View style={[s.progressFill, { width: widthInterp }]} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  card: {
    position: 'absolute',
    left: spacing[4],
    right: spacing[4],
    backgroundColor: C.cardElevated,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[4] - 2,
  },

  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.greenBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  textWrap: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.base,
    color: C.ink,
    lineHeight: 18,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSize['sm+'],
    color: C.inkSoft,
    lineHeight: 16,
    marginTop: 2,
  },

  actionBtn: {
    flexShrink: 0,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: C.ctaBg,
  },
  actionBtnText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.sm,
    color: C.ctaText,
  },

  closeBtn: {
    flexShrink: 0,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  progressTrack: {
    height: 3,
    backgroundColor: C.line,
  },
  progressFill: {
    height: '100%',
    backgroundColor: C.ctaBg,
  },
});
