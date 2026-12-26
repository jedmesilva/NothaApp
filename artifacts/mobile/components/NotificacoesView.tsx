import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  CheckCircle2,
  CheckCheck,
  User,
  BellOff,
  type LucideIcon,
} from 'lucide-react-native';
import { palette as C, fonts, fontSize, radii, spacing, layout } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
  Chip,
  ScalePressable,
} from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';

type NotifKind = 'vencimento' | 'transferencia' | 'deposito' | 'oferta' | 'emprestimo' | 'conta';
type Filtro = 'todas' | 'nao_lidas';

interface Notificacao {
  id: string;
  kind: NotifKind;
  titulo: string;
  descricao: string;
  hora: string;
  lida: boolean;
  rota?: string;
}

interface Secao {
  titulo: string;
  data: Notificacao[];
}

const NOTIFICACOES_MOCK: Secao[] = [
  {
    titulo: 'Hoje',
    data: [
      {
        id: '1',
        kind: 'vencimento',
        titulo: 'Vencimento em 2 dias',
        descricao: 'Sua parcela de R$ 276 vence na quinta-feira. Evite juros pagando antes do prazo.',
        hora: '09:14',
        lida: false,
        rota: '/(tabs)',
      },
      {
        id: '2',
        kind: 'transferencia',
        titulo: 'Saque realizado',
        descricao: 'R$ 1.500 enviados para rafael@notha.com.br via Pix com sucesso.',
        hora: '08:41',
        lida: false,
        rota: '/saque-comprovante',
      },
    ],
  },
  {
    titulo: 'Esta semana',
    data: [
      {
        id: '3',
        kind: 'oferta',
        titulo: 'Nova oferta disponível',
        descricao: 'Fundo Notha Renda Fixa II está captando. Taxa de 14,2% a.a. com liquidez diária.',
        hora: 'Ter 10:30',
        lida: false,
        rota: '/(tabs)/ofertas',
      },
      {
        id: '4',
        kind: 'deposito',
        titulo: 'Depósito recebido',
        descricao: 'R$ 3.000 foram creditados no seu saldo via Pix.',
        hora: 'Seg 16:05',
        lida: true,
      },
      {
        id: '5',
        kind: 'emprestimo',
        titulo: 'Empréstimo aprovado',
        descricao: 'Seu empréstimo de R$ 8.500 foi aprovado e está disponível para saque.',
        hora: 'Seg 09:22',
        lida: true,
        rota: '/(tabs)',
      },
    ],
  },
  {
    titulo: 'Anteriores',
    data: [
      {
        id: '6',
        kind: 'vencimento',
        titulo: 'Parcela paga com sucesso',
        descricao: 'Recebemos o pagamento de R$ 276 referente ao empréstimo Pessoal.',
        hora: '14 jul',
        lida: true,
      },
      {
        id: '7',
        kind: 'conta',
        titulo: 'Documento solicitado',
        descricao: 'Para continuar usando a conta, envie um comprovante de residência atualizado.',
        hora: '10 jul',
        lida: true,
        rota: '/conta',
      },
      {
        id: '8',
        kind: 'oferta',
        titulo: 'Oferta encerrada',
        descricao: 'Fundo Notha Crédito I atingiu a meta de captação e foi encerrado.',
        hora: '7 jul',
        lida: true,
      },
    ],
  },
];

const KIND_META: Record<NotifKind, { Icon: LucideIcon; bg: string; color: string }> = {
  vencimento:    { Icon: Clock,         bg: C.amberBg, color: C.amber },
  transferencia: { Icon: ArrowUpRight,  bg: C.blue,    color: C.ink   },
  deposito:      { Icon: ArrowDownLeft, bg: C.greenBg, color: C.green },
  oferta:        { Icon: TrendingUp,    bg: C.blue,    color: C.ink   },
  emprestimo:    { Icon: CheckCircle2,  bg: C.greenBg, color: C.green },
  conta:         { Icon: User,          bg: C.yellow,  color: C.ink   },
};

function NotifItem({
  item,
  onPress,
}: {
  item: Notificacao;
  onPress: () => void;
}) {
  const meta = KIND_META[item.kind];
  const isUnread = !item.lida;

  return (
    <ScalePressable
      style={s.row}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View
        style={[
          s.iconWrap,
          { backgroundColor: isUnread ? meta.bg : C.chipMuted },
        ]}
      >
        <meta.Icon
          size={18}
          color={isUnread ? meta.color : C.inkFaint}
          strokeWidth={2}
        />
      </View>

      <View style={s.rowBody}>
        <View style={s.rowTop}>
          <Text
            style={[s.rowTitle, isUnread && s.rowTitleUnread]}
            numberOfLines={1}
          >
            {item.titulo}
          </Text>
          <View style={s.rowMetaRight}>
            <Text style={[s.rowTime, isUnread && s.rowTimeUnread]}>
              {item.hora}
            </Text>
            {isUnread && <View style={s.unreadDot} />}
          </View>
        </View>
        <Text
          style={[s.rowDesc, !isUnread && s.rowDescRead]}
          numberOfLines={2}
        >
          {item.descricao}
        </Text>
      </View>
    </ScalePressable>
  );
}

export interface NotificacoesViewProps {
  onBack?: () => void;
  onNavigateTab?: (area: 'credito' | 'investir', tab?: 'carteira' | 'ofertas') => void;
}

export default function NotificacoesView({ onBack, onNavigateTab }: NotificacoesViewProps) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const [secoes, setSecoes] = useState<Secao[]>(NOTIFICACOES_MOCK);
  const [filtro, setFiltro] = useState<Filtro>('todas');

  const totalNaoLidas = useMemo(
    () => secoes.reduce((sum, sec) => sum + sec.data.filter((n) => !n.lida).length, 0),
    [secoes],
  );

  const secoesVisiveis = useMemo(() => {
    if (filtro === 'todas') return secoes;
    return secoes
      .map((sec) => ({
        ...sec,
        data: sec.data.filter((n) => !n.lida),
      }))
      .filter((sec) => sec.data.length > 0);
  }, [secoes, filtro]);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  const marcarTodasLidas = () => {
    if (totalNaoLidas === 0) return;
    setSecoes((prev) =>
      prev.map((sec) => ({
        ...sec,
        data: sec.data.map((n) => ({ ...n, lida: true })),
      })),
    );
    showToast({ title: 'Todas marcadas como lidas', duration: 2200 });
  };

  const marcarLida = (id: string) => {
    setSecoes((prev) =>
      prev.map((sec) => ({
        ...sec,
        data: sec.data.map((n) => (n.id === id ? { ...n, lida: true } : n)),
      })),
    );
  };

  const handlePress = (item: Notificacao) => {
    marcarLida(item.id);
    if (!item.rota) return;
    if (onNavigateTab) {
      if (item.rota === '/(tabs)') {
        onNavigateTab('credito');
        return;
      }
      if (item.rota === '/(tabs)/ofertas') {
        onNavigateTab('investir', 'ofertas');
        return;
      }
      if (item.rota === '/(tabs)/carteira') {
        onNavigateTab('investir', 'carteira');
        return;
      }
    }
    router.push(item.rota as any);
  };

  return (
    <ScreenContainer>
      {/* Header limpo e padronizado com o restante do app */}
      <ScreenTopBar title="Notificações" onBack={handleBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          {/* Linha de controles no topo do conteúdo (filtros + ação limpa) */}
          <View style={s.toolbar}>
            <View style={s.chipsRow}>
              <Chip
                label="Todas"
                variant="outlined"
                active={filtro === 'todas'}
                onPress={() => setFiltro('todas')}
              />
              <Chip
                label={totalNaoLidas > 0 ? `Não lidas (${totalNaoLidas})` : 'Não lidas'}
                variant="outlined"
                active={filtro === 'nao_lidas'}
                onPress={() => setFiltro('nao_lidas')}
              />
            </View>

            {totalNaoLidas > 0 && (
              <ScalePressable
                style={s.markAllBtn}
                onPress={marcarTodasLidas}
                accessibilityRole="button"
                accessibilityLabel="Marcar todas como lidas"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <CheckCheck size={16} color={C.ink} strokeWidth={2} />
                <Text style={s.markAllText}>Ler todas</Text>
              </ScalePressable>
            )}
          </View>

          {/* Seções agrupadas em cards planos (mesmo padrão do Menu) */}
          {secoesVisiveis.length > 0 ? (
            secoesVisiveis.map((secao) => (
              <View key={secao.titulo} style={s.group}>
                <Text style={s.groupTitle}>{secao.titulo}</Text>
                <View style={s.card}>
                  {secao.data.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      {idx > 0 && <View style={s.divider} />}
                      <NotifItem item={item} onPress={() => handlePress(item)} />
                    </React.Fragment>
                  ))}
                </View>
              </View>
            ))
          ) : (
            <View style={s.empty}>
              <View style={s.emptyIcon}>
                <BellOff size={24} color={C.inkFaint} strokeWidth={1.8} />
              </View>
              <Text style={s.emptyTitle}>
                {filtro === 'nao_lidas' ? 'Tudo lido por aqui' : 'Tudo em dia'}
              </Text>
              <Text style={s.emptyDesc}>
                {filtro === 'nao_lidas'
                  ? 'Você não tem notificações pendentes no momento.'
                  : 'Nenhuma notificação por aqui ainda.'}
              </Text>
              {filtro === 'nao_lidas' && (
                <ScalePressable
                  style={s.emptyLinkBtn}
                  onPress={() => setFiltro('todas')}
                  accessibilityRole="button"
                >
                  <Text style={s.emptyLinkText}>Ver todas as notificações</Text>
                </ScalePressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[1],
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },

  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing[3],
    rowGap: spacing[2],
    marginBottom: spacing[2],
    minHeight: layout.minTouchTarget,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexShrink: 1,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing[1],
    flexShrink: 0,
  },
  markAllText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.sm,
    color: C.ink,
    includeFontPadding: false,
  },

  group: {
    marginTop: spacing[5],
  },
  groupTitle: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.md,
    color: C.inkSoft,
    paddingHorizontal: 4,
    marginBottom: spacing[2],
    includeFontPadding: false,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: spacing[4],
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: C.line,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    paddingVertical: spacing[4],
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
    marginBottom: 4,
  },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.medium,
    fontSize: fontSize.md,
    color: C.inkSoft,
    includeFontPadding: false,
  },
  rowTitleUnread: {
    fontFamily: fonts.bold,
    color: C.ink,
  },
  rowMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  rowTime: {
    fontFamily: fonts.regular,
    fontSize: fontSize.xs,
    color: C.inkFaint,
    includeFontPadding: false,
  },
  rowTimeUnread: {
    fontFamily: fonts.semibold,
    color: C.ink,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.focus,
  },
  rowDesc: {
    fontFamily: fonts.regular,
    fontSize: fontSize['sm+'],
    color: C.inkSoft,
    lineHeight: 19,
  },
  rowDescRead: {
    color: C.inkFaint,
  },

  empty: {
    alignItems: 'center',
    paddingTop: 72,
    paddingHorizontal: spacing[8],
    gap: spacing[2],
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.chipMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize['2xl'],
    color: C.ink,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  emptyDesc: {
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
    color: C.inkSoft,
    textAlign: 'center',
    lineHeight: 21,
  },
  emptyLinkBtn: {
    marginTop: spacing[3],
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
  },
  emptyLinkText: {
    fontFamily: fonts.semibold,
    fontSize: fontSize.base,
    color: C.ink,
    includeFontPadding: false,
  },
});
