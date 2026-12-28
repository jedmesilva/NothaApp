/**
 * Button primitives — Notha DS v2.1 (pill radius, 54px height, Plus Jakarta Sans 600).
 */
import React from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { ScalePressable } from './ScalePressable';
import {
  type LucideIcon,
  Copy,
  AlertTriangle,
  Info,
} from 'lucide-react-native';
import {
  SetaBaixoIcon,
  SetaCimaIcon,
  SetaDireitaIcon,
  AdicionarIcon,
  CheckIcon,
  CheckCirculoIcon,
  type NothaIconProps,
} from '@/components/icons/NothaIcons';
import { radii, fontSize, fonts, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

type ButtonIcon = LucideIcon | React.ComponentType<NothaIconProps>;

function renderLucideOrNamed(
  icon: ButtonIcon | string | undefined,
  size: number,
  color: string,
) {
  if (!icon) return null;
  if (typeof icon !== 'string') {
    const Component = icon;
    return <Component size={size} color={color} strokeWidth={2} />;
  }
  const map: Record<string, ButtonIcon> = {
    'arrow-down': SetaBaixoIcon,
    'arrow-up': SetaCimaIcon,
    'arrow-right': SetaDireitaIcon,
    plus: AdicionarIcon,
    copy: Copy,
    check: CheckIcon,
    'check-circle': CheckCirculoIcon,
    'alert-triangle': AlertTriangle,
    info: Info,
  };
  const Comp = map[icon.toLowerCase()] ?? AdicionarIcon;
  return <Comp size={size} color={color} strokeWidth={2} />;
}

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle;
};
export function PrimaryButton({ label, onPress, disabled, style }: PrimaryButtonProps) {
  const s = useThemedStyles(makeStyles);
  return (
    <ScalePressable
      style={[s.primary, disabled && s.primaryDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text style={[s.primaryText, disabled && s.primaryTextDisabled]}>{label}</Text>
    </ScalePressable>
  );
}

type DarkButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: ButtonIcon | string;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'dark' | 'success';
  style?: StyleProp<ViewStyle>;
};
export function DarkButton({
  label,
  onPress,
  icon,
  disabled = false,
  loading = false,
  variant = 'dark',
  style,
}: DarkButtonProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const isDisabled = disabled || loading;
  return (
    <ScalePressable
      style={[
        s.dark,
        variant === 'success' && s.darkSuccess,
        disabled && !loading && s.darkDisabled,
        loading && s.darkLoading,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator size="small" color={C.ctaText} />
      ) : (
        renderLucideOrNamed(icon, 18, C.ctaText)
      )}
      <Text style={s.darkText}>{label}</Text>
    </ScalePressable>
  );
}

type GhostButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: ButtonIcon | string;
  disabled?: boolean;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};
export function GhostButton({
  label,
  onPress,
  icon,
  disabled = false,
  filled = false,
  style,
  textStyle,
}: GhostButtonProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  return (
    <ScalePressable
      style={[s.ghost, filled && s.ghostFilled, disabled && s.ghostDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      {renderLucideOrNamed(icon, 18, C.ink)}
      <Text style={[s.ghostText, filled && s.ghostFilledText, textStyle]}>{label}</Text>
    </ScalePressable>
  );
}

type ActionButtonProps = {
  icon: ButtonIcon | string;
  label: string;
  onPress?: () => void;
  context?: 'light' | 'dark';
  style?: ViewStyle;
};
export function ActionButton({ icon, label, onPress, context = 'light', style }: ActionButtonProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const dark = context === 'dark';
  return (
    <ScalePressable
      style={[s.action, dark ? s.actionDark : s.actionLight, style]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {renderLucideOrNamed(icon, 18, dark ? '#fff' : C.ink)}
      <Text style={[s.actionText, { color: dark ? '#fff' : C.ink }]}>{label}</Text>
    </ScalePressable>
  );
}

type ActionRowProps = {
  left: Omit<ActionButtonProps, 'style'>;
  right: Omit<ActionButtonProps, 'style'>;
  style?: ViewStyle;
};
export function ActionRow({ left, right, style }: ActionRowProps) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.row, style]}>
      <ActionButton {...left} style={{ flex: 1 }} />
      <ActionButton {...right} style={{ flex: 1 }} />
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  primary: {
    width: '100%',
    height: layout.buttonHeight,
    borderRadius: radii.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryDisabled: { backgroundColor: C.onDarkSubtle },
  primaryText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: '#15301f',
    includeFontPadding: false,
  },
  primaryTextDisabled: { color: 'rgba(255,255,255,0.5)' },

  dark: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: layout.buttonHeight,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    backgroundColor: C.ctaBg,
  },
  darkSuccess: { backgroundColor: C.isDark ? '#2A6342' : C.green },
  darkDisabled: { opacity: 0.45 },
  darkLoading: { opacity: 0.72 },
  darkText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: C.ctaText,
    includeFontPadding: false,
  },

  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: layout.buttonHeight,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  ghostFilled: {
    backgroundColor: C.chipMuted,
    borderWidth: 0,
  },
  ghostDisabled: { opacity: 0.45 },
  ghostText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: C.ink,
    includeFontPadding: false,
  },
  ghostFilledText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: C.ink,
  },

  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: radii.full,
  },
  actionLight: { backgroundColor: C.chipMuted },
  actionDark:  { backgroundColor: C.onDarkSubtle },
  actionText:  { fontSize: fontSize.md, fontFamily: fonts.semibold, includeFontPadding: false },

  row: { flexDirection: 'row', gap: 10 },
});
