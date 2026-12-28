/**
 * StatusBadge — pill badge for emprestimo/ativo status (Notha DS v2.1 Selo).
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  Clock,
  Users,
  Zap,
  TriangleAlert,
  CircleAlert,
  CheckCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react-native';
import { CheckCirculoIcon, type NothaIconProps } from '@/components/icons/NothaIcons';
import { radii, fontSize, fonts } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';

function tempoRelativo(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hrs   = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  const weeks = Math.floor(days / 7);
  if (mins  <  1) return 'agora';
  if (mins  < 60) return `há ${mins}min`;
  if (hrs   < 24) return `há ${hrs}h`;
  if (days  <  7) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  return `há ${weeks} sem.`;
}

export type LoanStatus =
  | 'analise'
  | 'captacao'
  | 'ativo'
  | 'atrasado'
  | 'quitado'
  | 'cancelado'
  | 'vencendo'
  | 'emDia';

type Props = {
  status: LoanStatus;
  context?: 'light' | 'dark';
  label?: string;
  createdAt?: string | null;
};

type BadgeStyle = { bg: string; color: string; border?: string };

const ICONS: Record<LoanStatus, LucideIcon | React.ComponentType<NothaIconProps>> = {
  analise:   Clock,
  vencendo:  TriangleAlert,
  captacao:  Users,
  ativo:     Zap,
  emDia:     CheckCirculoIcon,
  atrasado:  CircleAlert,
  quitado:   CheckCheck,
  cancelado: XCircle,
};

const STATUS_LABEL: Record<LoanStatus, string> = {
  analise:   'Em análise',
  vencendo:  'Vence em breve',
  captacao:  'Em captação',
  ativo:     'Ativo',
  emDia:     'Em dia',
  atrasado:  'Atrasado',
  quitado:   'Quitado',
  cancelado: 'Cancelado',
};

export function StatusBadge({ status, context = 'light', label, createdAt }: Props) {
  const { colors: C } = useTheme();

  const lightStyles: Record<LoanStatus, BadgeStyle> = {
    analise:   { bg: C.amberBg,   color: C.amber },
    vencendo:  { bg: C.amberBg,   color: C.amber },
    captacao:  { bg: C.blue,      color: C.ink },
    ativo:     { bg: C.greenBg,   color: C.green },
    emDia:     { bg: C.greenBg,   color: C.green },
    atrasado:  { bg: C.redBg,     color: C.red },
    quitado:   { bg: C.chipMuted, color: C.inkSoft },
    cancelado: { bg: C.chipMuted, color: C.inkSoft },
  };

  const darkStyles: Record<LoanStatus, BadgeStyle> = {
    analise:   { bg: C.isDark ? '#33280E' : '#FDF3D0', color: C.isDark ? '#F5C451' : '#805A00' },
    vencendo:  { bg: C.isDark ? '#33280E' : '#FDF3D0', color: C.isDark ? '#F5C451' : '#805A00' },
    captacao:  { bg: C.onDarkSubtle,                   color: '#fff' },
    ativo:     { bg: C.isDark ? '#163123' : '#E3F4EA', color: C.isDark ? '#6ED197' : '#2F6B48' },
    emDia:     { bg: C.isDark ? '#163123' : '#E3F4EA', color: C.isDark ? '#6ED197' : '#2F6B48' },
    atrasado:  { bg: C.isDark ? '#341A18' : '#FBE9E7', color: C.isDark ? '#F27C6E' : '#B23B2E' },
    quitado:   { bg: 'transparent',                    color: C.onDarkMid, border: 'rgba(255,255,255,0.3)' },
    cancelado: { bg: 'transparent',                    color: C.onDarkMid, border: 'rgba(255,255,255,0.3)' },
  };

  const map   = context === 'dark' ? darkStyles : lightStyles;
  const style = map[status] ?? map.analise;
  const IconComponent = ICONS[status] ?? Clock;

  const base = label ?? STATUS_LABEL[status] ?? status;
  const text = createdAt && (status === 'analise' || status === 'captacao')
    ? `${base} ${tempoRelativo(createdAt)}`
    : base;

  return (
    <View
      style={[
        s.badge,
        { backgroundColor: style.bg },
        style.border ? { borderWidth: 1, borderColor: style.border } : undefined,
      ]}
    >
      <IconComponent size={14} color={style.color} strokeWidth={2.1} />
      <Text style={[s.label, { color: style.color }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    paddingHorizontal: 12,
    paddingLeft: 9,
    borderRadius: radii.full,
  },
  label: {
    fontSize: fontSize.sm,
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
});
