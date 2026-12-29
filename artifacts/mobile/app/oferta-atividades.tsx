import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CICLO_META } from '@/data/loans';
import { fonts, spacing } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { CollapsingScreen, Timeline, TimelineSkeleton } from '@/components/ds';
import type { TimelineEvent } from '@/components/ds';
import { useInvestorOffers } from '@/hooks/useInvestorOffers';

function parseTimestamp(iso?: string | null): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export default function OfertaAtividadesScreen() {
  const { colors: C } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: offersData, isLoading } = useInvestorOffers();

  if (isLoading) {
    return (
      <CollapsingScreen title="Atividades" onBack={() => router.back()}>
        <View style={s.skeletonWrap}>
          <TimelineSkeleton rows={4} />
        </View>
      </CollapsingScreen>
    );
  }

  const offer = offersData?.offers.find((o) => o.id === id);
  if (!offer) {
    return (
      <CollapsingScreen title="Atividades" onBack={() => router.back()}>
        <View style={s.emptyWrap}>
          <Text style={{ color: C.inkFaint, fontFamily: fonts.regular }}>Oferta não encontrada.</Text>
        </View>
      </CollapsingScreen>
    );
  }

  const ciclo     = offer.loan.cycle as 'diario' | 'semanal' | 'mensal';
  const cicloMeta = CICLO_META[ciclo];
  const prazoDias = offer.loan.termDays;

  const dataSolicitacao      = parseTimestamp(offer.loan.createdAt);
  const dataCaptacaoIniciada = parseTimestamp(offer.loan.fundingStartedAt);

  const parcelasPrevistas = Math.round(prazoDias / cicloMeta.dias);

  const timelineEvents: TimelineEvent[] = [
    { label: 'Solicitação',            date: dataSolicitacao,      showTime: !!dataSolicitacao,      done: true  },
    { label: 'Captação iniciada',      date: dataCaptacaoIniciada, showTime: !!dataCaptacaoIniciada, done: true  },
    { label: 'Investimento realizado', done: false },
    { label: 'Captação concluída',     done: false },
    { label: 'Concedido',              done: false },
    { label: 'Pagamentos',             done: false, progress: { value: 0, total: parcelasPrevistas } },
    { label: 'Encerrado',              done: false },
  ];

  return (
    <CollapsingScreen
      title="Atividades"
      subtitle={offer.loan.contractId}
      onBack={() => router.back()}
    >
      <View style={s.timelineWrap}>
        <Timeline events={timelineEvents} />
      </View>
    </CollapsingScreen>
  );
}

const s = StyleSheet.create({
  skeletonWrap: {
    paddingHorizontal: spacing[4],
  },
  emptyWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[8],
    alignItems: 'center',
  },
  timelineWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
  },
});
