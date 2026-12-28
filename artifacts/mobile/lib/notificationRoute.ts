import { router } from 'expo-router';
import type { Area, SaldoTab, CreditoTab, InvestirTab } from '@/contexts/AreaContext';

export type NotificationTab = SaldoTab | CreditoTab | InvestirTab;

export type NotificationRouteTarget =
  | { kind: 'tab'; area: Area; tab?: NotificationTab; filter?: string }
  | { kind: 'push'; href: string };

/**
 * Converte a rota persistida na notificação (incluindo rotas legadas como `/emprestimos`)
 * em um destino válido do app (aba do pager unificado ou tela de detalhe dinâmica).
 */
export function resolveNotificationRoute(rawRoute: string): NotificationRouteTarget {
  const route = rawRoute.trim();
  const [rawPath, rawQuery = ''] = route.split('?');
  const path = rawPath.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(rawQuery);

  // Compatibilidade com notificações legadas que apontavam para a antiga tela /emprestimos
  if (path === '/emprestimos' || path === '/(tabs)/emprestimos') {
    const filter = params.get('filter') ?? params.get('status') ?? undefined;
    return { kind: 'tab', area: 'credito', tab: 'emprestimos', filter };
  }

  if (path === '/(tabs)' || path === '/') {
    return { kind: 'tab', area: 'credito', tab: 'inicio' };
  }

  if (path === '/(tabs)/saldo' || path === '/saldo') {
    return { kind: 'tab', area: 'saldo', tab: 'inicio' };
  }

  if (path === '/(tabs)/extrato' || path === '/extrato') {
    return { kind: 'tab', area: 'saldo', tab: 'extrato' };
  }

  if (path === '/(tabs)/ofertas') {
    return { kind: 'tab', area: 'investir', tab: 'ofertas' };
  }

  if (path === '/(tabs)/ativos') {
    return { kind: 'tab', area: 'investir', tab: 'ativos' };
  }

  if (path === '/(tabs)/carteira') {
    return { kind: 'tab', area: 'investir', tab: 'carteira' };
  }

  return { kind: 'push', href: route };
}

export interface NavigateNotificationOptions {
  onNavigateTab?: (area: Area, tab?: NotificationTab, filter?: string) => void;
  fallbackArea?: {
    setSaldoTab: (tab: SaldoTab) => void;
    setCreditoTab: (tab: CreditoTab) => void;
    setInvestirTab: (tab: InvestirTab) => void;
    openEmprestimos: (filter?: string) => void;
    scrollToArea: (area: Area) => void;
  } | null;
  onClosePanel?: () => void;
}

/**
 * Executa a navegação a partir de uma rota de notificação, funcionando tanto no
 * painel lateral de notificações, quanto na tela standalone `/notificacoes` e em
 * push notifications nativas.
 */
export function navigateFromNotificationRoute(
  rawRoute: string | null | undefined,
  options: NavigateNotificationOptions = {},
): boolean {
  if (!rawRoute) return false;

  const target = resolveNotificationRoute(rawRoute);

  if (target.kind === 'tab') {
    if (options.onNavigateTab) {
      options.onNavigateTab(target.area, target.tab, target.filter);
      return true;
    }

    if (options.fallbackArea) {
      if (target.area === 'saldo') {
        options.fallbackArea.setSaldoTab((target.tab as SaldoTab) ?? 'inicio');
      } else if (target.area === 'credito') {
        if (target.tab === 'emprestimos') {
          options.fallbackArea.openEmprestimos(target.filter);
        } else if (target.tab) {
          options.fallbackArea.setCreditoTab(target.tab as CreditoTab);
        }
      } else if (target.area === 'investir' && target.tab) {
        options.fallbackArea.setInvestirTab(target.tab as InvestirTab);
      }
      options.fallbackArea.scrollToArea(target.area);
    }

    const fallbackHref =
      !options.fallbackArea && target.area === 'saldo'
        ? '/conta'
        : !options.fallbackArea && target.area === 'investir' && target.tab === 'ofertas'
          ? '/(tabs)/ofertas'
          : !options.fallbackArea && target.area === 'investir' && target.tab === 'carteira'
            ? '/(tabs)/carteira'
            : '/(tabs)';

    if (fallbackHref === '/conta') {
      router.push('/conta' as any);
    } else if (router.canDismiss()) {
      router.dismissTo(fallbackHref as any);
    } else {
      router.replace(fallbackHref as any);
    }
    return true;
  }

  options.onClosePanel?.();
  router.push(target.href as any);
  return true;
}
