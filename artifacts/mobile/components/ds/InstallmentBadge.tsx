/**
 * InstallmentBadge — square rounded badge used in installment rows.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AlertTriangle, Clock, Calendar, type LucideIcon } from 'lucide-react-native';
import { CheckIcon, type NothaIconProps } from '@/components/icons/NothaIcons';
import { radii, fonts, fontSize } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';

export type InstallmentBadgeVariant = 'default' | 'paid' | 'overdue' | 'proxima' | 'future';

type Props = {
  variant: InstallmentBadgeVariant;
  label?: string;
};

export function InstallmentBadge({ variant, label }: Props) {
  const { colors: C } = useTheme();
  const config: Record<InstallmentBadgeVariant, {
    bg: string;
    Icon?: LucideIcon | React.ComponentType<NothaIconProps>;
    iconColor: string;
  }> = {
    default:  { bg: C.chipMuted,                     iconColor: C.inkSoft },
    paid:     { bg: C.isDark ? C.ctaBg : C.ink,      Icon: CheckIcon,     iconColor: '#fff' },
    overdue:  { bg: C.dangerSolidBg,                 Icon: AlertTriangle, iconColor: '#fff' },
    proxima:  { bg: C.amberBg,                       Icon: Clock,         iconColor: C.amber },
    future:   { bg: C.chipMuted,                     Icon: Calendar,      iconColor: C.inkFaint },
  };
  const { bg, Icon, iconColor } = config[variant];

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
