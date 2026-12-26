/**
 * InstallmentBadge — square rounded badge used in installment rows.
 *
 * Variants:
 *  'default'  — muted bg + number label (pending installments)
 *  'paid'     — dark bg + check icon
 *  'overdue'  — red bg + alert-triangle icon (white)
 *  'proxima'  — amber bg + clock icon
 *  'future'   — muted bg + calendar icon
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Check, AlertTriangle, Clock, Calendar, type LucideIcon } from 'lucide-react-native';
import { palette as C, radii, fonts, fontSize } from '@/constants/theme';

export type InstallmentBadgeVariant = 'default' | 'paid' | 'overdue' | 'proxima' | 'future';

type Props = {
  variant: InstallmentBadgeVariant;
  /** Number shown for 'default' variant */
  label?: string;
};

const CONFIG: Record<InstallmentBadgeVariant, {
  bg: string;
  Icon?: LucideIcon;
  iconColor: string;
}> = {
  default:  { bg: C.chipMuted,  iconColor: C.inkSoft },
  paid:     { bg: C.ink,        Icon: Check,         iconColor: '#fff' },
  overdue:  { bg: C.red,        Icon: AlertTriangle, iconColor: '#fff' },
  proxima:  { bg: C.amberBg,    Icon: Clock,         iconColor: C.amber },
  future:   { bg: C.chipMuted,  Icon: Calendar,      iconColor: C.inkFaint },
};

export function InstallmentBadge({ variant, label }: Props) {
  const { bg, Icon, iconColor } = CONFIG[variant];

  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      {Icon ? (
        <Icon size={16} color={iconColor} strokeWidth={2.2} />
      ) : (
        <Text style={[s.label, { color: iconColor }]}>{label}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  label: {
    fontFamily: fonts.display,
    fontSize: fontSize.base,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontVariant: ['tabular-nums'],
  },
});
