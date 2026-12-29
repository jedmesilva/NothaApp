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
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: posData, isLoading } = useInvestorPositions();

  if (isLoading) {
    return (
      <CollapsingScreen title="Atividades" onBack={() => router.back()}>
        <View style={s.skeletonWrap}>
          <TimelineSkeleton rows={5} />
        </View>
      </CollapsingScreen>
    );
  }

  const pos = posData?.positions.find((p) => p.id === id);
  if (!pos) {
    return (
      <CollapsingScreen title="Atividades" onBack={() => router.back()}>
        <View style={s.emptyWrap}>
          <Text style={{ color: C.inkFaint, fontFamily: fonts.regular }}>Posição não encontrada.</Text>
        </View>
      </CollapsingScreen>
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
    <CollapsingScreen
      title="Atividades"
      subtitle={pos.loan.contractId}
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
