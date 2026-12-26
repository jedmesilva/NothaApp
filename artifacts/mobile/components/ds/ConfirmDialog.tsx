/**
 * ConfirmDialog — diálogo de confirmação centralizado do DS.
 */
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { AlertTriangle, HelpCircle } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScalePressable } from './ScalePressable';

type Props = {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

const SPRING_IN  = { damping: 22, stiffness: 340, mass: 0.7 } as const;
const TIMING_OUT = { duration: 160 } as const;

export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel  = 'Cancelar',
  variant      = 'default',
  loading      = false,
  onConfirm,
  onCancel,
}: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const opacity = useSharedValue(0);
  const scale   = useSharedValue(0.88);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 180 });
      scale.value   = withSpring(1, SPRING_IN);
    } else {
      opacity.value = withTiming(0, TIMING_OUT);
      scale.value   = withTiming(0.88, TIMING_OUT);
    }
  }, [visible]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const cardStyle     = useAnimatedStyle(() => ({
    opacity:  opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const isDanger = variant === 'danger';

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={loading ? undefined : onCancel}>
        <Animated.View style={[s.backdrop, backdropStyle]} />
      </TouchableWithoutFeedback>

      <View style={s.center} pointerEvents="box-none">
        <Animated.View style={[s.card, cardStyle]}>
          <View style={[s.iconWrap, isDanger && s.iconWrapDanger]}>
            {isDanger ? (
              <AlertTriangle size={24} color={C.red} strokeWidth={2} />
            ) : (
              <HelpCircle size={24} color={C.inkSoft} strokeWidth={2} />
            )}
          </View>

          <Text style={s.title}>{title}</Text>

          {description ? (
            <Text style={s.description}>{description}</Text>
          ) : null}

          <View style={s.actions}>
            <ScalePressable
              style={s.cancelBtn}
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={s.cancelText}>{cancelLabel}</Text>
            </ScalePressable>

            <ScalePressable
              style={[s.confirmBtn, isDanger && s.confirmBtnDanger, loading && s.btnDisabled]}
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.confirmText}>{confirmLabel}</Text>
              )}
            </ScalePressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: C.scrimHeavy,
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[5],
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: C.cardElevated,
    borderRadius: radii.hero,
    borderWidth: C.isDark ? 1 : 0,
    borderColor: C.line,
    padding: spacing[6],
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: radii.full,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[4],
  },
  iconWrapDanger: {
    backgroundColor: C.redBg,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: fontSize['3xl'],
    color: C.ink,
    textAlign: 'center',
    marginBottom: spacing[2],
    letterSpacing: -0.2,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: fontSize['base+'],
    color: C.inkSoft,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing[2],
  },
  actions: {
    width: '100%',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  cancelBtn: {
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: radii.full,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['lg+'],
    color: C.ink,
  },
  confirmBtn: {
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: radii.full,
    backgroundColor: C.ctaBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDanger: {
    backgroundColor: C.dangerSolidBg,
  },
  confirmText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['lg+'],
    color: C.onDangerSolid,
  },
  btnDisabled: {
    opacity: 0.45,
  },
});
