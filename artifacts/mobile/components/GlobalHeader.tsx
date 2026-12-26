import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useArea } from '@/contexts/AreaContext';
import { useAuth } from '@/contexts/AuthContext';
import { palette as C, fonts, fontSize, radii, spacing, layout, shadows } from '@/constants/theme';

export default function GlobalHeader() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { area, scrollToArea } = useArea();
  const { user } = useAuth();

  const topPad = Platform.OS === 'web' ? 16 : Math.max(insets.top, 8) + 6;
  const userInitial = (user?.name?.trim()?.[0] ?? '?').toUpperCase();

  const switchArea = (tab: 'credito' | 'investir') => {
    scrollToArea(tab);
    router.navigate('/');
  };

  return (
    <View style={[s.outer, { paddingTop: topPad }]}>
      <View style={s.header}>
        {/* Avatar */}
        <TouchableOpacity
          style={s.avatar}
          onPress={() => router.push('/perfil' as any)}
          activeOpacity={0.8}
          accessibilityLabel="Abrir perfil"
        >
          <Text style={s.avatarText}>{userInitial}</Text>
        </TouchableOpacity>

        {/* Centered Crédito / Investir toggle */}
        <View style={s.tabSlot}>
          <View style={s.tabWrap}>
            <TouchableOpacity
              style={[s.tabBtn, area === 'credito' && s.tabBtnActive]}
              onPress={() => switchArea('credito')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: area === 'credito' }}
            >
              <Text
                style={[s.tabLabel, { color: area === 'credito' ? '#fff' : C.inkSoft }]}
                numberOfLines={1}
              >
                Crédito
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.tabBtn, area === 'investir' && s.tabBtnActive]}
              onPress={() => switchArea('investir')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: area === 'investir' }}
            >
              <Text
                style={[s.tabLabel, { color: area === 'investir' ? '#fff' : C.inkSoft }]}
                numberOfLines={1}
              >
                Investir
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Bell */}
        <TouchableOpacity
          style={s.bellWrap}
          onPress={() => router.push('/notificacoes' as any)}
          activeOpacity={0.75}
          accessibilityLabel="Notificações"
        >
          <Ionicons name="notifications-outline" size={19} color={C.ink} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  outer: {
    width: '100%',
    backgroundColor: C.bg,
    paddingBottom: spacing[2],
  },
  header: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  avatar: {
    width: layout.headerButtonSize,
    height: layout.headerButtonSize,
    borderRadius: layout.headerButtonSize / 2,
    backgroundColor: C.dark,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    color: '#fff',
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    includeFontPadding: false,
  },
  tabSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabWrap: {
    width: '100%',
    maxWidth: 236,
    flexDirection: 'row',
    backgroundColor: C.card,
    borderRadius: radii.full,
    padding: 4,
    ...shadows.subtle,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: radii.full,
  },
  tabBtnActive: { backgroundColor: C.dark },
  tabLabel: {
    fontSize: fontSize['base+'],
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
  bellWrap: {
    width: layout.headerButtonSize,
    height: layout.headerButtonSize,
    borderRadius: layout.headerButtonSize / 2,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...shadows.subtle,
  },
});
