import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/apiClient';
import { useAuth } from '@/contexts/AuthContext';

export type InvestorProfile = {
  id: string;
  userId: string;
  status: 'pending_review' | 'active' | 'suspended';
  totalInvestedCents: number;
  totalReturnsCents: number;
  createdAt: string;
  updatedAt: string;
};

export function useInvestorProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['investor-profile'],
    queryFn: () => apiFetch<{ profile: InvestorProfile | null }>('/api/investor-profile'),
    enabled: Boolean(user),
  });
}

export function useIsInvestorActive() {
  const { data, isLoading, isError } = useInvestorProfile();
  const profile = data?.profile ?? null;
  return {
    profile,
    isInvestorActive: profile?.status === 'active',
    isLoading,
    isError,
  };
}

export function useActivateInvestorProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ profile: InvestorProfile }>('/api/investor-profile', { method: 'POST' }),
    onSuccess: (data) => {
      queryClient.setQueryData(['investor-profile'], data);
      queryClient.invalidateQueries({ queryKey: ['investor-positions'] });
      queryClient.invalidateQueries({ queryKey: ['investor-offers'] });
      queryClient.invalidateQueries({ queryKey: ['investor-cashflows'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
