/**
 * Skeleton primitives — Notha Design System.
 *
 * Blocos de carregamento com pulso suave (60fps via Reanimated) adaptados aos
 * modos claro e escuro e à geometria real dos cards do app.
 */
import React, { useEffect } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { DarkCard, LightCard } from './Card';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({
  width = '100%',
  height = 16,
  radius = radii.sm,
  tone = 'light',
  style,
}: SkeletonProps) {
  const { colors: C } = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const bg =
    tone === 'dark'
      ? 'rgba(255,255,255,0.16)'
      : C.isDark
        ? '#22352A'
        : '#E8ECEA';

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: bg,
        },
        animStyle,
        style,
      ]}
    />
  );
}

/** Skeleton interno do DarkCard de Limite disponível (CreditoHome) */
export function HeroLimitSkeleton() {
  return (
    <View>
      <Skeleton tone="dark" width={118} height={14} radius={radii.full} />
      <Skeleton tone="dark" width="66%" height={42} radius={radii.sm} style={{ marginTop: 12 }} />
      <Skeleton tone="dark" width={110} height={14} radius={radii.full} style={{ marginTop: 10 }} />
      <Skeleton tone="dark" width="100%" height={8} radius={radii.full} style={{ marginTop: 18 }} />
      <View style={staticRow.between}>
        <Skeleton tone="dark" width={132} height={13} radius={radii.full} style={{ marginTop: 10 }} />
        <Skeleton tone="dark" width={34} height={13} radius={radii.full} style={{ marginTop: 10 }} />
      </View>
      <Skeleton tone="dark" width="100%" height={layout.buttonHeight} radius={radii.full} style={{ marginTop: 22 }} />
    </View>
  );
}

/** Skeleton que espelha o card ResumoEmprestimos em CreditoHome */
export function ResumoEmprestimosSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.resumoCard, style]}>
      <View style={s.resumoTop}>
        <View style={staticRow.between}>
          <View style={staticRow.left}>
            <Skeleton width={layout.minTouchTarget} height={layout.minTouchTarget} radius={layout.minTouchTarget / 2} />
            <Skeleton width={76} height={14} radius={radii.full} />
          </View>
          <Skeleton width={82} height={26} radius={radii.full} />
        </View>
        <Skeleton width="56%" height={42} radius={radii.sm} style={{ marginTop: 14 }} />
        <Skeleton width={128} height={13} radius={radii.full} style={{ marginTop: 8 }} />
      </View>

      <View style={s.resumoBox}>
        <View style={staticRow.left}>
          <Skeleton width={56} height={58} radius={16} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="44%" height={12} radius={radii.full} />
            <Skeleton width="58%" height={24} radius={radii.sm} />
            <Skeleton width="50%" height={12} radius={radii.full} />
          </View>
        </View>
        <Skeleton width="100%" height={layout.buttonHeight} radius={radii.full} style={{ marginTop: 14 }} />
      </View>
    </View>
  );
}

/** Skeleton que espelha o LoanCard oficial */
export function LoanCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.loanCard, style]}>
      <View style={staticRow.between}>
        <View style={staticRow.left}>
          <Skeleton width={14} height={14} radius={7} />
          <Skeleton width={96} height={14} radius={radii.full} />
        </View>
        <Skeleton width={88} height={13} radius={radii.full} />
      </View>
      <Skeleton width="58%" height={40} radius={radii.sm} style={{ marginTop: 18 }} />
      <Skeleton width="76%" height={16} radius={radii.full} style={{ marginTop: 10 }} />
      <Skeleton width="100%" height={10} radius={radii.full} style={{ marginTop: 24 }} />
      <Skeleton width={78} height={16} radius={radii.full} style={{ marginTop: 12 }} />
    </View>
  );
}

/** Skeleton que espelha os cards de posição em MeusAtivosView */
export function PositionCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.posCard, style]}>
      <View style={staticRow.between}>
        <Skeleton width={86} height={13} radius={radii.full} />
        <Skeleton width={92} height={28} radius={radii.full} />
      </View>
      <Skeleton width="52%" height={36} radius={radii.sm} style={{ marginTop: 14 }} />
      <Skeleton width="40%" height={14} radius={radii.full} style={{ marginTop: 8 }} />
      <Skeleton width="100%" height={10} radius={radii.full} style={{ marginTop: 20 }} />
      <View style={[staticRow.between, { marginTop: 12 }]}>
        <Skeleton width={104} height={13} radius={radii.full} />
        <Skeleton width={74} height={13} radius={radii.full} />
      </View>
    </View>
  );
}

/** Skeleton que espelha os cards de oferta em OfertasView */
export function OfferCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={[s.posCard, style]}>
      <View style={staticRow.between}>
        <Skeleton width={88} height={12} radius={radii.full} />
        <Skeleton width={94} height={26} radius={radii.full} />
      </View>
      <Skeleton width="46%" height={40} radius={radii.sm} style={{ marginTop: 16 }} />
      <Skeleton width="54%" height={14} radius={radii.full} style={{ marginTop: 8 }} />
      <View style={s.offerDivider} />
      <View style={staticRow.between}>
        <Skeleton width="28%" height={34} radius={radii.sm} />
        <Skeleton width="28%" height={34} radius={radii.sm} />
        <Skeleton width="24%" height={34} radius={radii.sm} />
      </View>
      <View style={s.offerDivider} />
      <Skeleton width="100%" height={10} radius={radii.full} />
      <View style={[staticRow.between, { marginTop: 10 }]}>
        <Skeleton width={84} height={12} radius={radii.full} />
        <Skeleton width={116} height={12} radius={radii.full} />
      </View>
      <Skeleton width="100%" height={layout.buttonHeight} radius={radii.full} style={{ marginTop: 20 }} />
    </View>
  );
}

/** Skeleton de linhas de extrato (SaldoView / conta.tsx) */
export function ExtratoSkeleton({ rows = 4 }: { rows?: number }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View>
      {Array.from({ length: rows }).map((_, i) => (
        <View
          key={i}
          style={[
            s.extratoRow,
            i === rows - 1 && { borderBottomWidth: 0, paddingBottom: 0, marginBottom: 0 },
          ]}
        >
          <Skeleton width={38} height={38} radius={19} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="62%" height={14} radius={radii.full} />
            <Skeleton width="36%" height={12} radius={radii.full} />
          </View>
          <Skeleton width={72} height={15} radius={radii.full} />
        </View>
      ))}
    </View>
  );
}

/** Skeleton de lista de notificações */
export function NotificationListSkeleton({ rows = 5 }: { rows?: number }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={s.notifWrap}>
      <Skeleton width={64} height={12} radius={radii.full} style={{ marginLeft: 4, marginBottom: 10 }} />
      <View style={s.notifCard}>
        {Array.from({ length: rows }).map((_, i) => (
          <View
            key={i}
            style={[
              s.notifRow,
              i > 0 && s.notifDivider,
            ]}
          >
            <Skeleton width={40} height={40} radius={20} />
            <View style={{ flex: 1, gap: 7 }}>
              <Skeleton width="72%" height={14} radius={radii.full} />
              <Skeleton width="90%" height={12} radius={radii.full} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Skeleton completo para telas de detalhe (empréstimo, ativo, oferta) */
export function DetailScreenSkeleton() {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={s.detailWrap}>
      <DarkCard style={{ marginBottom: spacing[4] }}>
        <View style={staticRow.between}>
          <Skeleton tone="dark" width={96} height={14} radius={radii.full} />
          <Skeleton tone="dark" width={90} height={14} radius={radii.full} />
        </View>
        <Skeleton tone="dark" width="60%" height={42} radius={radii.sm} style={{ marginTop: 18 }} />
        <Skeleton tone="dark" width="72%" height={16} radius={radii.full} style={{ marginTop: 10 }} />
        <Skeleton tone="dark" width="100%" height={10} radius={radii.full} style={{ marginTop: 24 }} />
        <Skeleton tone="dark" width={82} height={15} radius={radii.full} style={{ marginTop: 12 }} />
      </DarkCard>

      <LightCard style={{ marginBottom: spacing[4] }}>
        <Skeleton width={104} height={18} radius={radii.full} style={{ marginBottom: 18 }} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={[staticRow.left, { marginBottom: i < 2 ? 20 : 0, gap: 12 }]}>
            <Skeleton width={24} height={24} radius={12} />
            <View style={{ flex: 1, gap: 6 }}>
              <Skeleton width="48%" height={13} radius={radii.full} />
              <Skeleton width="32%" height={17} radius={radii.full} />
            </View>
            <Skeleton width={76} height={38} radius={radii.full} />
          </View>
        ))}
      </LightCard>

      <LightCard style={{ marginBottom: spacing[4] }}>
        <Skeleton width={110} height={18} radius={radii.full} style={{ marginBottom: 16 }} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={[s.condRow, i > 0 && s.condDivider]}>
            <Skeleton width={96} height={13} radius={radii.full} />
            <Skeleton width={112} height={14} radius={radii.full} />
          </View>
        ))}
      </LightCard>
    </View>
  );
}

/** Skeleton da tela Carteira / Dashboard de Investimentos */
export function CarteiraSkeleton() {
  return (
    <View style={{ paddingTop: spacing[2] }}>
      <DarkCard style={{ marginBottom: spacing[4] }}>
        <Skeleton tone="dark" width={120} height={14} radius={radii.full} />
        <Skeleton tone="dark" width="58%" height={42} radius={radii.sm} style={{ marginTop: 12 }} />
        <Skeleton tone="dark" width="44%" height={14} radius={radii.full} style={{ marginTop: 10 }} />
        <Skeleton tone="dark" width="100%" height={10} radius={radii.full} style={{ marginTop: 22 }} />
        <View style={[staticRow.between, { marginTop: 12 }]}>
          <Skeleton tone="dark" width={108} height={13} radius={radii.full} />
          <Skeleton tone="dark" width={88} height={13} radius={radii.full} />
        </View>
      </DarkCard>

      <LightCard style={{ marginBottom: spacing[4] }}>
        <Skeleton width={140} height={16} radius={radii.full} style={{ marginBottom: 16 }} />
        <Skeleton width="46%" height={28} radius={radii.sm} style={{ marginBottom: 8 }} />
        <Skeleton width="62%" height={13} radius={radii.full} style={{ marginBottom: 20 }} />
        <Skeleton width="100%" height={148} radius={radii.lg} />
      </LightCard>
    </View>
  );
}

/** Skeleton para telas de timeline (atividades) */
export function TimelineSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <LightCard style={{ marginTop: spacing[4] }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[staticRow.left, { gap: 14, marginBottom: i < rows - 1 ? 24 : 0 }]}>
          <Skeleton width={22} height={22} radius={11} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="58%" height={15} radius={radii.full} />
            <Skeleton width="38%" height={12} radius={radii.full} />
          </View>
        </View>
      ))}
    </LightCard>
  );
}

/** Skeleton para formulários (editar dados pessoais / endereço) */
export function FormSkeleton({ rows = 4 }: { rows?: number }) {
  const s = useThemedStyles(makeStyles);
  return (
    <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[3] }}>
      <LightCard style={{ marginHorizontal: 0, padding: 0, overflow: 'hidden' }}>
        {Array.from({ length: rows }).map((_, i) => (
          <View key={i} style={[s.formRow, i > 0 && s.condDivider]}>
            <Skeleton width={92} height={12} radius={radii.full} />
            <Skeleton width="72%" height={16} radius={radii.full} style={{ marginTop: 8 }} />
          </View>
        ))}
      </LightCard>
      <Skeleton width="100%" height={layout.buttonHeight} radius={radii.full} style={{ marginTop: spacing[5] }} />
    </View>
  );
}

const staticRow = StyleSheet.create({
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

const makeStyles = (C: AppPalette) => StyleSheet.create({
  resumoCard: {
    marginHorizontal: spacing[4],
    marginBottom: 14,
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  resumoTop: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  resumoBox: {
    marginHorizontal: 8,
    marginBottom: 8,
    padding: 14,
    borderRadius: 18,
    backgroundColor: C.chipMuted,
  },
  loanCard: {
    borderRadius: radii.hero,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 22,
  },
  posCard: {
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    padding: 20,
  },
  offerDivider: {
    height: 1,
    backgroundColor: C.line,
    marginVertical: 16,
  },
  extratoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  notifWrap: {
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
  },
  notifCard: {
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing[4],
  },
  notifDivider: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  detailWrap: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingTop: spacing[3],
  },
  condRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  condDivider: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  formRow: {
    paddingHorizontal: spacing[4],
    paddingVertical: 16,
  },
});
