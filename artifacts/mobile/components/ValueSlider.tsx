/**
 * ValueSlider — horizontal drag slider, correto e sem bugs.
 *
 * Funcionamento:
 * - Toque em qualquer ponto da trilha: thumb pula para ali imediatamente.
 * - Arrastar: thumb segue o dedo a partir do ponto tocado.
 * - PanResponder captura o gesto antes do ScrollView pai.
 * - Thumb nunca é clipado: sua posição é calculada dentro dos limites [0, trackWidth - THUMB_SIZE].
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
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { useOptionalArea } from '@/contexts/AreaContext';

const THUMB_SIZE   = 28;   // diâmetro do thumb
const TRACK_HEIGHT = 5;
const HIT_SLOP     = 10;   // área de toque extra acima/abaixo (total: THUMB_SIZE + 2*HIT_SLOP)

interface Props {
  minCents:   number;
  maxCents:   number;
  valueCents: number;
  onChange:   (cents: number) => void;
  showValue?: boolean;
  context?:   'light' | 'dark';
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
  showValue = true,
  context = 'light',
}: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const isDark = context === 'dark';
  // ── Refs (sempre atuais dentro dos closures do PanResponder) ─────────────────
  const trackRef      = useRef<View | null>(null);
  const trackWidth    = useRef(0);
  const [trackWidthState, setTrackWidthState] = useState(0);
  const currentCents  = useRef(valueCents);
  const minRef        = useRef(minCents);
  const maxRef        = useRef(maxCents);
  const onChangeRef   = useRef(onChange);
  const grantTouchX   = useRef(0);   // posição X relativa à esquerda do trackWrap no início do gesto
  const trackPageX    = useRef<number | null>(null);

  const areaCtx       = useOptionalArea();
  const gestureLock   = useRef(areaCtx?.isGestureLocked ?? null);
  gestureLock.current = areaCtx?.isGestureLocked ?? null;

  currentCents.current = valueCents;
  minRef.current       = minCents;
  maxRef.current       = maxCents;
  onChangeRef.current  = onChange;

  // ── Lê posição horizontal relativa ao trackWrap de forma confiável ──────────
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

  // ── Converte posição em pixels (esquerda do trackWrap) → cents ──────────────
  // O centro do thumb percorre [THUMB_SIZE / 2, trackWidth - THUMB_SIZE / 2].
  function pixelToCents(px: number): number {
    const w = trackWidth.current;
    if (w <= 0) return currentCents.current;
    const usable = w - THUMB_SIZE;
    const ratio = usable > 0
      ? Math.max(0, Math.min(1, (px - THUMB_SIZE / 2) / usable))
      : Math.max(0, Math.min(1, px / w));
    if (ratio <= 0) return minRef.current;
    if (ratio >= 1) return maxRef.current;
    const raw = minRef.current + ratio * (maxRef.current - minRef.current);
    const snapped = Math.round(raw / 100) * 100;
    return Math.max(minRef.current, Math.min(maxRef.current, snapped));
  }

  // ── PanResponder ──────────────────────────────────────────────────────────────
  const panResponder = useRef(
    PanResponder.create({
      // Captura antes do ScrollView pai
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
        const newValue = pixelToCents(lx);
        if (newValue !== currentCents.current) {
          currentCents.current = newValue;
          onChangeRef.current(newValue);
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
        const newValue = pixelToCents(newX);
        if (newValue !== currentCents.current) {
          currentCents.current = newValue;
          onChangeRef.current(newValue);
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

  // ── Layout ────────────────────────────────────────────────────────────────────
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

  // ── Posição do thumb ──────────────────────────────────────────────────────────
  // O thumb viaja de 0 a (trackWidth - THUMB_SIZE), mantendo-se sempre dentro
  // dos limites visuais da trilha.
  const range    = maxCents - minCents;
  const clamped  = Math.max(minCents, Math.min(maxCents, valueCents));
  const fillPct  = range > 0 ? ((clamped - minCents) / range) * 100 : 0;
  const thumbPx  = trackWidthState > 0 && range > 0
    ? ((clamped - minCents) / range) * (trackWidthState - THUMB_SIZE)
    : 0;

  const isMin = valueCents <= minCents;
  const isMax = valueCents >= maxCents;

  // ── Cores dinâmicas por contexto ─────────────────────────────────────────────
  const trackBgColor  = isDark ? 'rgba(255,255,255,0.22)' : C.line;
  const fillColor     = isDark ? '#fff'                   : C.ctaBg;
  const thumbBgColor  = isDark ? '#fff'                   : C.ctaBg;
  const thumbBdColor  = isDark ? C.heroBg                 : C.card;
  const valueTxtColor = isDark ? '#fff'                   : C.ink;
  const rangeTxtColor = isDark ? 'rgba(255,255,255,0.45)' : C.inkFaint;

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <View style={s.wrap}>
      {/* Valor atual */}
      {showValue && (
        <View style={s.labelRow}>
          <Text style={[s.valueLabel, { color: valueTxtColor }]}>R$ {formatBRL(valueCents)}</Text>
          {isMax && <Text style={s.maxTag}>valor cheio</Text>}
          {isMin && <Text style={s.minTag}>mínimo</Text>}
        </View>
      )}

      {/* Área de toque — contém trilha + thumb */}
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

        {/* Thumb — posicionado com left dentro do trackWrap */}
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
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>R$ {formatBRL(minCents)}</Text>
        <Text style={[s.rangeLabel, { color: rangeTxtColor }]}>R$ {formatBRL(maxCents)}</Text>
      </View>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  wrap: {
    width: '100%',
    overflow: 'visible',
  },

  // ── Valor ─────────────────────────────────────────────────────────────────────
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing[3],
  },
  valueLabel: {
    fontFamily: fonts.display,
    fontSize:   fontSize['2xl'],
    color:      C.ink,
    letterSpacing: -0.4,
  },
  maxTag: {
    fontSize:         fontSize.xs,
    fontFamily:       fonts.semibold,
    color:            C.inkSoft,
    backgroundColor:  C.chipMuted,
    borderRadius:     radii.full,
    paddingHorizontal: 8,
    paddingVertical:   3,
  },
  minTag: {
    fontSize:         fontSize.xs,
    fontFamily:       fonts.semibold,
    color:            C.amber,
    backgroundColor:  C.amberBg,
    borderRadius:     radii.full,
    paddingHorizontal: 8,
    paddingVertical:   3,
  },

  // ── Trilha ────────────────────────────────────────────────────────────────────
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
    width:        '100%',
    height:       TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: C.line,
    overflow:     'hidden',
  },
  fill: {
    height:          '100%',
    backgroundColor: C.ctaBg,
    borderRadius:    TRACK_HEIGHT / 2,
  },

  // ── Thumb ─────────────────────────────────────────────────────────────────────
  thumb: {
    position:        'absolute',
    width:           THUMB_SIZE,
    height:          THUMB_SIZE,
    borderRadius:    THUMB_SIZE / 2,
    backgroundColor: C.ctaBg,
    borderWidth:     3,
    borderColor:     C.card,
  },

  // ── Rótulos ────────────────────────────────────────────────────────────────────
  rangeRow: {
    flexDirection:     'row',
    justifyContent:    'space-between',
    marginTop:         6,
  },
  rangeLabel: {
    fontSize:   fontSize.xs,
    fontFamily: fonts.regular,
    color:      C.inkFaint,
  },
});
