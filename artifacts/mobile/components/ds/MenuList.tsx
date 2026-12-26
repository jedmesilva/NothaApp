/**
 * MenuGroupCard — seção de menu agrupada (título + card plano com itens e divisórias).
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { palette as C, fonts, fontSize, radii, spacing } from '@/constants/theme';

export type MenuListItem = {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
};

type MenuGroupCardProps = {
  title: string;
  items: MenuListItem[];
  style?: StyleProp<ViewStyle>;
};

export function MenuGroupCard({ title, items, style }: MenuGroupCardProps) {
  return (
    <View style={[s.group, style]}>
      <Text style={s.title}>{title}</Text>
      <View style={s.card}>
        {items.map((item, idx) => (
          <TouchableOpacity
            key={item.id}
            style={[s.row, idx > 0 && s.rowBorder]}
            onPress={item.onPress}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Feather name={item.icon} size={20} color={C.ink} style={s.icon} />
            <Text style={s.label} numberOfLines={1}>{item.label}</Text>
            <Feather name="chevron-right" size={18} color={C.inkSoft} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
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
    borderRadius: radii.xl,
    paddingHorizontal: spacing[4],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  icon: {
    flexShrink: 0,
  },
  label: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: fontSize.md,
    color: C.ink,
    includeFontPadding: false,
  },
});
