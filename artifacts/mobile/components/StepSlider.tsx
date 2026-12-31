/**
 * StepSlider — slider de valores inteiros com passo configurável.
 * Usa SliderTrack (Pointer Events nativos no web, Gesture.Pan no iOS/Android).
 */
import React, { useCallback, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { fonts, fontSize } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import SliderTrack from '@/components/SliderTrack';

interface Props {
  min: number;
  max: number;
  value: number;
  step?: number;
  onChange: (n: number) => void;
  onDragChange?: (dragging: boolean) => void;
  /** Rótulo do valor mínimo exibido abaixo da trilha */
  formatMin?: (n: number) => string;
  /** Rótulo do valor máximo exibido abaixo da trilha */
  formatMax?: (n: number) => string;
  context?: 'light' | 'dark';
  style?: object;
}

export default function StepSlider({
  min,
  max,
  value,
  step = 1,
  onChange,
  onDragChange,
  formatMin,
  formatMax,
  context = 'light',
  style,
}: Props) {
  const { colors: C } = useTheme();
  const isDark = context === 'dark';

  const currentValue = useRef(value);
  const minRef = useRef(min);
  const maxRef = useRef(max);
  const stepRef = useRef(step);
  const onChangeRef = useRef(onChange);

  currentValue.current = value;
  minRef.current = min;
  maxRef.current = max;
  stepRef.current = step;
  onChangeRef.current = onChange;

  const handleRatioChange = useCallback((ratio: number) => {
    const lo = minRef.current;
    const hi = maxRef.current;
    const st = stepRef.current > 0 ? stepRef.current : 1;
    let next: number;
    if (ratio <= 0) {
      next = lo;
    } else if (ratio >= 1) {
      next = hi;
    } else {
      const raw = lo + ratio * (hi - lo);
      const snapped = Math.round(raw / st) * st;
      next = Math.max(lo, Math.min(hi, snapped));
    }
    if (next !== currentValue.current) {
      currentValue.current = next;
      onChangeRef.current(next);
    }
  }, []);

  const range = max - min;
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = range > 0 ? (clamped - min) / range : 0;

  const trackBgColor = isDark ? 'rgba(255,255,255,0.22)' : C.line;
  const fillColor = isDark ? '#fff' : C.ctaBg;
  const thumbBgColor = isDark ? '#fff' : C.ctaBg;
  const thumbBdColor = isDark ? C.heroBg : C.card;
  const rangeTxtColor = isDark ? 'rgba(255,255,255,0.45)' : C.inkFaint;

  const minLabel = formatMin ? formatMin(min) : String(min);
  const maxLabel = formatMax ? formatMax(max) : String(max);

  return (
    <View style={[s.wrap, style]}>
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
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>{minLabel}</Text>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>{maxLabel}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    width: '100%',
    overflow: 'visible',
  },
  rangeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  rangeLabel: {
    fontSize: fontSize.xs,
    fontFamily: fonts.regular,
  },
});
