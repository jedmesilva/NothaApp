/**
 * LoanCard — CardEmprestimo do Notha Design System v2.4.
 *
 * Reutilizado na tela de lista (/emprestimos) e na seção "Meus Empréstimos" da home.
 * Exibe valor, parcela por período, barra de progresso de Pagamento ou Captação,
 * selo semântico do DS v2.4 e detalhes técnicos recolhíveis ("Ver detalhes").
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import {
  Zap,
  Users,
  Clock,
  CircleAlert,
  CheckCheck,
  XCircle,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react-native';
import {
  CICLO_META,
  formatBRL,
  addDays,
  formatDataShort,
  parcelasLabel,
  type Emprestimo,
} from '@/data/loans';
import { fonts, fontSize, radii, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { DetailGrid, ScalePressable } from '@/components/ds';

type Props = {
  loan: Emprestimo;
};

function tempoRelativo(createdAt?: string | null): string | null {
  if (!createdAt) return null;
  const diff = Date.now() - new Date(createdAt).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hrs   = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  const weeks = Math.floor(days / 7);
  if (mins  <  1) return 'agora';
  if (mins  < 60) return `há ${mins}min`;
  if (hrs   < 24) return `há ${hrs}h`;
  if (days  <  7) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  return `há ${weeks} sem.`;
}

type CardSeloStyle = {
  bg: string;
  color: string;
  Icone: LucideIcon;
  baseLabel: string;
};

export function LoanCard({ loan }: Props) {
  const { colors: C } = useTheme();
  const st = useThemedStyles(makeStyles);
  const [aberto, setAberto] = useState(false);

  const cardSelos: Record<string, CardSeloStyle> = {
    ativo:     { bg: C.ctaBg,     color: C.ctaText,  Icone: Zap,         baseLabel: 'Ativo' },
    atrasado:  { bg: C.redBg,     color: C.red,      Icone: CircleAlert, baseLabel: 'Atrasado' },
    captacao:  { bg: C.chipMuted, color: C.inkSoft,  Icone: Users,       baseLabel: 'Em captação' },
    analise:   { bg: C.amberBg,   color: C.amber,    Icone: Clock,       baseLabel: 'Em análise' },
    quitado:   { bg: C.chipMuted, color: C.inkSoft,  Icone: CheckCheck,  baseLabel: 'Quitado' },
    cancelado: { bg: C.chipMuted, color: C.inkSoft,  Icone: XCircle,     baseLabel: 'Cancelado' },
  };

  const cicloMeta     = CICLO_META[loan.ciclo] ?? CICLO_META.mensal;
  const totalAPagar   = loan.valor * (1 + loan.taxaJurosTotal / 100);
  const valorParcela  = loan.parcelasTotal > 0 ? totalAPagar / loan.parcelasTotal : 0;
  const valorPago     = valorParcela * loan.parcelasPagas;
  const percentPago   = loan.parcelasTotal > 0
    ? Math.round((loan.parcelasPagas / loan.parcelasTotal) * 100)
    : 0;
  const valorCaptado  = loan.valorCaptado ?? 0;
  const percentCaptado = loan.valor > 0
    ? Math.round((valorCaptado / loan.valor) * 100)
    : 0;

  const jaConcedido    = loan.status !== 'analise' && loan.status !== 'captacao' && loan.status !== 'cancelado';
  const hoje           = new Date();
  const dataConcessao  = jaConcedido ? addDays(hoje, -(loan.diasDesdeConcessao ?? 0)) : hoje;
  const dataVencimento = addDays(dataConcessao, loan.prazoDias);
  const pct            = Math.min(100, Math.max(0, jaConcedido ? percentPago : percentCaptado));

  const seloStyle = cardSelos[loan.status] ?? cardSelos.analise;
  const IconeSelo = seloStyle.Icone;
  const relativo  = (loan.status === 'captacao' || loan.status === 'analise')
    ? tempoRelativo(loan.status === 'captacao' ? (loan.fundingStartedAt ?? loan.createdAt) : loan.createdAt)
    : null;
  const seloTexto = relativo ? `${seloStyle.baseLabel} ${relativo}` : seloStyle.baseLabel;

  const openDetail = () => {
    router.push({ pathname: '/emprestimo-detalhe', params: { id: String(loan.id) } });
  };

  return (
    <ScalePressable
      style={[st.card, !jaConcedido && st.cardPendente]}
      onPress={openDetail}
      accessibilityRole="button"
    >
      {/* Cabeçalho: eyebrow + selo */}
      <View style={st.headerRow}>
        <Text style={st.eyebrow}>Valor do empréstimo</Text>
        <View style={[st.selo, { backgroundColor: seloStyle.bg }]}>
          <IconeSelo size={14} color={seloStyle.color} strokeWidth={2.1} />
          <Text style={[st.seloText, { color: seloStyle.color }]} numberOfLines={1}>
            {seloTexto}
          </Text>
        </View>
      </View>

      {/* Valor principal + parcela por período */}
      <Text style={st.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        R$ {formatBRL(loan.valor)}
      </Text>
      <Text style={st.subValue}>
        R$ {formatBRL(Math.round(valorParcela))}/{cicloMeta.unidade}
      </Text>

      {/* Progresso: Pagamento ou Captação */}
      <View style={st.progressSection}>
        <Text style={st.rotulo}>{jaConcedido ? 'Pagamento' : 'Captação'}</Text>

        <View style={st.progressHead}>
          <Text style={st.progressLeft}>
            {jaConcedido
              ? (loan.parcelasTotal > 0 ? parcelasLabel(loan.ciclo, loan.parcelasTotal) : '—')
              : `${percentCaptado}% captado`}
          </Text>
          <Text style={st.progressRight}>
            {jaConcedido
              ? `${percentPago}% pago`
              : `R$ ${formatBRL(Math.round(valorCaptado))} de R$ ${formatBRL(loan.valor)}`}
          </Text>
        </View>

        <View style={st.barTrack}>
          <View style={[st.barFill, { width: `${pct}%` as any }]} />
        </View>

        {jaConcedido && (
          <View style={st.progressFooter}>
            <Text style={st.footerText}>R$ {formatBRL(Math.round(valorPago))} pago</Text>
            <Text style={st.footerText}>R$ {formatBRL(Math.round(totalAPagar))} total</Text>
          </View>
        )}
      </View>

      {/* Botão Ver detalhes / Ocultar detalhes */}
      <ScalePressable
        style={st.detailsToggle}
        onPressIn={(e) => e.stopPropagation?.()}
        onPress={(e) => {
          e.stopPropagation?.();
          setAberto((v) => !v);
        }}
        accessibilityRole="button"
      >
        <Text style={st.detailsToggleText}>
          {aberto ? 'Ocultar detalhes' : 'Ver detalhes'}
        </Text>
        <ChevronDown
          size={18}
          color={C.ink}
          strokeWidth={2}
          style={aberto ? { transform: [{ rotate: '180deg' }] } : undefined}
        />
      </ScalePressable>

      {/* Grid de detalhes colapsável */}
      {aberto && (
        <DetailGrid
          style={st.detailGrid}
          items={[
            {
              label: 'Parcelas',
              value: `${loan.parcelasTotal} ${loan.parcelasTotal === 1 ? cicloMeta.unidade : cicloMeta.unidadePlural}`,
              sub: jaConcedido ? `vence ${formatDataShort(dataVencimento)}` : undefined,
            },
            { label: 'Ciclo', value: cicloMeta.label },
            { label: 'Taxa total', value: `${loan.taxaJurosTotal}%` },
            {
              label: loan.status === 'quitado' ? 'Total pago' : 'Total a pagar',
              value: `R$ ${formatBRL(Math.round(totalAPagar))}`,
            },
          ]}
        />
      )}
    </ScalePressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  card: {
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    padding: 22,
  },
  cardPendente: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.dashedMuted,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    flexShrink: 0,
  },
  seloText: {
    fontSize: fontSize.sm,
    fontFamily: fonts.bold,
    includeFontPadding: false,
  },
  value: {
    fontFamily: fonts.bold,
    fontSize: fontSize['6xl'],
    letterSpacing: -0.6,
    color: C.ink,
    marginTop: 6,
    includeFontPadding: false,
  },
  subValue: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkSoft,
    marginTop: 2,
    includeFontPadding: false,
  },
  progressSection: {
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  rotulo: {
    fontSize: 11.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: C.inkSoft,
    includeFontPadding: false,
  },
  progressHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  progressLeft: {
    fontSize: fontSize.lg,
    fontFamily: fonts.bold,
    color: C.ink,
    flexShrink: 1,
    includeFontPadding: false,
  },
  progressRight: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.bold,
    color: C.inkSoft,
    flexShrink: 0,
    includeFontPadding: false,
  },
  barTrack: {
    height: 10,
    marginVertical: 10,
    borderRadius: radii.full,
    backgroundColor: C.chipMuted,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: C.isDark ? C.green : C.dark,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerText: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: layout.minTouchTarget,
    marginTop: 8,
  },
  detailsToggleText: {
    fontSize: fontSize.base,
    fontFamily: fonts.bold,
    color: C.ink,
    includeFontPadding: false,
  },
  detailGrid: {
    marginTop: 10,
  },
});
