import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  MessageCircle,
  XCircle,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { fonts, fontSize, layout, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ScreenContainer,
  ScreenTopBar,
  FadeScrollView,
  DarkCard,
  LightCard,
  SectionTitle,
  Eyebrow,
  BigValue,
  ConfirmDialog,
  ScalePressable,
} from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';
import { useCancelLoan } from '@/hooks/useLoans';

const STATUS_LABEL: Record<string, string> = {
  analise: 'Em análise',
  captacao: 'Em captação',
  ativo: 'Em andamento',
  vencendo: 'Vence em breve',
  atrasada: 'Com atraso',
  quitado: 'Quitado',
  cancelado: 'Cancelado',
};

function fmtBRL(raw?: string): string | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return (
    'R$\u00a0' +
    n.toLocaleString('pt-BR', {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

type ContractFaq = {
  id: string;
  question: string;
  answer: string;
};

const CONTRACT_FAQS: ContractFaq[] = [
  {
    id: 'desembolso',
    question: 'Quando o valor é liberado?',
    answer:
      'Após a conclusão da análise e da captação, o valor líquido é creditado na conta cadastrada em até 1 dia útil.',
  },
  {
    id: 'atraso',
    question: 'O que acontece se uma parcela atrasar?',
    answer:
      'Em caso de atraso, incidem multa de 2% sobre o valor em aberto e juros de mora de 1% ao mês a partir do primeiro dia após o vencimento.',
  },
  {
    id: 'quitacao',
    question: 'Posso quitar antes do vencimento?',
    answer:
      'Sim. A quitação antecipada é permitida a qualquer momento com desconto proporcional dos juros do período não utilizado, sem multa.',
  },
];

export default function EmprestimoAjudaScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const params = useLocalSearchParams<{
    id?: string;
    status?: string;
    contratoId?: string;
    valor?: string;
  }>();

  const { id, status, contratoId, valor } = params;
  const hasLoanContext = !!(id || contratoId || valor);

  // Se aberta sem contexto de contrato, direciona para a Central de Ajuda geral.
  useEffect(() => {
    if (!hasLoanContext) {
      router.replace('/ajuda' as any);
    }
  }, [hasLoanContext]);

  const podeCancelar = status === 'analise' || status === 'captacao';
  const contratoCodigo = contratoId || (id ? `EMP-${id}` : '');
  const valorFmt = fmtBRL(valor);
  const statusTexto = status ? (STATUS_LABEL[status] ?? '') : '';

  const cancelLoan = useCancelLoan();
  const [showConfirm, setShowConfirm] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  if (!hasLoanContext) {
    return null;
  }

  const handleConfirmCancel = async () => {
    if (!id) return;
    try {
      await cancelLoan.mutateAsync(id);
      setShowConfirm(false);
      // dismiss(2): ajuda → detalhe → empréstimos
      router.dismiss(2);
    } catch (err: unknown) {
      setShowConfirm(false);
      const message =
        err instanceof Error ? err.message : 'Erro ao cancelar. Tente novamente.';
      showToast({
        title: 'Não foi possível cancelar',
        subtitle: message,
        duration: 3200,
      });
    }
  };

  const handleOpenContrato = () => {
    router.push({
      pathname: '/contrato-leitura',
      params: {
        id: id ?? '',
        contratoId: contratoCodigo,
      },
    });
  };

  const handleSupport = () => {
    showToast({
      title: 'Suporte em breve',
      subtitle: contratoCodigo
        ? `Seu atendimento já levará o contrato ${contratoCodigo}.`
        : 'O atendimento estará disponível em breve.',
      duration: 2800,
    });
  };

  return (
    <ScreenContainer>
      <ScreenTopBar title="Ajuda do empréstimo" onBack={() => router.back()} />

      <FadeScrollView
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          {/* Contexto do contrato */}
          <DarkCard style={s.heroCard}>
            <Eyebrow context="dark" style={s.heroEyebrow}>
              {contratoCodigo ? `Contrato ${contratoCodigo}` : 'Empréstimo'}
            </Eyebrow>
            {valorFmt ? (
              <BigValue
                context="dark"
                size="hero"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={s.heroAmount}
              >
                {valorFmt}
              </BigValue>
            ) : null}
            {statusTexto ? (
              <Text style={s.heroSub}>{statusTexto}</Text>
            ) : null}
          </DarkCard>

          {/* Ações sobre este empréstimo */}
          <LightCard style={s.card}>
            <SectionTitle style={s.cardTitle}>Sobre este empréstimo</SectionTitle>

            <ScalePressable
              style={s.actionRow}
              onPress={handleOpenContrato}
              accessibilityRole="button"
            >
              <FileText size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
              <Text style={s.actionLabel}>Ver contrato</Text>
              <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
            </ScalePressable>

            {id ? (
              <View style={s.rowBorder}>
                <ScalePressable
                  style={s.actionRow}
                  onPress={() =>
                    router.push({
                      pathname: '/emprestimo-atividades',
                      params: { id },
                    })
                  }
                  accessibilityRole="button"
                >
                  <Clock size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
                  <Text style={s.actionLabel}>Registro de atividades</Text>
                  <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
                </ScalePressable>
              </View>
            ) : null}

            <View style={s.rowBorder}>
              <ScalePressable
                style={s.actionRow}
                onPress={handleSupport}
                accessibilityRole="button"
              >
                <MessageCircle size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
                <Text style={s.actionLabel}>Falar com suporte</Text>
                <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
              </ScalePressable>
            </View>

            <View style={s.rowBorder}>
              <ScalePressable
                style={s.actionRow}
                onPress={() =>
                  router.push({
                    pathname: '/ajuda' as any,
                    params: { tema: 'emprestimos' },
                  })
                }
                accessibilityRole="button"
              >
                <HelpCircle size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
                <Text style={s.actionLabel}>Ver todas as dúvidas</Text>
                <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
              </ScalePressable>
            </View>
          </LightCard>

          {/* Dúvidas rápidas do contrato */}
          <LightCard style={s.card}>
            <SectionTitle style={s.cardTitle}>Dúvidas rápidas</SectionTitle>
            {CONTRACT_FAQS.map((item, idx) => {
              const isOpen = openFaqId === item.id;
              return (
                <View key={item.id} style={idx > 0 ? s.rowBorder : undefined}>
                  <ScalePressable
                    style={s.faqHeader}
                    onPress={() => setOpenFaqId(isOpen ? null : item.id)}
                    accessibilityRole="button"
                  >
                    <Text style={s.faqQuestion}>{item.question}</Text>
                    {isOpen ? (
                      <ChevronUp size={18} color={C.inkSoft} strokeWidth={2} />
                    ) : (
                      <ChevronDown size={18} color={C.inkSoft} strokeWidth={2} />
                    )}
                  </ScalePressable>
                  {isOpen && (
                    <Text style={s.faqAnswer}>{item.answer}</Text>
                  )}
                </View>
              );
            })}
          </LightCard>

          {/* Cancelamento — só para análise ou captação */}
          {podeCancelar && id ? (
            <LightCard style={s.card}>
              <SectionTitle style={s.cardTitle}>Ações da solicitação</SectionTitle>
              <ScalePressable
                style={s.actionRow}
                onPress={() => setShowConfirm(true)}
                disabled={cancelLoan.isPending}
                accessibilityRole="button"
              >
                <XCircle size={20} color={C.red} strokeWidth={2} style={s.rowIcon} />
                <View style={s.actionTextWrap}>
                  <Text style={[s.actionLabel, s.actionLabelDanger]}>
                    Cancelar solicitação
                  </Text>
                  <Text style={s.actionSub}>
                    {status === 'captacao'
                      ? 'Encerra a captação e cancela o empréstimo.'
                      : 'Remove a solicitação antes de ser analisada.'}
                  </Text>
                </View>
                {!cancelLoan.isPending && (
                  <ChevronRight size={18} color={C.red} strokeWidth={2} />
                )}
              </ScalePressable>
            </LightCard>
          ) : null}
        </View>
      </FadeScrollView>

      <ConfirmDialog
        visible={showConfirm}
        variant="danger"
        title="Tem certeza que deseja cancelar?"
        description={
          status === 'captacao'
            ? 'Isso encerrará a captação e cancelará o empréstimo. Essa ação não pode ser desfeita.'
            : 'A solicitação será removida antes de ser analisada. Essa ação não pode ser desfeita.'
        }
        confirmLabel="Sim, cancelar solicitação"
        onConfirm={handleConfirmCancel}
        onCancel={() => setShowConfirm(false)}
        loading={cancelLoan.isPending}
      />
    </ScreenContainer>
  );
}

const makeStyles = (C: AppPalette) =>
  StyleSheet.create({
    scrollContent: {
      paddingTop: spacing[3],
    },
    inner: {
      width: '100%',
      maxWidth: layout.maxContentWidth,
      alignSelf: 'center',
    },

    heroCard: {
      marginBottom: 14,
    },
    heroEyebrow: {
      marginBottom: 8,
    },
    heroAmount: {
      marginBottom: 6,
    },
    heroSub: {
      fontFamily: fonts.regular,
      fontSize: fontSize.base,
      color: C.onDarkSoft,
    },

    card: {
      marginBottom: 14,
      paddingBottom: spacing[2],
    },
    cardTitle: {
      marginBottom: spacing[2],
    },
    rowBorder: {
      borderTopWidth: 1,
      borderTopColor: C.line,
    },

    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[3],
      minHeight: 54,
      paddingVertical: 10,
    },
    rowIcon: {
      flexShrink: 0,
    },
    actionTextWrap: {
      flex: 1,
      minWidth: 0,
    },
    actionLabel: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: fontSize.md,
      color: C.ink,
      includeFontPadding: false,
    },
    actionLabelDanger: {
      color: C.red,
    },
    actionSub: {
      fontFamily: fonts.regular,
      fontSize: fontSize.xs,
      color: C.inkSoft,
      marginTop: 3,
      includeFontPadding: false,
    },

    faqHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing[3],
      paddingVertical: 14,
    },
    faqQuestion: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: fontSize.md,
      color: C.ink,
      lineHeight: 21,
    },
    faqAnswer: {
      fontFamily: fonts.regular,
      fontSize: fontSize.base,
      color: C.inkSoft,
      lineHeight: 21,
      paddingBottom: 14,
      paddingRight: spacing[4],
    },
  });
