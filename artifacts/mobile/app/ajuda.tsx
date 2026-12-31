import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  MessageCircle,
  Shield,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { fonts, fontSize, layout, radii, spacing, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  ScreenContainer,
  ScreenTopBar,
  FadeScrollView,
  LightCard,
  SectionTitle,
  ScalePressable,
} from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';

type FaqCategory = 'todos' | 'emprestimos' | 'investimentos' | 'saldo' | 'seguranca';

type FaqItem = {
  id: string;
  category: Exclude<FaqCategory, 'todos'>;
  question: string;
  answer: string;
};

const CATEGORIES: { key: FaqCategory; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'emprestimos', label: 'Empréstimos' },
  { key: 'investimentos', label: 'Investimentos' },
  { key: 'saldo', label: 'Saldo e Pix' },
  { key: 'seguranca', label: 'Segurança' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'taxa',
    category: 'emprestimos',
    question: 'Como a taxa do empréstimo é definida?',
    answer:
      'A taxa é calculada de acordo com o prazo escolhido e a oferta de capital disponível no momento da solicitação. Ela fica fixa após a confirmação.',
  },
  {
    id: 'desembolso',
    category: 'emprestimos',
    question: 'Quando o dinheiro cai na minha conta?',
    answer:
      'Após a conclusão da análise e da captação, o valor é creditado na sua conta cadastrada em até 1 dia útil.',
  },
  {
    id: 'quitacao',
    category: 'emprestimos',
    question: 'Posso quitar antecipadamente?',
    answer:
      'Sim. A quitação antecipada pode ser feita a qualquer momento, com desconto proporcional dos juros do período não utilizado e sem multa.',
  },
  {
    id: 'atraso',
    category: 'emprestimos',
    question: 'O que acontece em caso de atraso?',
    answer:
      'Incidem multa de 2% sobre a parcela em aberto e juros de mora de 1% ao mês a partir do primeiro dia após o vencimento.',
  },
  {
    id: 'ofertas',
    category: 'investimentos',
    question: 'Como funcionam as ofertas de investimento?',
    answer:
      'As ofertas aparecem conforme novos empréstimos são disponibilizados. Você pode aceitar o valor sugerido ou ajustar dentro dos limites exibidos antes de confirmar.',
  },
  {
    id: 'retorno',
    category: 'investimentos',
    question: 'Quando recebo os pagamentos da minha posição?',
    answer:
      'Os recebimentos acompanham o cronograma de parcelas do empréstimo e caem diretamente no seu saldo disponível assim que liquidados.',
  },
  {
    id: 'pix',
    category: 'saldo',
    question: 'Quanto tempo leva um saque via Pix?',
    answer:
      'Os saques via Pix são processados automaticamente após a confirmação e costumam cair em poucos instantes.',
  },
  {
    id: 'saldo-retido',
    category: 'saldo',
    question: 'Por que parte do meu saldo pode estar comprometida?',
    answer:
      'Valores aplicados em ofertas ou posições ativas ficam reservados enquanto os contratos estão em andamento e retornam ao saldo conforme são quitados.',
  },
  {
    id: 'seguranca-conta',
    category: 'seguranca',
    question: 'Como manter minha conta protegida?',
    answer:
      'Use uma senha forte, revise seus dados em Segurança regularmente e nunca compartilhe códigos de confirmação com terceiros.',
  },
];

function parseTema(raw?: string): FaqCategory {
  if (raw === 'emprestimos' || raw === 'investimentos' || raw === 'saldo' || raw === 'seguranca') {
    return raw;
  }
  return 'todos';
}

export default function AjudaScreen() {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ tema?: string }>();

  const [activeCategory, setActiveCategory] = useState<FaqCategory>(() => parseTema(params.tema));
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const visibleFaqs = useMemo(() => {
    if (activeCategory === 'todos') return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const soon = (label: string) =>
    showToast({
      title: `${label} em breve`,
      subtitle: 'Essa funcionalidade estará disponível em breve.',
      duration: 2600,
    });

  return (
    <ScreenContainer>
      <ScreenTopBar title="Ajuda" onBack={() => router.back()} />

      <FadeScrollView
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          {/* Filtro por tema */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.chipsRow}
            style={s.chipsScroll}
          >
            {CATEGORIES.map((cat) => {
              const active = cat.key === activeCategory;
              return (
                <ScalePressable
                  key={cat.key}
                  variant="small"
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => {
                    setActiveCategory(cat.key);
                    setOpenFaqId(null);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>
                    {cat.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </ScrollView>

          {/* Dúvidas frequentes */}
          <LightCard style={s.card}>
            <SectionTitle style={s.cardTitle}>Dúvidas frequentes</SectionTitle>
            {visibleFaqs.map((item, idx) => {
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

          {/* Atendimento e conta */}
          <LightCard style={s.card}>
            <SectionTitle style={s.cardTitle}>Atendimento</SectionTitle>

            <ScalePressable
              style={s.actionRow}
              onPress={() => soon('Suporte')}
              accessibilityRole="button"
            >
              <MessageCircle size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
              <Text style={s.actionLabel}>Falar com suporte</Text>
              <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
            </ScalePressable>

            <View style={s.rowBorder}>
              <ScalePressable
                style={s.actionRow}
                onPress={() => router.push('/seguranca' as any)}
                accessibilityRole="button"
              >
                <Shield size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
                <Text style={s.actionLabel}>Segurança da conta</Text>
                <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
              </ScalePressable>
            </View>

            <View style={s.rowBorder}>
              <ScalePressable
                style={s.actionRow}
                onPress={() => soon('Termos e privacidade')}
                accessibilityRole="button"
              >
                <FileText size={20} color={C.ink} strokeWidth={2} style={s.rowIcon} />
                <Text style={s.actionLabel}>Termos e privacidade</Text>
                <ChevronRight size={18} color={C.inkSoft} strokeWidth={2} />
              </ScalePressable>
            </View>
          </LightCard>
        </View>
      </FadeScrollView>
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

    chipsScroll: {
      marginBottom: 14,
    },
    chipsRow: {
      paddingHorizontal: spacing[4],
      gap: 8,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radii.full,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.line,
    },
    chipActive: {
      backgroundColor: C.ctaBg,
      borderColor: C.ctaBg,
    },
    chipText: {
      fontFamily: fonts.semibold,
      fontSize: fontSize['sm+'],
      color: C.inkSoft,
      includeFontPadding: false,
    },
    chipTextActive: {
      color: C.ctaText,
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
    actionLabel: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: fontSize.md,
      color: C.ink,
      includeFontPadding: false,
    },
  });
