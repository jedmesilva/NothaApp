/**
 * SliderTrack — trilha interativa compartilhada entre ValueSlider e StepSlider.
 *
 * - Web: eventos DOM nativos de Pointer (pointerdown/move/up/cancel + setPointerCapture
 *   + ResizeObserver) lendo getBoundingClientRect() ao vivo a cada evento. Zero conflito
 *   com ScrollView, PanResponder, selecao de texto ou transicoes de navegacao.
 * - Nativo (iOS/Android): Gesture.Pan() do react-native-gesture-handler usando e.x
 *   diretamente no container do GestureDetector (sem measureInWindow em cache).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Platform,
  StyleSheet,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useOptionalArea } from '@/contexts/AreaContext';

export const THUMB_SIZE = 28;
export const TRACK_HEIGHT = 5;
export const HIT_SLOP = 10;

interface Props {
  /** Razão normalizada atual em [0, 1]. */
  ratio: number;
  /** Chamado com a nova razão [0, 1] no toque inicial e durante o arraste. */
  onRatioChange: (ratio: number) => void;
  /** Notifica início/fim do arraste (ex.: travar ScrollView pai). */
  onDragChange?: (dragging: boolean) => void;
  trackBgColor: string;
  fillColor: string;
  thumbBgColor: string;
  thumbBdColor: string;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return n <= 0 ? 0 : n >= 1 ? 1 : n;
}

function localXToRatio(localX: number, width: number): number {
  if (width <= 0) return 0;
  const usable = width - THUMB_SIZE;
  if (usable > 0) {
    return clamp01((localX - THUMB_SIZE / 2) / usable);
  }
  return clamp01(localX / width);
}

export default function SliderTrack({
  ratio,
  onRatioChange,
  onDragChange,
  trackBgColor,
  fillColor,
  thumbBgColor,
  thumbBdColor,
}: Props) {
  const trackRef = useRef<View | null>(null);
  const widthRef = useRef(0);
  const [trackWidth, setTrackWidth] = useState(0);

  const onRatioChangeRef = useRef(onRatioChange);
  onRatioChangeRef.current = onRatioChange;

  const onDragChangeRef = useRef(onDragChange);
  onDragChangeRef.current = onDragChange;

  const areaCtx = useOptionalArea();
  const gestureLockRef = useRef(areaCtx?.isGestureLocked ?? null);
  gestureLockRef.current = areaCtx?.isGestureLocked ?? null;

  const isDraggingRef = useRef(false);

  const startDrag = useCallback(() => {
    if (isDraggingRef.current) return;
    isDraggingRef.current = true;
    if (gestureLockRef.current) gestureLockRef.current.value = true;
    onDragChangeRef.current?.(true);
  }, []);

  const finishDrag = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (gestureLockRef.current) gestureLockRef.current.value = false;
    onDragChangeRef.current?.(false);
  }, []);

  useEffect(() => {
    return () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        if (gestureLockRef.current) gestureLockRef.current.value = false;
        onDragChangeRef.current?.(false);
      }
    };
  }, []);

  // ── Web: Pointer Events nativos com setPointerCapture e medição ao vivo ────
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = trackRef.current as unknown as HTMLElement | null;
    if (!el || typeof el.addEventListener !== 'function') return;

    const syncWidth = (rectWidth: number) => {
      if (rectWidth > 0 && Math.abs(rectWidth - widthRef.current) > 0.5) {
        widthRef.current = rectWidth;
        setTrackWidth(rectWidth);
      }
    };

    syncWidth(el.getBoundingClientRect().width);

    let activePointerId: number | null = null;

    const updateFromClientX = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      syncWidth(rect.width);
      const nextRatio = localXToRatio(clientX - rect.left, rect.width);
      onRatioChangeRef.current(nextRatio);
    };

    const endDrag = (e?: Event) => {
      if (activePointerId === null) return;
      const pe = e as PointerEvent | undefined;
      if (pe && typeof pe.pointerId === 'number' && pe.pointerId !== activePointerId) {
        return;
      }
      const pid = activePointerId;
      activePointerId = null;
      try {
        if (typeof el.hasPointerCapture === 'function' && el.hasPointerCapture(pid)) {
          el.releasePointerCapture(pid);
        }
      } catch {
        // Ignora caso a captura já tenha sido liberada pelo navegador.
      }
      finishDrag();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      activePointerId = e.pointerId;
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        // Fallback via listeners de window abaixo.
      }
      startDrag();
      updateFromClientX(e.clientX);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateFromClientX(e.clientX);
    };

    const onWindowMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      if (e.cancelable) e.preventDefault();
      updateFromClientX(e.clientX);
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncWidth(el.getBoundingClientRect().width);
      });
      ro.observe(el);
    }

    el.addEventListener('pointerdown', onPointerDown, { passive: false });
    el.addEventListener('pointermove', onPointerMove, { passive: false });
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('lostpointercapture', endDrag);
    el.addEventListener('dragstart', onDragStart);
    window.addEventListener('pointermove', onWindowMove, { passive: false });
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    return () => {
      if (activePointerId !== null) {
        activePointerId = null;
        finishDrag();
      }
      ro?.disconnect();
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endDrag);
      el.removeEventListener('pointercancel', endDrag);
      el.removeEventListener('lostpointercapture', endDrag);
      el.removeEventListener('dragstart', onDragStart);
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [startDrag, finishDrag]);

  // ── Nativo (iOS/Android): Gesture.Pan() com e.x relativo ao GestureDetector ─
  const panGesture = useMemo(() => {
    const updateFromNativeX = (x: number) => {
      const w = widthRef.current;
      if (w <= 0) return;
      onRatioChangeRef.current(localXToRatio(x, w));
    };

    return Gesture.Pan()
      .minDistance(0)
      .shouldCancelWhenOutside(false)
      .hitSlop({ top: HIT_SLOP, bottom: HIT_SLOP, left: 8, right: 8 })
      .runOnJS(true)
      .onBegin((e) => {
        startDrag();
        updateFromNativeX(e.x);
      })
      .onStart((e) => {
        startDrag();
        updateFromNativeX(e.x);
      })
      .onUpdate((e) => {
        updateFromNativeX(e.x);
      })
      .onFinalize(() => {
        finishDrag();
      });
  }, [startDrag, finishDrag]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - widthRef.current) > 0.5) {
      widthRef.current = w;
      setTrackWidth(w);
    }
  };

  const clampedRatio = clamp01(ratio);
  const fillPct = clampedRatio * 100;
  const thumbPx =
    trackWidth > 0 ? clampedRatio * Math.max(0, trackWidth - THUMB_SIZE) : 0;

  const trackContent = (
    <View
      ref={trackRef}
      style={s.trackWrap}
      onLayout={onLayout}
      accessibilityRole="adjustable"
    >
      <View pointerEvents="none" style={[s.track, { backgroundColor: trackBgColor }]}>
        <View
          pointerEvents="none"
          style={[s.fill, { width: `${fillPct}%` as any, backgroundColor: fillColor }]}
        />
      </View>

      <View
        pointerEvents="none"
        style={[
          s.thumb,
          {
            left: thumbPx,
            top: HIT_SLOP,
            backgroundColor: thumbBgColor,
            borderColor: thumbBdColor,
          },
        ]}
      />
    </View>
  );

  if (Platform.OS === 'web') {
    return trackContent;
  }

  return <GestureDetector gesture={panGesture}>{trackContent}</GestureDetector>;
}

const s = StyleSheet.create({
  trackWrap: {
    height: THUMB_SIZE + HIT_SLOP * 2,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
    ...(Platform.OS === 'web'
      ? {
          userSelect: 'none',
          WebkitUserSelect: 'none',
          touchAction: 'none',
          cursor: 'pointer',
        }
      : null),
  } as any,
  track: {
    width: '100%',
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 3,
  },
});
