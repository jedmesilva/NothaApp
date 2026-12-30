/**
 * Regras de Arbitragem de Spread e Precificação Dinâmica do Leilão P2P.
 *
 * Todas as taxas são inteiros em **basis points (bps)**:
 *   - 0,15% a.m. = 15 bps
 *   - 0,30% a.m. = 30 bps
 *   - 2,80% a.m. = 280 bps
 *   - 14,20%     = 1420 bps
 *
 * Regra canônica:
 *   - Taxa do tomador (`borrowerFixedRateBps`) é FIXA após aceite do contrato.
 *   - Taxa inicial oferecida aos credores (`minStartingLenderRateBps`) parte abaixo
 *     do teto permitido, garantindo `Spread >= minPlatformSpreadBps`.
 *   - A cada `rejectionsPerStep` recusas explícitas (`REJECTED`), a taxa sobe
 *     `stepUpBps`, travada no teto `borrowerFixedRateBps - minPlatformSpreadBps`.
 *   - Inação (`INACTIVE_EXPIRED`) NUNCA sobe a taxa.
 */

export const DEFAULT_MIN_PLATFORM_SPREAD_BPS = 30; // 0,30%
export const DEFAULT_STEP_UP_BPS = 15;             // +0,15%
export const DEFAULT_REJECTIONS_PER_STEP = 2;      // a cada 2 REJECTED
export const DEFAULT_INITIAL_DISCOUNT_BELOW_CEILING_BPS = 30; // começa 0,30% abaixo do teto

export interface QuoteRateEnvelope {
  borrowerFixedRateBps: number;
  minPlatformSpreadBps: number;
  maxLenderRateBps: number;
  minStartingLenderRateBps: number;
}

export function computeQuoteRates(params: {
  borrowerRateBps: number;
  minPlatformSpreadBps?: number;
  initialDiscountBelowCeilingBps?: number;
}): QuoteRateEnvelope {
  const borrowerFixedRateBps = Math.max(0, Math.round(params.borrowerRateBps));
  const minPlatformSpreadBps = Math.max(
    0,
    Math.round(params.minPlatformSpreadBps ?? DEFAULT_MIN_PLATFORM_SPREAD_BPS),
  );
  const maxLenderRateBps = Math.max(0, borrowerFixedRateBps - minPlatformSpreadBps);
  const discount = Math.max(
    0,
    Math.round(params.initialDiscountBelowCeilingBps ?? DEFAULT_INITIAL_DISCOUNT_BELOW_CEILING_BPS),
  );
  const minStartingLenderRateBps = Math.max(0, maxLenderRateBps - discount);

  return {
    borrowerFixedRateBps,
    minPlatformSpreadBps,
    maxLenderRateBps,
    minStartingLenderRateBps,
  };
}

export function computePlatformSpreadBps(borrowerFixedRateBps: number, acceptedRateBps: number): number {
  return borrowerFixedRateBps - acceptedRateBps;
}

export function computeMaxLenderRateBps(borrowerFixedRateBps: number, minPlatformSpreadBps: number): number {
  return Math.max(0, borrowerFixedRateBps - minPlatformSpreadBps);
}

/**
 * Calcula a nova taxa oferecida após `explicitRejections` recusas explícitas (`REJECTED`).
 * Inações (`INACTIVE_EXPIRED`) não entram nesse contador e nunca elevam a taxa.
 */
export function computeSteppedRateBps(params: {
  minStartingLenderRateBps: number;
  borrowerFixedRateBps: number;
  minPlatformSpreadBps: number;
  explicitRejections: number;
  rejectionsPerStep?: number;
  stepUpBps?: number;
}): number {
  const rejectionsPerStep = Math.max(1, params.rejectionsPerStep ?? DEFAULT_REJECTIONS_PER_STEP);
  const stepUpBps = Math.max(0, params.stepUpBps ?? DEFAULT_STEP_UP_BPS);
  const maxAllowedRateBps = computeMaxLenderRateBps(
    params.borrowerFixedRateBps,
    params.minPlatformSpreadBps,
  );

  const safeRejections = Math.max(0, Math.floor(params.explicitRejections));
  const steps = Math.floor(safeRejections / rejectionsPerStep);
  const candidate = params.minStartingLenderRateBps + steps * stepUpBps;

  return Math.min(candidate, maxAllowedRateBps);
}

export function nextStepOnExplicitRejection(params: {
  currentRejectionCount: number;
  minStartingLenderRateBps: number;
  borrowerFixedRateBps: number;
  minPlatformSpreadBps: number;
  rejectionsPerStep?: number;
  stepUpBps?: number;
}): {
  newRejectionCount: number;
  newOfferedRateBps: number;
  steppedUp: boolean;
} {
  const prevRate = computeSteppedRateBps({
    minStartingLenderRateBps: params.minStartingLenderRateBps,
    borrowerFixedRateBps: params.borrowerFixedRateBps,
    minPlatformSpreadBps: params.minPlatformSpreadBps,
    explicitRejections: params.currentRejectionCount,
    rejectionsPerStep: params.rejectionsPerStep,
    stepUpBps: params.stepUpBps,
  });

  const newRejectionCount = params.currentRejectionCount + 1;
  const newOfferedRateBps = computeSteppedRateBps({
    minStartingLenderRateBps: params.minStartingLenderRateBps,
    borrowerFixedRateBps: params.borrowerFixedRateBps,
    minPlatformSpreadBps: params.minPlatformSpreadBps,
    explicitRejections: newRejectionCount,
    rejectionsPerStep: params.rejectionsPerStep,
    stepUpBps: params.stepUpBps,
  });

  return {
    newRejectionCount,
    newOfferedRateBps,
    steppedUp: newOfferedRateBps > prevRate,
  };
}

export interface FractionSplitInput {
  fractionId: string;
  amountCents: number;
  acceptedRateBps: number;
  borrowerFixedRateBps: number;
}

export interface FractionInstallmentSplit {
  fractionId: string;
  shareRatio: number;
  borrowerGrossCents: number;
  lenderNetCents: number;
  platformSpreadCents: number;
  platformSpreadBps: number;
}

/**
 * Split contábil por `fraction_id` para uma parcela paga ou cronograma total.
 * Garante conservação de centavos:
 *   sum(lenderNetCents) + sum(platformSpreadCents) === totalBorrowerInstallmentCents
 */
export function computeInstallmentSplit(params: {
  loanTotalAmountCents: number;
  borrowerInterestCents: number;
  fractions: FractionSplitInput[];
}): FractionInstallmentSplit[] {
  if (params.loanTotalAmountCents <= 0 || params.fractions.length === 0) return [];

  const totalPrincipal = params.loanTotalAmountCents;
  const totalInterest = Math.max(0, Math.round(params.borrowerInterestCents));

  let allocatedPrincipal = 0;
  let allocatedGrossInterest = 0;

  return params.fractions.map((frac, idx) => {
    const isLast = idx === params.fractions.length - 1;
    const shareRatio = frac.amountCents / totalPrincipal;

    const principalPart = isLast
      ? Math.max(0, totalPrincipal - allocatedPrincipal)
      : Math.floor((totalPrincipal * frac.amountCents) / totalPrincipal);
    allocatedPrincipal += principalPart;

    const grossInterestPart = isLast
      ? Math.max(0, totalInterest - allocatedGrossInterest)
      : Math.floor((totalInterest * frac.amountCents) / totalPrincipal);
    allocatedGrossInterest += grossInterestPart;

    const spreadBps = Math.max(0, frac.borrowerFixedRateBps - frac.acceptedRateBps);
    const spreadCents =
      frac.borrowerFixedRateBps > 0
        ? Math.min(
            grossInterestPart,
            Math.round((grossInterestPart * spreadBps) / frac.borrowerFixedRateBps),
          )
        : 0;

    const lenderInterestPart = grossInterestPart - spreadCents;

    return {
      fractionId: frac.fractionId,
      shareRatio: Number(shareRatio.toFixed(6)),
      borrowerGrossCents: principalPart + grossInterestPart,
      lenderNetCents: principalPart + lenderInterestPart,
      platformSpreadCents: spreadCents,
      platformSpreadBps: spreadBps,
    };
  });
}
