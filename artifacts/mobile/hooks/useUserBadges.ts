import { useMemo } from 'react';
import { useLoans } from '@/hooks/useLoans';
import { useInvestorPositions } from '@/hooks/useInvestorPositions';
import { useIsInvestorActive } from '@/hooks/useInvestorProfile';
import type { SeloIconName } from '@/components/ds/SeloBadge';

export type UserBadge = {
  id: string;
  nome: string;
  regra: string;
  atual: number;
  meta: number;
  icon: SeloIconName;
  earned: boolean;
};

export function useUserBadges() {
  const { data: loans, isLoading: loansLoading, isError: loansError } = useLoans();
  const { isInvestorActive, isLoading: investorLoading, isError: investorError } = useIsInvestorActive();
  const { data: positionsData, isLoading: posLoading, isError: posError } = useInvestorPositions(isInvestorActive);

  const isLoading = loansLoading || investorLoading || (isInvestorActive && posLoading);
  const isError = loansError || investorError || (isInvestorActive && posError);

  return useMemo(() => {
    const validLoans = (loans ?? []).filter((l) => l.status !== 'cancelado');
    const hasPaidInstallment = validLoans.some((l) => l.parcelasPagas > 0);
    const hasOverdueLoan = validLoans.some((l) => l.status === 'atrasado');
    const validPositions = isInvestorActive
      ? (positionsData?.positions ?? []).filter((p) => p.status !== 'cancelled')
      : [];

    const all: UserBadge[] = [
      {
        id: 'primeiro-emprestimo',
        nome: 'Primeiro empréstimo',
        regra: 'Faça seu primeiro empréstimo',
        atual: Math.min(validLoans.length, 1),
        meta: 1,
        icon: 'hand-coin-outline',
        earned: validLoans.length >= 1,
      },
      {
        id: 'pagador-pontual',
        nome: 'Pagador pontual',
        regra: 'Pague uma parcela em dia',
        atual: hasPaidInstallment && !hasOverdueLoan ? 1 : 0,
        meta: 1,
        icon: 'clock-outline',
        earned: hasPaidInstallment && !hasOverdueLoan,
      },
      {
        id: 'cinco-emprestimos',
        nome: '5 empréstimos',
        regra: 'Faça 5 empréstimos',
        atual: Math.min(validLoans.length, 5),
        meta: 5,
        icon: 'layers-outline',
        earned: validLoans.length >= 5,
      },
      ...(isInvestorActive
        ? [
            {
              id: 'primeiro-investimento',
              nome: 'Primeiro investimento',
              regra: 'Invista pela primeira vez',
              atual: Math.min(validPositions.length, 1),
              meta: 1,
              icon: 'trending-up' as SeloIconName,
              earned: validPositions.length >= 1,
            },
          ]
        : []),
      {
        id: 'trouxe-amigos',
        nome: 'Trouxe amigos',
        regra: 'Convide 3 amigos',
        atual: 0,
        meta: 3,
        icon: 'account-group-outline',
        earned: false,
      },
    ];

    const earned = all.filter((b) => b.earned);
    const upcoming = all.filter((b) => !b.earned);

    return {
      all,
      earned,
      upcoming,
      earnedCount: earned.length,
      totalCount: all.length,
      isLoading,
      isError,
    };
  }, [loans, isInvestorActive, positionsData, isLoading, isError]);
}
