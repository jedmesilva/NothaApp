/**
 * Button primitives — Notha DS v2.1 (pill radius, 54px height, Plus Jakarta Sans 600).
 *
 *  PrimaryButton  — full-width CTA on dark hero cards (white bg / #15301f text)
 *  DarkButton     — full-width CTA on light screens (#15301f bg / white text)
 *  GhostButton    — outlined button (1px #d3d6d5 border) or filled (#EEF0EF)
 *  ActionButton   — pill action button (icon + label, flex-1)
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
  ArrowDown,
  Plus,
  ArrowUp,
  ArrowRight,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react-native';
import { palette as C, radii, fontSize, fonts, layout } from '@/constants/theme';

function renderLucideOrNamed(
  icon: LucideIcon | string | undefined,
  size: number,
  color: string,
) {
  if (!icon) return null;
  if (typeof icon !== 'string') {
    const Component = icon;
    return <Component size={size} color={color} strokeWidth={2} />;
  }
  const map: Record<string, LucideIcon> = {
    'arrow-down': ArrowDown,
    'arrow-up': ArrowUp,
    'arrow-right': ArrowRight,
    plus: Plus,
    copy: Copy,
    check: Check,
    'check-circle': CheckCircle2,
    'alert-triangle': AlertTriangle,
    info: Info,
  };
  const Comp = map[icon.toLowerCase()] ?? Plus;
  return <Comp size={size} color={color} strokeWidth={2} />;
}

// ---------------------------------------------------------------------------
// PrimaryButton — white pill on #15301f dark hero card
// ---------------------------------------------------------------------------
type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle;
};
export function PrimaryButton({ label, onPress, disabled, style }: PrimaryButtonProps) {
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

// ---------------------------------------------------------------------------
// DarkButton — #15301f pill CTA on light screens
// ---------------------------------------------------------------------------
type DarkButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: LucideIcon | string;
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
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        renderLucideOrNamed(icon, 18, '#fff')
      )}
      <Text style={s.darkText}>{label}</Text>
    </ScalePressable>
  );
}

// ---------------------------------------------------------------------------
// GhostButton — bordered outline (#d3d6d5) or soft filled (#EEF0EF) pill
// ---------------------------------------------------------------------------
type GhostButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: LucideIcon | string;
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

// ---------------------------------------------------------------------------
// ActionButton — Sacar / Depositar (icon + label pill, fills available space)
// ---------------------------------------------------------------------------
type ActionButtonProps = {
  icon: LucideIcon | string;
  label: string;
  onPress?: () => void;
  /** 'light' = soft neutral bg on a white card; 'dark' = semi-transparent on dark card */
  context?: 'light' | 'dark';
  style?: ViewStyle;
};
export function ActionButton({ icon, label, onPress, context = 'light', style }: ActionButtonProps) {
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

// ---------------------------------------------------------------------------
// ActionRow — convenience wrapper for two ActionButtons side by side
// ---------------------------------------------------------------------------
type ActionRowProps = {
  left: Omit<ActionButtonProps, 'style'>;
  right: Omit<ActionButtonProps, 'style'>;
  style?: ViewStyle;
};
export function ActionRow({ left, right, style }: ActionRowProps) {
  return (
    <View style={[s.row, style]}>
      <ActionButton {...left} style={{ flex: 1 }} />
      <ActionButton {...right} style={{ flex: 1 }} />
    </View>
  );
}

const s = StyleSheet.create({
  // PrimaryButton
  primary: {
    width: '100%',
    height: layout.buttonHeight,
    borderRadius: radii.full,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryDisabled: { backgroundColor: C.onDarkSubtle },
  primaryText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: C.dark,
    includeFontPadding: false,
  },
  primaryTextDisabled: { color: 'rgba(255,255,255,0.5)' },

  // DarkButton
  dark: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: layout.buttonHeight,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    backgroundColor: C.dark,
  },
  darkSuccess: { backgroundColor: C.green },
  darkDisabled: { opacity: 0.45 },
  darkLoading: { opacity: 0.72 },
  darkText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    color: '#fff',
    includeFontPadding: false,
  },

  // GhostButton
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

  // ActionButton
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

  // ActionRow
  row: { flexDirection: 'row', gap: 10 },
});
