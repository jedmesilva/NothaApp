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
import type { TimelineEvent } from '@/components/ds';
import { useInvestorOffers } from '@/hooks/useInvestorOffers';

export default function OfertaAtividadesScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const { data: offersData, isLoading } = useInvestorOffers();

  if (isLoading) {
    return (
      <View style={[s.screen, { paddingTop: topPad }]}>
        <ScreenTopBar title="Atividades" onBack={() => router.back()} />
        <FadeScrollView contentContainerStyle={{ paddingHorizontal: spacing[4], paddingBottom: 48 }}>
          <TimelineSkeleton rows={4} />
        </FadeScrollView>
      </View>
    );
  }

  const offer = offersData?.offers.find((o) => o.id === id);
  if (!offer) {
    return (
      <View style={[s.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: C.inkFaint, fontFamily: fonts.regular }}>Oferta não encontrada.</Text>
      </View>
    );
  }

  const ciclo     = offer.loan.cycle as 'diario' | 'semanal' | 'mensal';
  const cicloMeta = CICLO_META[ciclo];
  const prazoDias = offer.loan.termDays;

  // Ofertas estão sempre em captação
  const jaConcedido           = false;
  const hoje                  = new Date();
  const dataConcessao         = hoje;
  const dataSolicitacao       = addDays(dataConcessao, -3);
  const dataCaptacaoIniciada  = addDays(dataSolicitacao, 1);
  const dataVencimentoFinal   = addDays(dataConcessao, prazoDias);

  const parcelasTotal     = offer.loan.installmentsTotal;
  const parcelasPrevistas = Math.round(prazoDias / cicloMeta.dias);

  const valorInvestido  = offer.maxAmountCents / 100;
  const taxaJurosTotal  = offer.ratePct / 100;
  const totalComRetorno = valorInvestido * (1 + taxaJurosTotal / 100);

  const timelineEvents: TimelineEvent[] = [
    { label: 'Solicitação',            date: dataSolicitacao,       done: true  },
    { label: 'Captação iniciada',      date: dataCaptacaoIniciada,  done: true  },
    { label: 'Investimento realizado', done: false                              },
    { label: 'Captação concluída',     done: false                              },
    { label: 'Concedido',              done: false                              },
    { label: 'Pagamentos',             done: false, progress: { value: 0, total: parcelasPrevistas } },
    { label: 'Encerrado',              done: false                              },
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
