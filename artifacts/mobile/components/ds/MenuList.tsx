/**
 * MenuGroupCard — seção de menu agrupada (título + card plano com itens e divisórias).
 */
import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { ScalePressable } from './ScalePressable';
import {
  ChevronRight,
  CreditCard,
  Shield,
  HelpCircle,
  FileText,
  User,
  Smartphone,
  KeyRound,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import {
  SaldoIcon,
  NotificacoesIcon,
  ConfiguracoesIcon,
  PinIcon,
  CadeadoFechadoIcon,
  TelefoneIcon,
  EmailIcon,
} from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';

type AnyMenuIcon = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const MENU_ICON_FALLBACKS: Record<string, AnyMenuIcon> = {
  'credit-card': CreditCard,
  shield: Shield,
  bell: NotificacoesIcon,
  settings: ConfiguracoesIcon,
  'help-circle': HelpCircle,
  'file-text': FileText,
  user: User,
  'map-pin': PinIcon,
  lock: CadeadoFechadoIcon,
  phone: TelefoneIcon,
  mail: EmailIcon,
  smartphone: Smartphone,
  key: KeyRound,
  'shield-check': ShieldCheck,
  'dollar-sign': SaldoIcon,
  wallet: SaldoIcon,
};

export type MenuListItem = {
  id: string;
  label: string;
  subtitle?: string;
  value?: string;
  valueTone?: 'default' | 'success' | 'warning';
  icon: AnyMenuIcon | LucideIcon | string;
  showChevron?: boolean;
  onPress?: () => void;
};

type MenuGroupCardProps = {
  title: string;
  items: MenuListItem[];
  style?: StyleProp<ViewStyle>;
};

export function MenuGroupCard({ title, items, style }: MenuGroupCardProps) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.group, style]}>
      <Text style={s.title}>{title}</Text>
      <View style={s.card}>
        {items.map((item, idx) => {
          const interactive = !!item.onPress;
          const showChevron = item.showChevron ?? interactive;
          const IconComponent = typeof item.icon !== 'string'
            ? item.icon
            : (MENU_ICON_FALLBACKS[item.icon] ?? HelpCircle);

          const content = (
            <>
              <IconComponent size={20} color={C.ink} strokeWidth={2} style={s.icon} />
              <View style={s.textWrap}>
                <Text style={s.label} numberOfLines={1}>{item.label}</Text>
                {item.subtitle ? (
                  <Text style={s.subtitle} numberOfLines={1}>{item.subtitle}</Text>
                ) : null}
              </View>
              {item.value ? (
                <Text
                  style={[
                    s.value,
                    item.valueTone === 'success' && s.valueSuccess,
                    item.valueTone === 'warning' && s.valueWarning,
                  ]}
                  numberOfLines={1}
                >
                  {item.value}
                </Text>
              ) : null}
              {showChevron ? (
                <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} style={s.chevron} />
              ) : null}
            </>
          );

          return (
            <React.Fragment key={item.id}>
              {idx > 0 && <View style={s.rowBorder} />}
              {interactive ? (
                <ScalePressable
                  style={s.row}
                  onPress={item.onPress}
                  accessibilityRole="button"
                >
                  {content}
                </ScalePressable>
              ) : (
                <View style={s.row}>{content}</View>
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  group: {
    marginTop: spacing[6],
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.inkSoft,
    paddingHorizontal: 4,
    marginBottom: spacing[2],
    includeFontPadding: false,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: spacing[4],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    paddingVertical: 10,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  icon: {
    flexShrink: 0,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkSoft,
    marginTop: 3,
    includeFontPadding: false,
  },
  value: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkFaint,
    flexShrink: 0,
    includeFontPadding: false,
  },
  valueSuccess: {
    fontFamily: fonts.medium,
    color: C.green,
  },
  valueWarning: {
    fontFamily: fonts.medium,
    color: C.amber,
  },
  chevron: {
    flexShrink: 0,
  },
});
