import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';

export type WalletTransaction = {
  id: string;
  walletId: string;
  type:
    | 'deposit'
    | 'withdrawal'
    | 'loan_disbursement'
    | 'loan_payment'
    | 'investment_out'
    | 'investment_return'
    | 'position_transfer_out'
    | 'position_transfer_in';
  direction: 'credit' | 'debit';
  amountCents: number;
  status: 'pending' | 'reserved' | 'completed' | 'failed';
  pixKey?: string | null;
  description?: string | null;
  referenceId?: string | null;
  createdAt: string;
};

export type WalletData = {
  wallet: { id: string; userId: string; balanceCents: number; updatedAt: string };
  transactions: WalletTransaction[];
};

export const TRANSACTION_LABELS: Record<WalletTransaction['type'], string> = {
  deposit:               'Depósito',
  withdrawal:            'Saque via Pix',
  loan_disbursement:     'Empréstimo liberado',
  loan_payment:          'Pagamento de parcela',
  investment_out:        'Investimento realizado',
  investment_return:     'Retorno de investimento',
  position_transfer_out: 'Venda de posição',
  position_transfer_in:  'Compra de posição',
};

export const TRANSACTION_STATUS_LABELS: Record<WalletTransaction['status'], string> = {
  pending:   'Pendente',
  reserved:  'Reservada',
  completed: 'Concluída',
  failed:    'Falhou',
};

export function useWallet() {
  return useQuery({
    queryKey: ['wallet'],
    queryFn: () => apiFetch<WalletData>('/api/wallet'),
  });
}

export type WithdrawInput = {
  amountCents: number;
  pixKey: string;
};

export function useWithdraw() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WithdrawInput) =>
      apiFetch<{ wallet: WalletData['wallet']; transaction: WalletTransaction }>('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
