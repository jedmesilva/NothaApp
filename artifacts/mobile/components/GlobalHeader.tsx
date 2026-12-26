import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useArea } from '@/contexts/AreaContext';
import { useAuth } from '@/contexts/AuthContext';
import { palette as C, fonts, fontSize, radii, spacing, layout } from '@/constants/theme';

const TOGGLE_PADDING = 3;
const TOGGLE_MAX_W = 240;

export default function GlobalHeader() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const router = useRouter();
  const { area, scrollProgress, scrollToArea } = useArea();
  const { user } = useAuth();

  // Estimativa inicial imediata para o pill aparecer já no primeiro frame
  const initialTabW = Math.max(60, (Math.min(TOGGLE_MAX_W, Math.max(140, windowWidth - 136)) - TOGGLE_PADDING * 2) / 2);
  const pillWidthSV = useSharedValue(initialTabW);

  const handleToggleLayout = useCallback((e: LayoutChangeEvent) => {
    const innerW = Math.max(0, e.nativeEvent.layout.width - TOGGLE_PADDING * 2);
    if (innerW > 0) {
      pillWidthSV.value = innerW / 2;
    }
  }, [pillWidthSV]);

  const topPad = Platform.OS === 'web' ? 16 : Math.max(insets.top, 8) + 6;
  const userInitial = (user?.name?.trim()?.[0] ?? '?').toUpperCase();

  const switchArea = (tab: 'credito' | 'investir') => {
    scrollToArea(tab);
  };

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidthSV.value,
    transform: [{ translateX: scrollProgress.value * pillWidthSV.value }],
  }));

  const creditoLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(scrollProgress.value, [0, 1], ['#FFFFFF', C.inkSoft]),
  }));

  const investirLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(scrollProgress.value, [0, 1], [C.inkSoft, '#FFFFFF']),
  }));

  return (
    <View style={[s.outer, { paddingTop: topPad }]}>
      <View style={s.header}>
        {/* Avatar */}
        <TouchableOpacity
          style={s.avatar}
          onPress={() => router.push('/menu' as any)}
          activeOpacity={0.8}
          accessibilityLabel="Abrir menu"
        >
          <Text style={s.avatarText}>{userInitial}</Text>
        </TouchableOpacity>

        {/* Centered Crédito / Investir toggle with live scroll-linked pill */}
        <View style={s.tabSlot}>
          <View style={s.tabWrap} onLayout={handleToggleLayout}>
            <Animated.View style={[s.activePill, pillStyle]} pointerEvents="none" />

            <TouchableOpacity
              style={s.tabBtn}
              onPress={() => switchArea('credito')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: area === 'credito' }}
            >
              <Animated.Text style={[s.tabLabel, creditoLabelStyle]} numberOfLines={1}>
                Crédito
              </Animated.Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.tabBtn}
              onPress={() => switchArea('investir')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: area === 'investir' }}
            >
              <Animated.Text style={[s.tabLabel, investirLabelStyle]} numberOfLines={1}>
                Investir
              </Animated.Text>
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
          <Bell size={21} color={C.ink} strokeWidth={2} />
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
    position: 'relative',
    width: '100%',
    maxWidth: TOGGLE_MAX_W,
    height: layout.headerButtonSize,
    flexDirection: 'row',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: radii.full,
    padding: TOGGLE_PADDING,
    overflow: 'hidden',
  },
  activePill: {
    position: 'absolute',
    top: TOGGLE_PADDING,
    bottom: TOGGLE_PADDING,
    left: TOGGLE_PADDING,
    borderRadius: radii.full,
    backgroundColor: C.dark,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radii.full,
    zIndex: 1,
  },
  tabLabel: {
    fontSize: fontSize.base,
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
  bellWrap: {
    width: layout.headerButtonSize,
    height: layout.headerButtonSize,
    borderRadius: layout.headerButtonSize / 2,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
