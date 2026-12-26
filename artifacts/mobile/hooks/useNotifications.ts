import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';

export type NotificationKind =
  | 'vencimento'
  | 'transferencia'
  | 'deposito'
  | 'oferta'
  | 'emprestimo'
  | 'conta';

export type NotificationAPI = {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  description: string;
  route: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationsResponse = {
  notifications: NotificationAPI[];
  unreadCount: number;
};

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<NotificationsResponse>('/api/notifications'),
    enabled,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ notification: NotificationAPI }>(`/api/notifications/${id}/read`, {
        method: 'PATCH',
      }),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const prev = queryClient.getQueryData<NotificationsResponse>(['notifications']);
      if (prev) {
        const target = prev.notifications.find((n) => n.id === id);
        if (target && !target.readAt) {
          const nowIso = new Date().toISOString();
          queryClient.setQueryData<NotificationsResponse>(['notifications'], {
            notifications: prev.notifications.map((n) =>
              n.id === id ? { ...n, readAt: nowIso } : n,
            ),
            unreadCount: Math.max(0, prev.unreadCount - 1),
          });
        }
      }
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['notifications'], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ updatedCount: number }>('/api/notifications/read-all', {
        method: 'PATCH',
      }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const prev = queryClient.getQueryData<NotificationsResponse>(['notifications']);
      if (prev) {
        const nowIso = new Date().toISOString();
        queryClient.setQueryData<NotificationsResponse>(['notifications'], {
          notifications: prev.notifications.map((n) =>
            n.readAt ? n : { ...n, readAt: nowIso },
          ),
          unreadCount: 0,
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['notifications'], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
