/**
 * ValueSlider — slider horizontal de valor monetário (em centavos).
 * Usa SliderTrack (Pointer Events nativos no web, Gesture.Pan no iOS/Android).
 */
import React, { useCallback, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import SliderTrack from '@/components/SliderTrack';

interface Props {
  minCents: number;
  maxCents: number;
  valueCents: number;
  onChange: (cents: number) => void;
  onDragChange?: (dragging: boolean) => void;
  showValue?: boolean;
  context?: 'light' | 'dark';
}

function formatBRL(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ValueSlider({
  minCents,
  maxCents,
  valueCents,
  onChange,
  onDragChange,
  showValue = true,
  context = 'light',
}: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const isDark = context === 'dark';

  const currentCents = useRef(valueCents);
  const minRef = useRef(minCents);
  const maxRef = useRef(maxCents);
  const onChangeRef = useRef(onChange);

  currentCents.current = valueCents;
  minRef.current = minCents;
  maxRef.current = maxCents;
  onChangeRef.current = onChange;

  const handleRatioChange = useCallback((ratio: number) => {
    const min = minRef.current;
    const max = maxRef.current;
    let next: number;
    if (ratio <= 0) {
      next = min;
    } else if (ratio >= 1) {
      next = max;
    } else {
      const raw = min + ratio * (max - min);
      const snapped = Math.round(raw / 100) * 100;
      next = Math.max(min, Math.min(max, snapped));
    }
    if (next !== currentCents.current) {
      currentCents.current = next;
      onChangeRef.current(next);
    }
  }, []);

  const range = maxCents - minCents;
  const clamped = Math.max(minCents, Math.min(maxCents, valueCents));
  const ratio = range > 0 ? (clamped - minCents) / range : 0;

  const isMin = valueCents <= minCents;
  const isMax = valueCents >= maxCents;

  const trackBgColor = isDark ? 'rgba(255,255,255,0.22)' : C.line;
  const fillColor = isDark ? '#fff' : C.ctaBg;
  const thumbBgColor = isDark ? '#fff' : C.ctaBg;
  const thumbBdColor = isDark ? C.heroBg : C.card;
  const valueTxtColor = isDark ? '#fff' : C.ink;
  const rangeTxtColor = isDark ? 'rgba(255,255,255,0.45)' : C.inkFaint;

  return (
    <View style={s.wrap}>
      {showValue && (
        <View style={s.labelRow}>
          <Text style={[s.valueLabel, { color: valueTxtColor }]}>R$ {formatBRL(valueCents)}</Text>
          {isMax && <Text style={s.maxTag}>valor cheio</Text>}
          {isMin && <Text style={s.minTag}>mínimo</Text>}
        </View>
      )}

      <SliderTrack
        ratio={ratio}
        onRatioChange={handleRatioChange}
        onDragChange={onDragChange}
        trackBgColor={trackBgColor}
        fillColor={fillColor}
        thumbBgColor={thumbBgColor}
        thumbBdColor={thumbBdColor}
      />

      <View style={s.rangeRow}>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>R$ {formatBRL(minCents)}</Text>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>R$ {formatBRL(maxCents)}</Text>
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) =>
  StyleSheet.create({
    wrap: {
      width: '100%',
      overflow: 'visible',
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: spacing[3],
    },
    valueLabel: {
      fontFamily: fonts.display,
      fontSize: fontSize['2xl'],
      color: C.ink,
      letterSpacing: -0.4,
    },
    maxTag: {
      fontSize: fontSize.xs,
      fontFamily: fonts.semibold,
      color: C.inkSoft,
      backgroundColor: C.chipMuted,
      borderRadius: radii.full,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    minTag: {
      fontSize: fontSize.xs,
      fontFamily: fonts.semibold,
      color: C.amber,
      backgroundColor: C.amberBg,
      borderRadius: radii.full,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    rangeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
    },
    rangeLabel: {
      fontSize: fontSize.xs,
      fontFamily: fonts.regular,
      color: C.inkFaint,
    },
  });
