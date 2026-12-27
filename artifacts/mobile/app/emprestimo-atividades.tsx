import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CICLO_META, addDays } from '@/data/loans';
import { fonts, fontSize, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { ScreenTopBar, FadeScrollView, Timeline, TimelineSkeleton } from '@/components/ds';
import type { TimelineEvent, TimelineSubEvent } from '@/components/ds';
import { useLoan, mapLoan } from '@/hooks/useLoans';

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
  const {
    valor, taxaJurosTotal, prazoDias, ciclo, parcelasTotal,
    status, contratoId, diasDesdeConcessao, fundingStartedAt, createdAt,
  } = emprestimo;

  const cicloMeta       = CICLO_META[ciclo];
  const totalAPagar     = valor * (1 + taxaJurosTotal / 100);
  const valorParcela    = totalAPagar / parcelasTotal;

  const hoje = new Date();
  const dataBase = diasDesdeConcessao != null
    ? addDays(hoje, -diasDesdeConcessao)
    : hoje;

  const dataConcessao         = dataBase;
  const dataSolicitacao       = addDays(dataConcessao, -3);
  const dataCaptacaoIniciada  = addDays(dataSolicitacao, 1);
  const dataCaptacaoConcluida = addDays(dataConcessao, -1);
  const dataVencimentoFinal   = addDays(dataConcessao, prazoDias);

  const jaConcedido        = status !== 'analise' && status !== 'captacao' && status !== 'cancelado';
  const jaCaptacaoIniciada = status !== 'analise';

  const subEventsPagamento: TimelineSubEvent[] = jaConcedido
    ? data.installments.map((inst) => {
        const isPaid = inst.status === 'paid';
        return {
          number:      inst.installmentNumber,
          date:        new Date(isPaid && inst.paidAt ? inst.paidAt : inst.dueDate),
          status:      isPaid ? 'paid' : inst.status === 'overdue' ? 'overdue' : 'pending',
          amountCents: inst.amountCents,
        } satisfies TimelineSubEvent;
      })
    : [];

  const pagas           = subEventsPagamento.filter((p) => p.status === 'paid').length;
  const todosPagesPagos = pagas >= parcelasTotal && parcelasTotal > 0;

  const timelineEvents: TimelineEvent[] = [
    { label: 'Solicitado',         date: dataSolicitacao,                                                                             done: true                },
    { label: 'Captação iniciada',  date: jaCaptacaoIniciada ? dataCaptacaoIniciada : undefined,                                       done: jaCaptacaoIniciada  },
    { label: 'Captação concluída', date: jaConcedido        ? dataCaptacaoConcluida : undefined,                                      done: jaConcedido         },
    { label: 'Concedido',          date: jaConcedido        ? dataConcessao : undefined,                                               done: jaConcedido         },
    { label: 'Pagamentos',         done: todosPagesPagos,   progress: { value: pagas, total: parcelasTotal }, subEvents: subEventsPagamento.length > 0 ? subEventsPagamento : undefined },
    { label: 'Quitado',            date: (status === 'quitado' || todosPagesPagos) ? dataVencimentoFinal : undefined, done: status === 'quitado' || todosPagesPagos },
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
