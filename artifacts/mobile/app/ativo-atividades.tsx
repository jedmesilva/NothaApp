import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CICLO_META } from '@/data/loans';
import { fonts, fontSize, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScreenTopBar, FadeScrollView, Timeline, TimelineSkeleton } from '@/components/ds';
import type { TimelineEvent, TimelineSubEvent } from '@/components/ds';
import { useInvestorPositions, getPosStatus } from '@/hooks/useInvestorPositions';

function parseTimestamp(iso?: string | null): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function parseDateOnly(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export default function AtivoAtividadesScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const { data: posData, isLoading } = useInvestorPositions();

  if (isLoading) {
    return (
      <View style={[s.screen, { paddingTop: topPad }]}>
        <ScreenTopBar title="Atividades" onBack={() => router.back()} />
        <FadeScrollView contentContainerStyle={{ paddingHorizontal: spacing[4], paddingBottom: 48 }}>
          <TimelineSkeleton rows={5} />
        </FadeScrollView>
      </View>
    );
  }

  const pos = posData?.positions.find((p) => p.id === id);
  if (!pos) {
    return (
      <View style={[s.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: C.inkFaint, fontFamily: fonts.regular }}>Posição não encontrada.</Text>
      </View>
    );
  }

  const posStatus = getPosStatus(pos);
  const ciclo     = pos.loan.cycle as 'diario' | 'semanal' | 'mensal';
  const cicloMeta = CICLO_META[ciclo];
  const prazoDias = pos.loan.termDays;

  const jaConcedido           = posStatus !== 'captacao';
  const dataSolicitacao       = parseTimestamp(pos.loan.createdAt);
  const dataCaptacaoIniciada  = parseTimestamp(pos.loan.fundingStartedAt);
  const dataInvestimento      = parseTimestamp(pos.createdAt);
  const dataCaptacaoConcluida = parseTimestamp(pos.loan.fundingCompletedAt);
  const dataConcessao         = parseTimestamp(pos.loan.grantedAt);
  const dataQuitacao          = parseTimestamp(pos.loan.settledAt);

  const parcelasTotal     = pos.loan.installmentsTotal;
  const parcelasRecebidas = pos.installments.filter((i) => i.status === 'paid').length;
  const todosRecebidos    = jaConcedido && parcelasRecebidas >= parcelasTotal && parcelasTotal > 0;
  const jaEncerrado       = posStatus === 'quitado' || todosRecebidos;

  const parcelasPrevistas = !jaConcedido ? Math.round(prazoDias / cicloMeta.dias) : 0;

  const subEventsPagamento: TimelineSubEvent[] = jaConcedido
    ? pos.installments.map((inst) => {
        const isPaid = inst.status === 'paid';
        const paidDate = isPaid ? parseTimestamp(inst.paidAt) : undefined;
        return {
          number:      inst.installmentNumber,
          date:        paidDate ?? parseDateOnly(inst.dueDate),
          showTime:    !!paidDate,
          status:      isPaid ? 'paid' : inst.status === 'overdue' ? 'overdue' : 'pending',
          amountCents: inst.amountCents,
        } satisfies TimelineSubEvent;
      })
    : [];

  const lastPaidDate = jaEncerrado
    ? pos.installments
        .filter((inst) => inst.status === 'paid' && inst.paidAt)
        .map((inst) => parseTimestamp(inst.paidAt)!)
        .filter(Boolean)
        .sort((a, b) => b.getTime() - a.getTime())[0]
    : undefined;

  const encerradoDate = dataQuitacao ?? lastPaidDate;

  const timelineEvents: TimelineEvent[] = [
    { label: 'Solicitação',            date: dataSolicitacao,                                       showTime: !!dataSolicitacao,       done: true        },
    { label: 'Captação iniciada',      date: dataCaptacaoIniciada,                                  showTime: !!dataCaptacaoIniciada,  done: true        },
    { label: 'Investimento realizado', date: dataInvestimento,                                      showTime: !!dataInvestimento,      done: true        },
    { label: 'Captação concluída',     date: jaConcedido ? dataCaptacaoConcluida : undefined,       showTime: !!dataCaptacaoConcluida, done: jaConcedido },
    { label: 'Concedido',              date: jaConcedido ? dataConcessao : undefined,               showTime: !!dataConcessao,         done: jaConcedido },
    { label: 'Pagamentos',             done: todosRecebidos, progress: { value: jaConcedido ? parcelasRecebidas : 0, total: jaConcedido ? parcelasTotal : parcelasPrevistas }, subEvents: subEventsPagamento.length > 0 ? subEventsPagamento : undefined },
    { label: 'Encerrado',              date: jaEncerrado ? encerradoDate : undefined,               showTime: !!encerradoDate,         done: jaEncerrado },
  ];

  return (
    <View style={[s.screen, { paddingTop: topPad }]}>

      {/* Header */}
      <ScreenTopBar title="Atividades" onBack={() => router.back()} />

      <FadeScrollView contentContainerStyle={{ paddingBottom: 48 }}>

        <View style={s.timelineWrap}>
          <Timeline events={timelineEvents} />
        </View>

      </FadeScrollView>
    </View>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  screen:  { flex: 1, backgroundColor: C.bg },

  timelineWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
  },

});
