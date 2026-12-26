import React, { useEffect, useMemo, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { palette as C, fontSize, radii, spacing } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
  BottomActionBar,
  LightCard,
  SectionTitle,
  BodyText,
  InfoRows,
  AlertBanner,
  DarkButton,
  GhostButton,
} from '@/components/ds';
import { formatBRL } from '@/data/loans';

type StatusTransferencia = 'pendente' | 'concluida' | 'recusada' | 'cancelada';

const STATUS_META: Record<StatusTransferencia, {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  desc: string;
  iconBg: string;
  iconColor: string;
  shortLabel: string;
}> = {
  pendente: {
    icon: 'clock',
    label: 'Transferência pendente',
    desc: 'Seu saque foi enviado e está sendo processado. Em geral leva até 30 minutos.',
    iconBg: C.chipUrgent,
    iconColor: C.ink,
    shortLabel: 'Pendente',
  },
  concluida: {
    icon: 'check-circle',
    label: 'Transferência concluída',
    desc: 'O dinheiro já foi enviado para a chave Pix informada.',
    iconBg: C.chipUrgent,
    iconColor: C.ink,
    shortLabel: 'Concluída',
  },
  recusada: {
    icon: 'alert-circle',
    label: 'Transferência recusada',
    desc: 'O banco destino recusou a transferência. Verifique a chave Pix e tente novamente.',
    iconBg: C.redBg,
    iconColor: C.red,
    shortLabel: 'Recusada',
  },
  cancelada: {
    icon: 'x-circle',
    label: 'Transferência cancelada',
    desc: 'Esta transferência foi cancelada. Seu saldo foi estornado.',
    iconBg: C.redBg,
    iconColor: C.red,
    shortLabel: 'Cancelada',
  },
};

function formatarData(date: Date) {
  return date.toLocaleString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function SaqueComprovanteScreen() {
  const params = useLocalSearchParams<{ valor: string; chave: string }>();

  const valorCentavos = Number(params.valor ?? 0);
  const valorReais = valorCentavos / 100;
  const chave = params.chave ?? '';
  const dataHora = useMemo(() => formatarData(new Date()), []);

  // Simula transição de pendente → concluída em 3s (demo)
  const [status, setStatus] = useState<StatusTransferencia>('pendente');
  useEffect(() => {
    const t = setTimeout(() => setStatus('concluida'), 3000);
    return () => clearTimeout(t);
  }, []);

  const meta = STATUS_META[status];
  const handleVoltar = () => router.push('/(tabs)');

  return (
    <ScreenContainer>
      <ScreenTopBar
        title="Comprovante"
        centered
        right={
          <TouchableOpacity
            onPress={handleVoltar}
            activeOpacity={0.7}
            style={s.fecharBtn}
            accessibilityLabel="Fechar comprovante"
          >
            <Feather name="x" size={18} color={C.ink} />
          </TouchableOpacity>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
        <LightCard style={s.statusCard}>
          <View style={[s.statusIcon, { backgroundColor: meta.iconBg }]}>
            <Feather name={meta.icon} size={28} color={meta.iconColor} />
          </View>
          <SectionTitle style={s.statusLabel}>{meta.label}</SectionTitle>
          <BodyText size={fontSize.md} style={s.statusDesc}>{meta.desc}</BodyText>

          {status === 'pendente' && (
            <View style={s.loadingRow}>
              <View style={s.loadingDot} />
              <View style={[s.loadingDot, { opacity: 0.5 }]} />
              <View style={[s.loadingDot, { opacity: 0.2 }]} />
            </View>
          )}
        </LightCard>

        <LightCard style={s.detalhesCard}>
          <SectionTitle style={s.detalhesTitulo}>Detalhes da transferência</SectionTitle>
          <InfoRows
            items={[
              { label: 'Valor', value: `R$ ${formatBRL(valorReais)}` },
              { label: 'Chave Pix destino', value: chave },
              { label: 'Data e hora', value: dataHora },
              { label: 'Tipo', value: 'Saque via Pix' },
              { label: 'Status', value: meta.shortLabel },
            ]}
          />
        </LightCard>

        {(status === 'recusada' || status === 'cancelada') && (
          <AlertBanner
            variant="error"
            message={
              status === 'recusada'
                ? 'Seu saldo não foi debitado. Tente novamente com outra chave Pix.'
                : 'Seu saldo foi estornado e já está disponível na conta.'
            }
            style={s.avisoBanner}
          />
        )}
      </ScrollView>

      <BottomActionBar>
        {(status === 'recusada' || status === 'cancelada') ? (
          <View style={s.ctaDouble}>
            <GhostButton label="Voltar ao início" filled onPress={handleVoltar} style={{ flex: 1 }} />
            <DarkButton
              label="Tentar novamente"
              onPress={() => router.replace('/saque-valor' as any)}
              style={{ flex: 2 }}
            />
          </View>
        ) : (
          <DarkButton label="Ir para o início" onPress={handleVoltar} />
        )}
      </BottomActionBar>
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  scrollContent: {
    paddingTop: spacing[2],
    paddingBottom: 40,
  },
  fecharBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.xl,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCard: {
    alignItems: 'center',
    padding: spacing[6],
  },
  statusIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[4],
  },
  statusLabel: {
    fontSize: fontSize['2xl'],
    textAlign: 'center',
    marginBottom: spacing[2],
  },
  statusDesc: {
    textAlign: 'center',
    lineHeight: 21,
  },
  loadingRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing[4],
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.inkFaint,
  },
  detalhesCard: {
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
  },
  detalhesTitulo: {
    marginBottom: spacing[2],
  },
  avisoBanner: {
    marginHorizontal: spacing[4],
    marginBottom: spacing[4],
  },
  ctaDouble: {
    flexDirection: 'row',
    gap: spacing[3],
  },
});
