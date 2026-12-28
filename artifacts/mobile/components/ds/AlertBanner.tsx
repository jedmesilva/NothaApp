/**
 * AlertBanner — Notha DS v2.1 Aviso contextual.
 */
import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { AlertTriangle, CircleAlert, Info, type LucideIcon } from 'lucide-react-native';
import { CheckCirculoIcon, type NothaIconProps } from '@/components/icons/NothaIcons';
import { radii, fonts, fontSize } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';

export type AlertBannerVariant = 'error' | 'warning' | 'info' | 'success';

type Props = {
  variant?: AlertBannerVariant;
  title?: string;
  message: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function AlertBanner({ variant = 'error', title, message, style }: Props) {
  const { colors: C } = useTheme();

  const config: Record<AlertBannerVariant, {
    bg: string;
    Icon: LucideIcon | React.ComponentType<NothaIconProps>;
    iconColor: string;
    textColor: string;
  }> = {
    error: {
      bg:        C.redBg,
      Icon:      CircleAlert,
      iconColor: C.red,
      textColor: C.red,
    },
    warning: {
      bg:        C.amberBg,
      Icon:      AlertTriangle,
      iconColor: C.amber,
      textColor: C.amber,
    },
    info: {
      bg:        C.blue,
      Icon:      Info,
      iconColor: C.ink,
      textColor: C.ink,
    },
    success: {
      bg:        C.greenBg,
      Icon:      CheckCirculoIcon,
      iconColor: C.green,
      textColor: C.green,
    },
  };

  const cfg = config[variant];
  const IconComponent = cfg.Icon;
  return (
    <View style={[s.banner, { backgroundColor: cfg.bg }, style]}>
      <IconComponent size={22} color={cfg.iconColor} strokeWidth={2} style={s.icon} />
      <View style={{ flex: 1 }}>
        {title && (
          <Text style={[s.title, { color: cfg.textColor }]}>{title}</Text>
        )}
        {typeof message === 'string' ? (
          <Text style={[s.message, { color: cfg.textColor }, title && s.messageSub]}>
            {message}
          </Text>
        ) : (
          message
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    flexDirection:  'row',
    alignItems:     'flex-start',
    gap:            12,
    padding:        16,
    borderRadius:   radii.card,
  },
  icon:       { marginTop: 1, flexShrink: 0 },
  title:      { fontSize: fontSize['sm+'], fontFamily: fonts.bold, marginBottom: 2 },
  message:    { fontSize: fontSize['sm+'], fontFamily: fonts.regular, lineHeight: 19 },
  messageSub: { fontSize: fontSize['sm+'] },
});
