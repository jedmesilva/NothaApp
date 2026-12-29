/**
 * ResumoEmprestimos — Notha Design System v2.4 summary card for "Meus Empréstimos".
 *
 * Shows total remaining balance ("Falta pagar"), semantic status badge
 * (Atrasado / Vence em breve / Em dia), highlighted next/overdue installment box
 * with calendar block + contextual CTA ("Pagar agora" / "Antecipar parcela"),
 * and optional footer row for pending/review orders.
 *
 * When there are no active loans, renders a clean empty/pending state matching DS v2.4.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ChevronRight, Clock, Users } from 'lucide-react-native';
import { BancoIcon } from '@/components/icons/NothaIcons';
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import { StatusBadge, ScalePressable } from '@/components/ds';
import { formatBRL } from '@/data/loans';

type Props = {
  total: number;
  parcela?: number;
  vencimento?: Date | null;
  ativos: number;
  emCaptacao?: number;
  emAnalise?: number;
  hoje?: Date;
  onAbrir?: () => void;
  onPagar?: () => void;
  onVerCaptacao?: () => void;
  onVerAnalise?: () => void;
};

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function ResumoEmprestimos({
  total,
  parcela = 0,
  vencimento = null,
  ativos,
  emCaptacao = 0,
  emAnalise = 0,
  hoje = new Date(),
  onAbrir,
  onPagar,
  onVerCaptacao,
  onVerAnalise,
}: Props) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const hasPending = emCaptacao > 0 || emAnalise > 0;

  const renderPendingRows = () => (
    <>
      {emCaptacao > 0 && (
        <View style={s.analiseRowWrap}>
          <ScalePressable
            style={s.analiseRow}
            onPressIn={(e) => e.stopPropagation?.()}
            onPress={(e) => {
              e.stopPropagation?.();
              (onVerCaptacao ?? onAbrir)?.();
            }}
            accessibilityRole="button"
          >
            <Users size={18} color={C.inkSoft} strokeWidth={2} />
            <Text style={s.analiseText} numberOfLines={1}>
              {emCaptacao} {emCaptacao === 1 ? 'pedido em captação' : 'pedidos em captação'}
            </Text>
            <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
          </ScalePressable>
        </View>
      )}
      {emAnalise > 0 && (
        <View style={s.analiseRowWrap}>
          <ScalePressable
            style={s.analiseRow}
            onPressIn={(e) => e.stopPropagation?.()}
            onPress={(e) => {
              e.stopPropagation?.();
              (onVerAnalise ?? onAbrir)?.();
            }}
            accessibilityRole="button"
          >
            <Clock size={18} color={C.inkSoft} strokeWidth={2} />
            <Text style={s.analiseText} numberOfLines={1}>
              {emAnalise} {emAnalise === 1 ? 'pedido em análise' : 'pedidos em análise'}
            </Text>
            <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
          </ScalePressable>
        </View>
      )}
    </>
  );

  // Sem empréstimos ativos e sem pedidos em análise/captação: card Dado (DS v2.4)
  if (ativos === 0 && !hasPending) {
    return (
      <ScalePressable style={s.card} onPress={onAbrir} accessibilityRole="button">
        <View style={s.dadoRow}>
          <View style={[s.iconCircle, { width: 46, height: 46, borderRadius: 23 }]}>
            <BancoIcon size={22} color={C.ink} strokeWidth={2} />
          </View>
          <View style={s.dadoTextWrap}>
            <Text style={s.dadoValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              R$ 0
            </Text>
            <Text style={s.apoio} numberOfLines={1}>Nenhum empréstimo ativo</Text>
          </View>
          <ChevronRight size={20} color={C.ink} strokeWidth={2} />
        </View>
      </ScalePressable>
    );
  }

  // Sem empréstimos ativos, mas com pedidos em análise/captação
  if (ativos === 0 || !vencimento) {
    return (
      <ScalePressable style={s.card} onPress={onAbrir} accessibilityRole="button">
        <View style={s.topBtn}>
          <View style={s.entre}>
            <View style={s.leftHeader}>
              <View style={s.iconCircle}>
                <BancoIcon size={20} color={C.ink} strokeWidth={2} />
              </View>
              <Text style={s.apoio}>Falta pagar</Text>
            </View>
            <ChevronRight size={20} color={C.ink} strokeWidth={2} />
          </View>

          <View style={s.pendingTotalWrap}>
            <Text style={s.pendingTotalValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              R$ 0
            </Text>
            <Text style={s.apoio}>Nenhum empréstimo ativo</Text>
          </View>
        </View>

        {renderPendingRows()}
      </ScalePressable>
    );
  }

  const hojeZero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const vencZero = new Date(vencimento.getFullYear(), vencimento.getMonth(), vencimento.getDate());
  const dias = Math.round((vencZero.getTime() - hojeZero.getTime()) / 86400000);

  const status = dias < 0 ? 'atrasado' : dias <= 5 ? 'vencendo' : 'emDia';
  const cor = status === 'atrasado' ? C.red : status === 'vencendo' ? C.amber : C.green;
  const fundo = status === 'atrasado' ? C.redBg : status === 'vencendo' ? C.amberBg : C.greenBg;

  const prazo =
    dias < 0
      ? `Atrasada há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`
      : dias === 0
        ? 'Vence hoje'
        : dias === 1
          ? 'Vence amanhã'
          : `Vence em ${dias} dias`;

  const mesCurto = MESES_CURTOS[vencZero.getMonth()] ?? '';
  const diaNum = vencZero.getDate();

  return (
    <ScalePressable style={s.card} onPress={onAbrir} accessibilityRole="button">
      {/* Cabeçalho do resumo */}
      <View style={s.topBtn}>
        <View style={s.entre}>
          <View style={s.leftHeader}>
            <View style={s.iconCircle}>
              <BancoIcon size={20} color={C.ink} strokeWidth={2} />
            </View>
            <Text style={s.apoio}>Falta pagar</Text>
          </View>
          <StatusBadge status={status} />
        </View>

        <View style={[s.entre, s.totalRow]}>
          <Text style={s.totalValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
            R$ {formatBRL(Math.round(total))}
          </Text>
          <ChevronRight size={20} color={C.ink} strokeWidth={2} />
        </View>

        <Text style={s.apoio}>
          {ativos} {ativos === 1 ? 'empréstimo ativo' : 'empréstimos ativos'}
        </Text>
      </View>

      {/* Caixa destacada da próxima parcela / parcela atrasada */}
      <View style={[s.parcelaBox, { backgroundColor: fundo }, hasPending && s.parcelaBoxWithFooter]}>
        <View style={s.parcelaRow}>
          <View style={s.calBox}>
            <Text style={[s.calMonth, { color: cor }]}>{mesCurto}</Text>
            <Text style={s.calDay}>{diaNum}</Text>
          </View>
          <View style={s.parcelaTextCol}>
            <Text style={s.apoio}>
              {dias < 0 ? 'Parcela atrasada' : 'Próxima parcela'}
            </Text>
            <Text style={s.parcelaValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              R$ {formatBRL(Math.round(parcela))}
            </Text>
            <Text style={[s.prazoText, { color: cor }]} numberOfLines={1}>
              {prazo}
            </Text>
          </View>
        </View>

        <ScalePressable
          style={[
            s.ctaBtn,
            status === 'emDia' ? s.ctaSecondary : s.ctaPrimary,
          ]}
          onPressIn={(e) => e.stopPropagation?.()}
          onPress={(e) => {
            e.stopPropagation?.();
            onPagar?.();
          }}
          accessibilityRole="button"
        >
          <Text
            style={[
              s.ctaText,
              status === 'emDia' ? s.ctaTextSecondary : s.ctaTextPrimary,
            ]}
          >
            {status === 'emDia' ? 'Antecipar parcela' : 'Pagar agora'}
          </Text>
        </ScalePressable>
      </View>

      {/* Rodapé com pedidos em captação / análise */}
      {renderPendingRows()}
    </ScalePressable>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  card: {
    marginHorizontal: spacing[4],
    marginBottom: 14,
    borderRadius: radii.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden',
  },
  dadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  dadoTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  dadoValue: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['4xl'],
    color: C.ink,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  topBtn: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  entre: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  leftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: layout.minTouchTarget / 2,
    backgroundColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  apoio: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.regular,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  totalRow: {
    marginTop: 12,
    marginBottom: 2,
  },
  totalValue: {
    fontFamily: fonts.bold,
    fontSize: fontSize.display,
    lineHeight: 47,
    letterSpacing: -1.2,
    color: C.ink,
    includeFontPadding: false,
  },
  pendingTotalWrap: {
    marginTop: 12,
    gap: 2,
  },
  pendingTotalValue: {
    fontFamily: fonts.semibold,
    fontSize: fontSize['6xl'],
    letterSpacing: -0.6,
    color: C.ink,
    includeFontPadding: false,
  },
  parcelaBox: {
    marginHorizontal: 8,
    marginBottom: 8,
    padding: 14,
    borderRadius: 18,
  },
  parcelaBoxWithFooter: {
    marginBottom: 12,
  },
  parcelaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  calBox: {
    width: 56,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: C.card,
    alignItems: 'center',
    flexShrink: 0,
  },
  calMonth: {
    fontSize: 11,
    fontFamily: fonts.bold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  calDay: {
    fontSize: fontSize['3xl'],
    fontFamily: fonts.bold,
    color: C.ink,
    marginTop: 1,
    includeFontPadding: false,
  },
  parcelaTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  parcelaValue: {
    fontSize: fontSize['4xl'],
    fontFamily: fonts.bold,
    color: C.ink,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  prazoText: {
    fontSize: fontSize['sm+'],
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
  ctaBtn: {
    marginTop: 14,
    height: layout.buttonHeight,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  ctaPrimary: {
    backgroundColor: C.ctaBg,
  },
  ctaSecondary: {
    backgroundColor: C.card,
  },
  ctaText: {
    fontSize: fontSize['lg+'],
    fontFamily: fonts.semibold,
    includeFontPadding: false,
  },
  ctaTextPrimary: {
    color: C.ctaText,
  },
  ctaTextSecondary: {
    color: C.ink,
  },
  analiseRowWrap: {
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  analiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 20,
  },
  analiseText: {
    flex: 1,
    fontSize: fontSize.base,
    fontFamily: fonts.semibold,
    color: C.ink,
    includeFontPadding: false,
  },
});
