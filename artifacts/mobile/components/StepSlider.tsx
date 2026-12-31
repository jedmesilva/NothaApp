/**
 * StepSlider — slider de valores inteiros com passo configurável.
 *
 * Mesma mecânica de PanResponder do ValueSlider:
 *  - Toque em qualquer ponto da trilha: thumb pula imediatamente.
 *  - Arrastar: thumb segue o dedo com precisão.
 *  - Captura o gesto antes do ScrollView pai.
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  PanResponder,
  Platform,
  StyleSheet,
  LayoutChangeEvent,
} from 'react-native';
import { fonts, fontSize } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { useOptionalArea } from '@/contexts/AreaContext';

const THUMB_SIZE   = 28;
const TRACK_HEIGHT = 5;
const HIT_SLOP     = 10;

interface Props {
  min:          number;
  max:          number;
  value:        number;
  step?:        number;
  onChange:     (n: number) => void;
  /** Rótulo do valor mínimo exibido abaixo da trilha */
  formatMin?:   (n: number) => string;
  /** Rótulo do valor máximo exibido abaixo da trilha */
  formatMax?:   (n: number) => string;
  context?:     'light' | 'dark';
  style?:       object;
}

export default function StepSlider({
  min,
  max,
  value,
  step = 1,
  onChange,
  formatMin,
  formatMax,
  context = 'light',
  style,
}: Props) {
  const { colors: C } = useTheme();
  const isDark = context === 'dark';

  // Refs — sempre atuais dentro dos closures do PanResponder
  const trackRef        = useRef<View | null>(null);
  const trackWidth      = useRef(0);
  const [trackWidthState, setTrackWidthState] = useState(0);
  const currentValue    = useRef(value);
  const minRef          = useRef(min);
  const maxRef          = useRef(max);
  const stepRef         = useRef(step);
  const onChangeRef     = useRef(onChange);
  const grantTouchX     = useRef(0);
  const trackPageX      = useRef<number | null>(null);

  const areaCtx         = useOptionalArea();
  const gestureLock     = useRef(areaCtx?.isGestureLocked ?? null);
  gestureLock.current   = areaCtx?.isGestureLocked ?? null;

  currentValue.current  = value;
  minRef.current        = min;
  maxRef.current        = max;
  stepRef.current       = step;
  onChangeRef.current   = onChange;

  function getTrackBounds(): { left: number; width: number } | null {
    const node = trackRef.current as unknown as {
      getBoundingClientRect?: () => { left: number; width: number };
    } | null;
    if (typeof node?.getBoundingClientRect === 'function') {
      const rect = node.getBoundingClientRect();
      const scrollX = typeof window !== 'undefined' ? window.scrollX || 0 : 0;
      if (rect.width > 0) {
        trackWidth.current = rect.width;
        trackPageX.current = rect.left + scrollX;
        return { left: rect.left + scrollX, width: rect.width };
      }
    }
    if (trackPageX.current !== null && trackWidth.current > 0) {
      return { left: trackPageX.current, width: trackWidth.current };
    }
    return null;
  }

  function resolveLocalX(pageX: number, fallbackLocationX: number): number {
    const bounds = getTrackBounds();
    if (bounds) return pageX - bounds.left;
    return fallbackLocationX;
  }

  // Converte pixels (esquerda do trackWrap) → valor inteiro snappado ao step
  // O centro do thumb percorre [THUMB_SIZE / 2, trackWidth - THUMB_SIZE / 2].
  function pixelToValue(px: number): number {
    const w = trackWidth.current;
    if (w <= 0) return currentValue.current;
    const usable = w - THUMB_SIZE;
    const ratio = usable > 0
      ? Math.max(0, Math.min(1, (px - THUMB_SIZE / 2) / usable))
      : Math.max(0, Math.min(1, px / w));
    if (ratio <= 0) return minRef.current;
    if (ratio >= 1) return maxRef.current;
    const raw = minRef.current + ratio * (maxRef.current - minRef.current);
    const snapped = Math.round(raw / stepRef.current) * stepRef.current;
    return Math.max(minRef.current, Math.min(maxRef.current, snapped));
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture:  () => true,
      onStartShouldSetPanResponder:        () => true,
      onMoveShouldSetPanResponder:         () => true,
      onPanResponderTerminationRequest:    () => false,

      onPanResponderGrant: (evt) => {
        if (gestureLock.current) gestureLock.current.value = true;
        const { pageX, locationX } = evt.nativeEvent;
        const lx = resolveLocalX(pageX, locationX);
        grantTouchX.current = lx;
        const next = pixelToValue(lx);
        if (next !== currentValue.current) {
          currentValue.current = next;
          onChangeRef.current(next);
        }
      },

      onPanResponderMove: (evt, gs) => {
        if (trackWidth.current === 0) return;
        const { pageX } = evt.nativeEvent;
        const bounds = getTrackBounds();
        const pointerX =
          typeof pageX === 'number' && Number.isFinite(pageX)
            ? pageX
            : gs.moveX;
        const newX = bounds && Number.isFinite(pointerX)
          ? pointerX - bounds.left
          : grantTouchX.current + gs.dx;
        const next = pixelToValue(newX);
        if (next !== currentValue.current) {
          currentValue.current = next;
          onChangeRef.current(next);
        }
      },

      onPanResponderRelease: () => {
        if (gestureLock.current) gestureLock.current.value = false;
      },
      onPanResponderTerminate: () => {
        if (gestureLock.current) gestureLock.current.value = false;
      },
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidth.current = w;
    setTrackWidthState(w);
    trackRef.current?.measureInWindow?.((x, _y, mw) => {
      if (mw > 0) {
        trackPageX.current = x;
        trackWidth.current = mw;
      }
    });
  };

  const range   = max - min;
  const clamped = Math.max(min, Math.min(max, value));
  const fillPct = range > 0 ? ((clamped - min) / range) * 100 : 0;
  const thumbPx = trackWidthState > 0 && range > 0
    ? ((clamped - min) / range) * (trackWidthState - THUMB_SIZE)
    : 0;

  // Cores por contexto
  const trackBgColor  = isDark ? 'rgba(255,255,255,0.22)' : C.line;
  const fillColor     = isDark ? '#fff'                   : C.ctaBg;
  const thumbBgColor  = isDark ? '#fff'                   : C.ctaBg;
  const thumbBdColor  = isDark ? C.heroBg                 : C.card;
  const rangeTxtColor = isDark ? 'rgba(255,255,255,0.45)' : C.inkFaint;

  const minLabel = formatMin ? formatMin(min) : String(min);
  const maxLabel = formatMax ? formatMax(max) : String(max);

  return (
    <View style={[s.wrap, style]}>
      {/* Área de toque — trilha + thumb */}
      <View
        ref={trackRef}
        style={s.trackWrap}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        {/* Trilha (pointerEvents="none" evita locationX relativo a filho) */}
        <View pointerEvents="none" style={[s.track, { backgroundColor: trackBgColor }]}>
          <View pointerEvents="none" style={[s.fill, { width: `${fillPct}%` as any, backgroundColor: fillColor }]} />
        </View>

        {/* Thumb */}
        <View
          pointerEvents="none"
          style={[
            s.thumb,
            {
              left:            thumbPx,
              top:             (THUMB_SIZE + HIT_SLOP * 2 - THUMB_SIZE) / 2,
              backgroundColor: thumbBgColor,
              borderColor:     thumbBdColor,
            },
          ]}
        />
      </View>

      {/* Rótulos de extremos */}
      <View style={s.rangeRow}>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>{minLabel}</Text>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>{maxLabel}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    width:    '100%',
    overflow: 'visible',
  },

  trackWrap: {
    height:         THUMB_SIZE + HIT_SLOP * 2,
    justifyContent: 'center',
    position:       'relative',
    overflow:       'visible',
    ...(Platform.OS === 'web'
      ? { userSelect: 'none', touchAction: 'none', cursor: 'pointer' }
      : null),
  } as any,
  track: {
    width:           '100%',
    height:          TRACK_HEIGHT,
    borderRadius:    TRACK_HEIGHT / 2,
    overflow:        'hidden',
  },
  fill: {
    height:       '100%',
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position:        'absolute',
    width:           THUMB_SIZE,
    height:          THUMB_SIZE,
    borderRadius:    THUMB_SIZE / 2,
    borderWidth:     3,
  },

  rangeRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginTop:      6,
  },
  rangeLabel: {
    fontSize:   fontSize.xs,
    fontFamily: fonts.regular,
  },
});
