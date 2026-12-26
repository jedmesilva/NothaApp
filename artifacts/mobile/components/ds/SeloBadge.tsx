/**
 * SeloBadge & BadgeProgressBar — componentes de selos/conquistas do DS.
 *
 *  SeloBadge        — selo dourado serrilhado em SVG (react-native-svg) com ícone central
 *  BadgeProgressBar — barra segmentada de progresso dos selos (ex: 2 de 5)
 */
import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Svg, { Polygon, Circle } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { palette as C, radii } from '@/constants/theme';

const SERRILHA_POINTS = Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * Math.PI * 2;
  const r = i % 2 ? 44 : 48;
  return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
}).join(' ');

export type SeloIconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type SeloBadgeProps = {
  icon: SeloIconName;
  size?: number;
  iconSize?: number;
};

export function SeloBadge({ icon, size = 80, iconSize = 28 }: SeloBadgeProps) {
  return (
    <View style={[s.sealWrap, { width: size, height: size }]}>
      <Svg viewBox="0 0 100 100" width={size} height={size}>
        <Polygon
          points={SERRILHA_POINTS}
          fill={C.gold}
          stroke={C.gold}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <Circle
          cx="50"
          cy="50"
          r="35"
          fill="none"
          stroke={C.goldInk}
          strokeWidth="1.5"
          opacity={0.45}
        />
      </Svg>
      <View style={s.sealIcon} pointerEvents="none">
        <MaterialCommunityIcons name={icon} size={iconSize} color={C.goldInk} />
      </View>
    </View>
  );
}

type BadgeProgressBarProps = {
  earned: number;
  total: number;
  style?: StyleProp<ViewStyle>;
};

export function BadgeProgressBar({ earned, total, style }: BadgeProgressBarProps) {
  const safeTotal = Math.max(0, total);
  return (
    <View style={[s.barRow, style]}>
      {Array.from({ length: safeTotal }, (_, i) => (
        <View
          key={i}
          style={[
            s.segment,
            { backgroundColor: i < earned ? C.gold : C.onDarkTrack },
          ]}
        />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  sealWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barRow: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: radii.full,
  },
});
