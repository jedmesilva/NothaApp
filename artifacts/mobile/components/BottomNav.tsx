import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Tag } from 'lucide-react-native';
import { useArea, type InvestirTab } from '@/contexts/AreaContext';
import { palette as C, fonts, fontSize, radii } from '@/constants/theme';

type TabDef = {
  id: InvestirTab;
  label: string;
  icon: (active: boolean) => React.ReactNode;
};

const WHITE = '#FFFFFF';
const WHITE_MID = 'rgba(255,255,255,0.50)';
const WHITE_SOFT = 'rgba(255,255,255,0.12)';

const INVESTIR_TABS: TabDef[] = [
  {
    id: 'carteira',
    label: 'Início',
    icon: (a) => <Home size={19} color={a ? WHITE : WHITE_MID} strokeWidth={2} />,
  },
  {
    id: 'ofertas',
    label: 'Ofertas',
    icon: (a) => <Tag size={19} color={a ? WHITE : WHITE_MID} strokeWidth={2} />,
  },
];

export default function BottomNav() {
  const insets = useSafeAreaInsets();
  const { investirTab, setInvestirTab } = useArea();

  const bottomPad = Platform.OS === 'web'
    ? 20
    : insets.bottom > 0
      ? insets.bottom + 8
      : 14;

  return (
    <View style={[s.container, { paddingBottom: bottomPad }]} pointerEvents="box-none">
      <View style={s.pill}>
        {INVESTIR_TABS.map((tab) => {
          const isActive = investirTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[s.navItem, isActive && s.navItemActive]}
              onPress={() => setInvestirTab(tab.id)}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              {tab.icon(isActive)}
              <Text style={[s.navLabel, { color: isActive ? WHITE : WHITE_MID }]} numberOfLines={1}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  pill: {
    flexDirection: 'row',
    backgroundColor: C.dark,
    borderRadius: radii['2xl'],
    paddingHorizontal: 8,
    paddingVertical: 8,
    width: '100%',
    maxWidth: 420,
    gap: 8,
  },
  navItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.full,
  },
  navItemActive: { backgroundColor: WHITE_SOFT },
  navLabel: {
    fontSize: fontSize.base,
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
});
