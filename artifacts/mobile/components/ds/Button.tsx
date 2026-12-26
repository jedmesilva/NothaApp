/**
 * Button primitives used throughout the app.
 *
 *  PrimaryButton  — full-width CTA on dark hero cards (white bg / dark text)
 *  DarkButton     — full-width CTA on light cards (dark bg / white text)
 *  GhostButton    — outlined button (border only)
 *  ActionButton   — Sacar / Depositar style (icon + label, flex-1)
 */
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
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
import { palette as C, radii, fontSize, fonts, spacing } from '@/constants/theme';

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
// PrimaryButton — white on dark hero card
// ---------------------------------------------------------------------------
type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle;
};
export function PrimaryButton({ label, onPress, disabled, style }: PrimaryButtonProps) {
  return (
    <TouchableOpacity
      style={[s.primary, disabled && s.primaryDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      <Text style={[s.primaryText, disabled && s.primaryTextDisabled]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// DarkButton — dark bg on light card (Investir, Solicitar, etc.)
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
    <TouchableOpacity
      style={[
        s.dark,
        variant === 'success' && s.darkSuccess,
        disabled && !loading && s.darkDisabled,
        loading && s.darkLoading,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        renderLucideOrNamed(icon, 16, disabled ? C.inkFaint : '#fff')
      )}
      <Text style={[s.darkText, disabled && !loading && s.darkTextDisabled]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// GhostButton — bordered outline or soft filled secondary button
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
    <TouchableOpacity
      style={[s.ghost, filled && s.ghostFilled, disabled && s.ghostDisabled, style]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
    >
      {renderLucideOrNamed(icon, 16, filled ? C.ink : C.inkSoft)}
      <Text style={[s.ghostText, filled && s.ghostFilledText, textStyle]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// ActionButton — Sacar / Depositar (icon + label, fills available space)
// ---------------------------------------------------------------------------
type ActionButtonProps = {
  icon: LucideIcon | string;
  label: string;
  onPress?: () => void;
  /** 'light' = light bg on a white card; 'dark' = semi-transparent on dark card */
  context?: 'light' | 'dark';
  style?: ViewStyle;
};
export function ActionButton({ icon, label, onPress, context = 'light', style }: ActionButtonProps) {
  const dark = context === 'dark';
  return (
    <TouchableOpacity
      style={[s.action, dark ? s.actionDark : s.actionLight, style]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {renderLucideOrNamed(icon, 17, dark ? '#fff' : C.ink)}
      <Text style={[s.actionText, { color: dark ? '#fff' : C.ink }]}>{label}</Text>
    </TouchableOpacity>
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
    paddingVertical: 17,
    borderRadius: spacing[4],
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  primaryDisabled: { backgroundColor: 'rgba(255,255,255,0.10)' },
  primaryText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.bold,
    color: C.dark,
    letterSpacing: 0.1,
  },
  primaryTextDisabled: { color: 'rgba(255,255,255,0.35)' },

  // DarkButton
  dark: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    paddingVertical: 16,
    borderRadius: spacing[4],
    backgroundColor: C.dark,
  },
  darkSuccess: { backgroundColor: '#2D7A4F' },
  darkDisabled: { backgroundColor: C.chipUrgent },
  darkLoading: { opacity: 0.72 },
  darkText: { fontSize: fontSize.lg, fontFamily: fonts.bold, color: '#fff', includeFontPadding: false },
  darkTextDisabled: { color: C.inkFaint },

  // GhostButton
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    paddingVertical: 15,
    borderRadius: spacing[4],
    borderWidth: 1,
    borderColor: C.line,
  },
  ghostFilled: {
    backgroundColor: C.chipUrgent,
    borderWidth: 0,
  },
  ghostDisabled: { opacity: 0.45 },
  ghostText: { fontSize: fontSize['base+'], fontFamily: fonts.semibold, color: C.inkSoft, includeFontPadding: false },
  ghostFilledText: { fontSize: fontSize.lg, fontFamily: fonts.bold, color: C.ink },

  // ActionButton
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radii.lg,
  },
  actionLight: { backgroundColor: C.bg },
  actionDark:  { backgroundColor: C.onDarkSubtle },
  actionText:  { fontSize: fontSize['md+'], fontFamily: fonts.semibold },

  // ActionRow
  row: { flexDirection: 'row', gap: 10 },
});
