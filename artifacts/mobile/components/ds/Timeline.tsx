/**
 * Timeline — linha do tempo vertical do DS.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronUp, ChevronDown } from 'lucide-react-native';
import { CheckIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { formatDataShortComAno, formatDataShortHora, formatBRL } from '@/data/loans';
import { ScalePressable } from './ScalePressable';

export type TimelineSubEvent = {
  number: number;
  date: Date;
  showTime?: boolean;
  status: 'paid' | 'overdue' | 'pending';
  amountCents?: number;
};

export type TimelineEvent =
  | {
      label: string;
      date?: Date;
      showTime?: boolean;
      done: boolean;
      progress?: undefined;
    }
  | {
      label: string;
      date?: undefined;
      showTime?: undefined;
      done: boolean;
      progress: { value: number; total: number };
      subEvents?: TimelineSubEvent[];
    };

type Props = {
  events: TimelineEvent[];
};

const DOT         = 22;
const LINE_W      = 2;
const ROW_GAP     = 32;
const DRAW_STEP   = 180;
const BEAM_HEIGHT = 44;
const BEAM_TRAVEL = 1350;
const BEAM_PAUSE  = 520;

function TimelineConnector({
  isDone,
  isActive,
  index,
  drawCompleteDelay,
}: {
  isDone: boolean;
  isActive: boolean;
  index: number;
  drawCompleteDelay: number;
}) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const [lineH, setLineH] = useState(0);

  const drawProgress = useSharedValue(0);
  const beamProgress = useSharedValue(0);

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(h - lineH) > 0.5) {
      setLineH(h);
    }
  };

  useEffect(() => {
    if (!isDone) {
      drawProgress.value = 0;
      return;
    }
    drawProgress.value = 0;
    drawProgress.value = withDelay(
      index * DRAW_STEP,
      withTiming(1, {
        duration: DRAW_STEP + 60,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [isDone, index, drawProgress]);

  useEffect(() => {
    if (!isActive) {
      beamProgress.value = 0;
      return;
    }
    beamProgress.value = 0;
    beamProgress.value = withDelay(
      drawCompleteDelay,
      withRepeat(
        withSequence(
          withTiming(1, {
            duration: BEAM_TRAVEL,
            easing: Easing.inOut(Easing.ease),
          }),
          withDelay(
            BEAM_PAUSE,
            withTiming(0, { duration: 0 }),
          ),
        ),
        -1,
        false,
      ),
    );
  }, [isActive, drawCompleteDelay, beamProgress]);

  const fillStyle = useAnimatedStyle(() => {
    const h = lineH > 0 ? lineH : 120;
    return {
      transform: [{ translateY: (drawProgress.value - 1) * h }],
    };
  }, [lineH]);

  const beamStyle = useAnimatedStyle(() => {
    const h = lineH > 0 ? lineH : 120;
    const y = -BEAM_HEIGHT + beamProgress.value * (h + BEAM_HEIGHT);
    const edgeOpacity =
      beamProgress.value < 0.08
        ? beamProgress.value / 0.08
        : beamProgress.value > 0.92
          ? (1 - beamProgress.value) / 0.08
          : 1;
    return {
      opacity: edgeOpacity,
      transform: [{ translateY: y }],
    };
  }, [lineH]);

  const beamColors: readonly [string, string, string, string] = C.isDark
    ? ['rgba(110,209,151,0)', 'rgba(110,209,151,0.85)', '#FFFFFF', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)'];

  return (
    <View style={s.line} onLayout={handleLayout}>
      {isDone && (
        <Animated.View
          style={[
            s.lineFill,
            isActive && C.isDark && s.lineFillActiveDark,
            fillStyle,
          ]}
        />
      )}
      {isActive && lineH > 0 && (
        <Animated.View style={[s.beamWrap, beamStyle]} pointerEvents="none">
          <LinearGradient
            colors={beamColors}
            locations={[0, 0.45, 0.65, 1]}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
      )}
    </View>
  );
}

export function Timeline({ events }: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const currentIdx = events.findIndex((e) => !e.done);
  const drawSegmentsCount = currentIdx > 0 ? currentIdx : events.filter((e) => e.done).length;
  const drawCompleteDelay = Math.max(220, drawSegmentsCount * DRAW_STEP + 100);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const toggle = (i: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  return (
    <View>
      {events.map((event, i) => {
        const isLast            = i === events.length - 1;
        const isDone            = event.done;
        const isCurrent         = i === currentIdx;
        const isPending         = !isDone && !isCurrent;
        const isActiveConnector = isDone && currentIdx > 0 && i === currentIdx - 1;
        const isProgress        = event.progress !== undefined;
        const allPaid           = isProgress && event.progress!.value >= event.progress!.total;
        const pctBar            = isProgress && event.progress!.total > 0
          ? event.progress!.value / event.progress!.total
          : 0;
        const subEvents         = isProgress ? (event as any).subEvents as TimelineSubEvent[] | undefined : undefined;
        const hasSubEvents      = !!subEvents && subEvents.length > 0;
        const isExpanded        = expanded.has(i);

        return (
          <View key={event.label} style={s.row}>
            <View style={s.rail}>
              <View style={[
                s.dot,
                isDone    && s.dotDone,
                isCurrent && s.dotCurrent,
                isPending && s.dotPending,
              ]}>
                {isDone    && <CheckIcon size={11} color={C.isDark ? '#0E1712' : '#fff'} strokeWidth={3} />}
                {isCurrent && <View style={s.dotCurrentCore} />}
              </View>
              {!isLast && (
                <TimelineConnector
                  isDone={isDone}
                  isActive={isActiveConnector}
                  index={i}
                  drawCompleteDelay={drawCompleteDelay}
                />
              )}
            </View>

            <View style={s.content}>
              <ScalePressable
                disabled={!hasSubEvents}
                onPress={() => toggle(i)}
                style={s.labelRow}
              >
                <Text style={[
                  s.label,
                  isCurrent && s.labelCurrent,
                  isPending && s.labelPending,
                ]}>
                  {event.label}
                </Text>

                {isCurrent && !isProgress && (
                  <View style={s.pillCurrent}>
                    <Text style={s.pillCurrentText}>em andamento</Text>
                  </View>
                )}

                {hasSubEvents && (
                  isExpanded ? (
                    <ChevronUp size={14} color={C.inkFaint} strokeWidth={2} style={{ marginLeft: 'auto' }} />
                  ) : (
                    <ChevronDown size={14} color={C.inkFaint} strokeWidth={2} style={{ marginLeft: 'auto' }} />
                  )
                )}
              </ScalePressable>

              {isProgress && !allPaid && pctBar > 0 && (
                <View style={s.miniBarTrack}>
                  <View style={[s.miniBarFill, { width: `${Math.round(pctBar * 100)}%` }]} />
                </View>
              )}

              {isProgress ? (
                <Text style={[s.sub, isPending && s.subFaint]}>
                  {allPaid
                    ? 'Todos os pagamentos realizados'
                    : `${event.progress!.value}/${event.progress!.total} restantes`}
                </Text>
              ) : event.date ? (
                <Text style={[s.sub, isPending && s.subFaint]}>
                  {event.showTime ? formatDataShortHora(event.date) : formatDataShortComAno(event.date)}
                </Text>
              ) : null}

              {hasSubEvents && isExpanded && (
                <View style={s.subList}>
                  {subEvents!.map((sub, si) => {
                    const isPaid    = sub.status === 'paid';
                    const isOverdue = sub.status === 'overdue';
                    const amount    = sub.amountCents != null ? sub.amountCents / 100 : null;
                    const formattedDate = sub.showTime
                      ? formatDataShortHora(sub.date)
                      : formatDataShortComAno(sub.date);
                    const dateLabel = isPaid
                      ? `Pago em ${formattedDate}`
                      : isOverdue
                      ? `Venceu em ${formattedDate}`
                      : `Vence em ${formattedDate}`;

                    return (
                      <View
                        key={si}
                        style={[
                          s.subRow,
                          si > 0 && s.subRowBorder,
                          isOverdue && s.subRowOverdue,
                        ]}
                      >
                        <View style={[s.subNum, isPaid && s.subNumPaid, isOverdue && s.subNumOverdue]}>
                          <Text style={[s.subNumText, (isOverdue || (isPaid && C.isDark)) && s.subNumTextAlt]}>
                            {sub.number}
                          </Text>
                        </View>

                        <View style={s.subInfo}>
                          <Text style={[s.subDateLabel, isOverdue && s.subDateLabelOverdue]}>
                            {dateLabel}
                          </Text>
                          {amount != null && (
                            <Text style={s.subAmount}>R$ {formatBRL(Math.round(amount))}</Text>
                          )}
                        </View>

                        {isPaid && <CheckIcon size={14} color={C.inkSoft} strokeWidth={2.5} />}
                        {isOverdue && (
                          <Text style={s.subOverdueTag}>Em atraso</Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 16,
    paddingBottom: ROW_GAP,
  },
  rail: {
    alignItems: 'center',
    width: DOT,
    flexShrink: 0,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dotDone:        { backgroundColor: C.ink },
  dotCurrent:     { backgroundColor: C.card, borderWidth: 2.5, borderColor: C.ink },
  dotCurrentCore: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.ink },
  dotPending:     { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line },
  line: {
    flex: 1,
    width: LINE_W,
    marginTop: 5,
    marginBottom: -(ROW_GAP),
    backgroundColor: C.line,
    borderRadius: LINE_W,
    overflow: 'hidden',
    position: 'relative',
  },
  lineFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: C.ink,
    borderRadius: LINE_W,
  },
  lineFillActiveDark: {
    backgroundColor: 'rgba(240,245,242,0.34)',
  },
  beamWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: BEAM_HEIGHT,
  },
  content:  { flex: 1, paddingTop: 1 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  label:        { fontSize: fontSize.md, fontFamily: fonts.bold, color: C.ink, letterSpacing: -0.1 },
  labelCurrent: { color: C.ink },
  labelPending: { color: C.inkFaint, fontFamily: fonts.semibold },
  sub:          { fontSize: fontSize['sm+'], fontFamily: fonts.regular, color: C.inkSoft, lineHeight: 17 },
  subFaint:     { color: C.inkFaint },
  miniBarTrack: {
    height: 3,
    backgroundColor: C.line,
    borderRadius: radii.full,
    overflow: 'hidden',
    marginBottom: 6,
    marginTop: 2,
  },
  miniBarFill: { height: 3, backgroundColor: C.ink, borderRadius: radii.full },
  pillCurrent:     { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radii.full, backgroundColor: C.chipMuted },
  pillCurrentText: { fontSize: fontSize.xs, fontFamily: fonts.bold, color: C.inkSoft },
  subList: {
    marginTop: spacing[3],
    borderRadius: radii.lg,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  subRowBorder:  { borderTopWidth: 1, borderTopColor: C.line },
  subRowOverdue: { backgroundColor: C.redBg },
  subNum: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subNumPaid:     { backgroundColor: C.isDark ? C.ctaBg : C.chipMuted },
  subNumOverdue:  { backgroundColor: C.dangerSolidBg },
  subNumText:     { fontSize: fontSize.xs, fontFamily: fonts.bold, color: C.inkSoft, includeFontPadding: false, textAlign: 'center', textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
  subNumTextAlt:  { color: '#fff' },
  subInfo:              { flex: 1 },
  subDateLabel:         { fontSize: fontSize['sm+'], fontFamily: fonts.regular, color: C.inkSoft },
  subDateLabelOverdue:  { color: C.red, fontFamily: fonts.semibold },
  subAmount:            { fontSize: fontSize.xs, fontFamily: fonts.regular, color: C.inkFaint, marginTop: 1 },
  subOverdueTag: { fontSize: fontSize.xs, fontFamily: fonts.bold, color: C.red, flexShrink: 0 },
});
