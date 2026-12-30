/**
 * Alocação Dinâmica (Greedy Chunking), Diluição, Roteamento por Score e Anti-Gaming.
 *
 * Fórmulas canônicas da especificação:
 *   1. offer_amount = min(
 *        remaining_amount,
 *        wallet_balance_available,
 *        accepted_amount_max,
 *        limite_restante_SEP,
 *        cap_diversificacao_emprestimo,
 *        cap_diversificacao_carteira
 *      )
 *   2. Piso de conforto: offer_amount >= accepted_amount_min, EXCETO resíduo final
 *      quando remaining_amount < min_chunk_size * 2.
 *   3. Fallback progressivo do cap por empréstimo: 10% -> 20% -> 35% (1000 -> 2000 -> 3500 bps).
 *   4. Exposição somada em múltiplos rounds: cota_1 + cota_2 <= total * currentCapLoan.
 *   5. Score Credor = (accept_rate * 0.5) + ((1 - inaction_rate) * 0.3) + (pair_relationship_score * 0.2).
 *   6. Anti-Gaming: credor com `REJECTED` no mesmo empréstimo em taxa <= offeredRateBps é excluído.
 */

export const SEP_REGULATORY_LIMIT_CENTS = 1_500_000; // R$ 15.000,00
export const PORTFOLIO_DIVERSIFICATION_CAP_BPS = 500; // 5% de (saldo + carteira ativa)
export const ROUND_CAP_LOAN_BPS_LADDER = [1000, 2000, 3500] as const; // 10% -> 20% -> 35%
export const DEFAULT_MIN_CHUNK_SIZE_CENTS = 10_000; // R$ 100,00
export const OFFER_TTL_SECONDS = 60;
export const OFFER_GRACE_PERIOD_SECONDS = 3;

export function roundLoanCapBps(round: number): number {
  if (round <= 1) return ROUND_CAP_LOAN_BPS_LADDER[0];
  if (round === 2) return ROUND_CAP_LOAN_BPS_LADDER[1];
  return ROUND_CAP_LOAN_BPS_LADDER[2];
}

export function computeLenderScore(params: {
  acceptRate: number;
  inactionRate: number;
  pairRelationshipScore: number;
}): number {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const accept = clamp01(params.acceptRate);
  const inaction = clamp01(params.inactionRate);
  const pair = clamp01(params.pairRelationshipScore);

  const score = accept * 0.5 + (1 - inaction) * 0.3 + pair * 0.2;
  return Number(score.toFixed(6));
}

export interface PriorOfferEventSummary {
  status: "SENT" | "ACCEPTED" | "REJECTED" | "INACTIVE_EXPIRED" | "CANCELLED_OVERFUND";
  offeredRateBps: number;
  offerAmountCents: number;
}

/**
 * Regra Anti-Gaming explícita:
 * Se o credor já recusou (`REJECTED`) uma oferta neste mesmo empréstimo com
 * taxa oferecida **igual ou menor** que a taxa atual (ou seja, não houve melhora
 * suficiente — e no mesmo empréstimo impede recusar para esperar taxa maior
 * no mesmo patamar), ele é excluído.
 *
 * Especificação:
 *   "excluindo credores com `REJECTED` recente para a mesma taxa (ou taxa menor)"
 *   — no enunciado: "implemente explicitamente a exclusão de credores com `REJECTED`
 *   (em taxa igual ou menor) no fallback".
 */
export function isExcludedByAntiGaming(params: {
  priorEventsOnLoan: PriorOfferEventSummary[];
  currentOfferedRateBps: number;
}): boolean {
  return params.priorEventsOnLoan.some(
    (ev) => ev.status === "REJECTED" && ev.offeredRateBps <= params.currentOfferedRateBps,
  );
}

export function hasActivePendingOfferOnLoan(priorEventsOnLoan: PriorOfferEventSummary[]): boolean {
  return priorEventsOnLoan.some((ev) => ev.status === "SENT");
}

export interface ChunkComputationInput {
  loanTotalAmountCents: number;
  remainingAmountCents: number;
  minChunkSizeCents: number;
  currentCapLoanBps: number;
  alreadyAcceptedOnLoanCents: number;
  walletBalanceAvailableCents: number;
  activePortfolioCents: number;
  acceptedAmountMinCents: number;
  acceptedAmountMaxCents: number;
  isQualifiedInvestor: boolean;
  pairActiveOpenBalanceCents: number;
  sepLimitCents?: number;
  portfolioCapBps?: number;
}

export interface ChunkComputationResult {
  eligible: boolean;
  offerAmountCents: number;
  isResidualException: boolean;
  reason?: string;
  limits: {
    remainingAmountCents: number;
    walletBalanceAvailableCents: number;
    acceptedAmountMaxCents: number;
    sepRemainingCents: number;
    loanCapRemainingCents: number;
    portfolioCapCents: number;
  };
}

export function computeOfferChunkCents(input: ChunkComputationInput): ChunkComputationResult {
  const sepLimit = input.sepLimitCents ?? SEP_REGULATORY_LIMIT_CENTS;
  const portfolioCapBps = input.portfolioCapBps ?? PORTFOLIO_DIVERSIFICATION_CAP_BPS;

  const remainingAmountCents = Math.max(0, Math.floor(input.remainingAmountCents));
  const walletBalanceAvailableCents = Math.max(0, Math.floor(input.walletBalanceAvailableCents));
  const acceptedAmountMaxCents = Math.max(0, Math.floor(input.acceptedAmountMaxCents));
  const acceptedAmountMinCents = Math.max(0, Math.floor(input.acceptedAmountMinCents));
  const alreadyAcceptedOnLoanCents = Math.max(0, Math.floor(input.alreadyAcceptedOnLoanCents));

  const sepRemainingCents = input.isQualifiedInvestor
    ? Number.MAX_SAFE_INTEGER
    : Math.max(0, sepLimit - Math.max(0, Math.floor(input.pairActiveOpenBalanceCents)));

  // Cap somado por empréstimo (cota_1 + cota_2 <= total * currentCapLoan)
  const totalLoanCapCents = Math.floor((input.loanTotalAmountCents * input.currentCapLoanBps) / 10000);
  const loanCapRemainingCents = Math.max(0, totalLoanCapCents - alreadyAcceptedOnLoanCents);

  // Cap de diversificação de carteira: 5% do patrimônio total na plataforma (saldo + carteira ativa)
  const wealthCents = walletBalanceAvailableCents + Math.max(0, Math.floor(input.activePortfolioCents));
  const portfolioCapCents = Math.floor((wealthCents * portfolioCapBps) / 10000);

  const limits = {
    remainingAmountCents,
    walletBalanceAvailableCents,
    acceptedAmountMaxCents,
    sepRemainingCents: input.isQualifiedInvestor ? remainingAmountCents : sepRemainingCents,
    loanCapRemainingCents,
    portfolioCapCents,
  };

  if (remainingAmountCents <= 0) {
    return { eligible: false, offerAmountCents: 0, isResidualException: false, reason: "loan_already_funded", limits };
  }

  const rawOffer = Math.min(
    remainingAmountCents,
    walletBalanceAvailableCents,
    acceptedAmountMaxCents,
    sepRemainingCents,
    loanCapRemainingCents,
    portfolioCapCents,
  );

  if (rawOffer <= 0) {
    let reason = "cap_exhausted";
    if (walletBalanceAvailableCents <= 0) reason = "insufficient_wallet_balance";
    else if (!input.isQualifiedInvestor && sepRemainingCents <= 0) reason = "sep_limit_reached";
    else if (loanCapRemainingCents <= 0) reason = "loan_diversification_cap_reached";
    else if (portfolioCapCents <= 0) reason = "portfolio_diversification_cap_reached";
    return { eligible: false, offerAmountCents: 0, isResidualException: false, reason, limits };
  }

  // Exceção de resíduo final: se remaining_amount < min_chunk_size * 2, ignora piso de conforto
  const isResidualException = remainingAmountCents < input.minChunkSizeCents * 2;
  const effectiveFloor = isResidualException ? 1 : Math.max(acceptedAmountMinCents, input.minChunkSizeCents);

  if (!isResidualException && rawOffer < effectiveFloor) {
    return {
      eligible: false,
      offerAmountCents: 0,
      isResidualException: false,
      reason: "below_comfort_floor",
      limits,
    };
  }

  return {
    eligible: true,
    offerAmountCents: rawOffer,
    isResidualException,
    limits,
  };
}
