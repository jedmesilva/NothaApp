import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { fonts, fontSize, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScreenTopBar, FadeScrollView, Timeline, TimelineSkeleton } from '@/components/ds';
import type { TimelineEvent, TimelineSubEvent } from '@/components/ds';
import { useLoan, mapLoan } from '@/hooks/useLoans';

function parseTimestamp(iso?: string | null): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function parseDateOnly(isoDate: string): Date {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export default function EmprestimoAtividadesScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const { data, isLoading } = useLoan(id ?? '');

  if (isLoading || !data) {
    return (
      <View style={[s.screen, { paddingTop: topPad }]}>
        <ScreenTopBar title="Atividades" onBack={() => router.back()} />
        <FadeScrollView contentContainerStyle={{ paddingHorizontal: spacing[4], paddingBottom: 48 }}>
          <TimelineSkeleton rows={5} />
        </FadeScrollView>
      </View>
    );
  }

  const emprestimo = mapLoan(data.loan);
  const { parcelasTotal, status } = emprestimo;

  const dataSolicitacao       = parseTimestamp(data.loan.createdAt);
  const dataCaptacaoIniciada  = parseTimestamp(data.loan.fundingStartedAt);
  const dataCaptacaoConcluida = parseTimestamp(data.loan.fundingCompletedAt);
  const dataConcessao         = parseTimestamp(data.loan.grantedAt);
  const dataQuitacao          = parseTimestamp(data.loan.settledAt);

  const jaConcedido        = status !== 'analise' && status !== 'captacao' && status !== 'cancelado';
  const jaCaptacaoIniciada = status !== 'analise';

  const subEventsPagamento: TimelineSubEvent[] = jaConcedido
    ? data.installments.map((inst) => {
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

  const pagas           = subEventsPagamento.filter((p) => p.status === 'paid').length;
  const todosPagesPagos = pagas >= parcelasTotal && parcelasTotal > 0;
  const quitado         = status === 'quitado' || todosPagesPagos;

  const lastPaidDate = quitado
    ? data.installments
        .filter((inst) => inst.status === 'paid' && inst.paidAt)
        .map((inst) => parseTimestamp(inst.paidAt)!)
        .filter(Boolean)
        .sort((a, b) => b.getTime() - a.getTime())[0]
    : undefined;

  const timelineEvents: TimelineEvent[] = [
    { label: 'Solicitado',         date: dataSolicitacao,                                         showTime: !!dataSolicitacao,       done: true               },
    { label: 'Captação iniciada',  date: jaCaptacaoIniciada ? dataCaptacaoIniciada : undefined,   showTime: !!dataCaptacaoIniciada,  done: jaCaptacaoIniciada },
    { label: 'Captação concluída', date: jaConcedido ? dataCaptacaoConcluida : undefined,         showTime: !!dataCaptacaoConcluida, done: jaConcedido        },
    { label: 'Concedido',          date: jaConcedido ? dataConcessao : undefined,                 showTime: !!dataConcessao,         done: jaConcedido        },
    { label: 'Pagamentos',         done: todosPagesPagos, progress: { value: pagas, total: parcelasTotal }, subEvents: subEventsPagamento.length > 0 ? subEventsPagamento : undefined },
    { label: 'Quitado',            date: quitado ? (dataQuitacao ?? lastPaidDate) : undefined,    showTime: !!(dataQuitacao ?? lastPaidDate), done: quitado },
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
