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
  const trackWidth    = useRef(0);
  const [trackWidthState, setTrackWidthState] = useState(0);
  const currentCents  = useRef(valueCents);
  const minRef        = useRef(minCents);
  const maxRef        = useRef(maxCents);
  const onChangeRef   = useRef(onChange);
  const grantTouchX   = useRef(0);   // locationX do ponto de toque inicial

  const areaCtx       = useOptionalArea();
  const gestureLock   = useRef(areaCtx?.isGestureLocked ?? null);
  gestureLock.current = areaCtx?.isGestureLocked ?? null;

  currentCents.current = valueCents;
  minRef.current       = minCents;
  maxRef.current       = maxCents;
  onChangeRef.current  = onChange;

  // ── Converte posição em pixels → cents (clampado e snappado) ─────────────────
  function pixelToCents(px: number): number {
    const w = trackWidth.current;
    if (w <= 0) return currentCents.current;
    const ratio   = Math.max(0, Math.min(1, px / w));
    const raw     = minRef.current + ratio * (maxRef.current - minRef.current);
    return Math.round(raw / 100) * 100;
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
        // locationX = posição do dedo dentro do trackWrap
        const lx = evt.nativeEvent.locationX;
        grantTouchX.current = lx;
        // Thumb pula imediatamente para onde o usuário tocou
        const newValue = pixelToCents(lx);
        if (newValue !== currentCents.current) {
          onChangeRef.current(newValue);
        }
      },

      onPanResponderMove: (_, gs) => {
        if (trackWidth.current === 0) return;
        // Posição atual = ponto do toque inicial + delta desde então
        const newX     = grantTouchX.current + gs.dx;
        const newValue = pixelToCents(newX);
        if (newValue !== currentCents.current) {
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
  };

  // ── Posição do thumb ──────────────────────────────────────────────────────────
  // O thumb viaja de 0 a (trackWidth - THUMB_SIZE), mantendo-se sempre dentro
  // dos limites visuais da trilha.
  const range    = maxCents - minCents;
  const fillPct  = range > 0 ? ((valueCents - minCents) / range) * 100 : 0;
  const thumbPx  = trackWidthState > 0 && range > 0
    ? ((valueCents - minCents) / range) * (trackWidthState - THUMB_SIZE)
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
        style={s.trackWrap}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        {/* Trilha */}
        <View style={[s.track, { backgroundColor: trackBgColor }]}>
          <View style={[s.fill, { width: `${fillPct}%` as any, backgroundColor: fillColor }]} />
        </View>

        {/* Thumb — posicionado com left dentro do trackWrap */}
        <View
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
  },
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
