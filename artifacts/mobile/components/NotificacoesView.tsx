import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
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
import { fonts, fontSize, radii, spacing, layout, type AppPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/contexts/ThemeContext';
import {
  CollapsingScreen,
  Chip,
  ScalePressable,
} from '@/components/ds';
import { useToast } from '@/contexts/ToastContext';
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  type NotificationAPI,
  type NotificationKind,
} from '@/hooks/useNotifications';

type Filtro = 'todas' | 'nao_lidas';

interface NotificacaoItem {
  id: string;
  kind: NotificationKind;
  titulo: string;
  descricao: string;
  hora: string;
  lida: boolean;
  rota: string | null;
}

interface Secao {
  titulo: string;
  data: NotificacaoItem[];
}

const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatNotifTime(date: Date, now: Date): { bucket: string; hora: string } {
  const diffDays = Math.round(
    (startOfDay(now).getTime() - startOfDay(date).getTime()) / (1000 * 60 * 60 * 24),
  );
  const hhmm = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  if (diffDays <= 0) {
    return { bucket: 'Hoje', hora: hhmm };
  }
  if (diffDays === 1) {
    return { bucket: 'Ontem', hora: hhmm };
  }
  if (diffDays < 7) {
    return { bucket: 'Esta semana', hora: `${WEEKDAYS_PT[date.getDay()]} ${hhmm}` };
  }
  return { bucket: 'Anteriores', hora: `${date.getDate()} ${MONTHS_PT[date.getMonth()]}` };
}

function groupNotifications(items: NotificationAPI[]): Secao[] {
  const now = new Date();
  const buckets = new Map<string, NotificacaoItem[]>();

  for (const item of items) {
    const createdAt = new Date(item.createdAt);
    const { bucket, hora } = formatNotifTime(createdAt, now);
    const list = buckets.get(bucket) ?? [];
    list.push({
      id: item.id,
      kind: item.kind,
      titulo: item.title,
      descricao: item.description,
      hora,
      lida: item.readAt !== null,
      rota: item.route,
    });
    buckets.set(bucket, list);
  }

  const order = ['Hoje', 'Ontem', 'Esta semana', 'Anteriores'];
  return order
    .filter((titulo) => (buckets.get(titulo)?.length ?? 0) > 0)
    .map((titulo) => ({ titulo, data: buckets.get(titulo)! }));
}

function getKindMeta(C: AppPalette): Record<NotificationKind, { Icon: LucideIcon; bg: string; color: string }> {
  return {
    vencimento:    { Icon: Clock,         bg: C.amberBg, color: C.amber },
    transferencia: { Icon: ArrowUpRight,  bg: C.blue,    color: C.ink   },
    deposito:      { Icon: ArrowDownLeft, bg: C.greenBg, color: C.green },
    oferta:        { Icon: TrendingUp,    bg: C.blue,    color: C.ink   },
    emprestimo:    { Icon: CheckCircle2,  bg: C.greenBg, color: C.green },
    conta:         { Icon: User,          bg: C.yellow,  color: C.ink   },
  };
}

function NotifItem({
  item,
  onPress,
}: {
  item: NotificacaoItem;
  onPress: () => void;
}) {
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const kindMeta = getKindMeta(C);
  const meta = kindMeta[item.kind] ?? kindMeta.conta;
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
  const { colors: C } = useTheme();
  const s = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const { data, isLoading, isError, refetch } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const [filtro, setFiltro] = useState<Filtro>('todas');

  const notifications = useMemo(() => data?.notifications ?? [], [data]);
  const totalNaoLidas = data?.unreadCount ?? 0;

  const secoesVisiveis = useMemo(() => {
    const filtered = filtro === 'nao_lidas'
      ? notifications.filter((n) => n.readAt === null)
      : notifications;
    return groupNotifications(filtered);
  }, [notifications, filtro]);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  const marcarTodasLidas = () => {
    if (totalNaoLidas === 0 || markAllRead.isPending) return;
    markAllRead.mutate(undefined, {
      onSuccess: () => {
        showToast({ title: 'Todas marcadas como lidas', duration: 2200 });
      },
    });
  };

  const handlePress = (item: NotificacaoItem) => {
    if (!item.lida) {
      markRead.mutate(item.id);
    }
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
    <CollapsingScreen
      title="Notificações"
      onBack={handleBack}
      nestedScrollEnabled
      scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
    >
      <View style={s.body}>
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

        {isLoading ? (
          <View style={s.empty}>
            <ActivityIndicator color={C.ink} />
          </View>
        ) : isError ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <BellOff size={24} color={C.inkFaint} strokeWidth={1.8} />
            </View>
            <Text style={s.emptyTitle}>Erro ao carregar</Text>
            <Text style={s.emptyDesc}>
              Não foi possível buscar suas notificações agora.
            </Text>
            <ScalePressable
              style={s.emptyLinkBtn}
              onPress={() => refetch()}
              accessibilityRole="button"
            >
              <Text style={s.emptyLinkText}>Tentar novamente</Text>
            </ScalePressable>
          </View>
        ) : secoesVisiveis.length > 0 ? (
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
    </CollapsingScreen>
  );
}

const makeStyles = (C: AppPalette) => StyleSheet.create({
  body: {
    paddingHorizontal: spacing[4],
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
