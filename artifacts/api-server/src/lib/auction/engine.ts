import crypto from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import {
  db,
  hasDatabase,
  loansTable,
  borrowerProfilesTable,
  investorProfilesTable,
  walletsTable,
  walletTransactionsTable,
  fundingOrderOffersTable,
  positionsTable,
  loanEventsTable,
  fractionsTable,
  offerEventsTable,
  loanQuotesTable,
  userMetricsTable,
  lenderFeaturesTable,
  pairMetricsTable,
  idempotencyKeysTable,
  type LoanCycle,
  type LoanAuctionStatus,
  type RegisteredAddressGeo,
} from "@workspace/db";
import { memoryStore } from "../memory-store.js";
import * as sseManager from "../sse-manager.js";
import { createNotification, formatCentsBRL } from "../notifications.js";
import { AuctionDomainError, isAuctionDomainError, mapPgErrorToDomainError } from "./errors.js";
import { normalizeInstantGeo, deriveRegionAndCityCodes, type InstantGeoInput } from "./geo.js";
import {
  assertLoanAuctionTransition,
  assertOfferEventTransition,
  offerStatusToEventStatus,
} from "./state-machine.js";
import {
  computeQuoteRates,
  computePlatformSpreadBps,
  nextStepOnExplicitRejection,
  DEFAULT_MIN_PLATFORM_SPREAD_BPS,
  DEFAULT_REJECTIONS_PER_STEP,
  DEFAULT_STEP_UP_BPS,
} from "./pricing.js";
import {
  computeOfferChunkCents,
  computeLenderScore,
  isExcludedByAntiGaming,
  roundLoanCapBps,
  SEP_REGULATORY_LIMIT_CENTS,
  DEFAULT_MIN_CHUNK_SIZE_CENTS,
  OFFER_TTL_SECONDS,
  OFFER_GRACE_PERIOD_SECONDS,
  ROUND_CAP_LOAN_BPS_LADDER,
  type PriorOfferEventSummary,
} from "./allocation.js";
import { KeyedMutex, memoryAuctionMutex } from "./locks.js";

export interface AuctionEngineOptions {
  ttlSeconds?: number;
  gracePeriodSeconds?: number;
  sepLimitCents?: number;
  minPlatformSpreadBps?: number;
  rejectionsPerStep?: number;
  stepUpBps?: number;
  defaultMinChunkSizeCents?: number;
  now?: () => Date;
  emitSideEffects?: boolean;
}

export interface CreateQuoteInput {
  userId: string;
  amountCents: number;
  termDays: number;
  cycle: LoanCycle;
  installmentsTotal: number;
  borrowerRateBps: number;
  minPlatformSpreadBps?: number;
  calendarContextDate?: string | null;
  state?: string | null;
  city?: string | null;
  geo?: InstantGeoInput | null;
  status?: "ABANDONED" | "CANCELLED" | "SUBMITTED";
  quoteTtlMinutes?: number;
}

export interface AcceptOfferInput {
  offerId: string;
  lenderId: string;
  acceptedAmountCents?: number;
  idempotencyKey?: string | null;
  geo?: InstantGeoInput | null;
}

export interface AcceptOfferResult {
  offerId: string;
  fractionId: string;
  positionId: string;
  walletTransactionId: string;
  loanId: string;
  acceptedAmountCents: number;
  acceptedRateBps: number;
  borrowerFixedRateBps: number;
  platformSpreadBps: number;
  loanRemainingCents: number;
  loanAuctionStatus: LoanAuctionStatus;
  cancelledOverfundCount: number;
  walletBalanceAfterCents: number;
  pairActiveOpenBalanceCents: number;
  replayed?: boolean;
}

export interface RejectOfferInput {
  offerId: string;
  lenderId: string;
  idempotencyKey?: string | null;
  geo?: InstantGeoInput | null;
  dispatchNext?: boolean;
}

export interface RejectOfferResult {
  offerId: string;
  loanId: string;
  rejectionCount: number;
  newOfferedRateBps: number;
  steppedUp: boolean;
  nextOffer: DispatchedOfferResult | null;
  replayed?: boolean;
}

export interface ExpireOfferResult {
  offerId: string;
  loanId: string;
  status: "INACTIVE_EXPIRED";
  offeredRateUnchangedBps: number;
  nextOffer: DispatchedOfferResult | null;
}

export interface DispatchedOfferResult {
  offerId: string;
  loanId: string;
  lenderId: string;
  offerAmountCents: number;
  offeredRateBps: number;
  round: number;
  capLoanBps: number;
  lenderScore: number;
  isResidualException: boolean;
  expiresAt: Date;
}

export interface AuctionEngineConfig {
  ttlSeconds: number;
  gracePeriodSeconds: number;
  sepLimitCents: number;
  minPlatformSpreadBps: number;
  rejectionsPerStep: number;
  stepUpBps: number;
  defaultMinChunkSizeCents: number;
}

function hashPayload(payload: unknown): string {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function resolveConfig(opts?: AuctionEngineOptions): AuctionEngineConfig {
  return {
    ttlSeconds: opts?.ttlSeconds ?? OFFER_TTL_SECONDS,
    gracePeriodSeconds: opts?.gracePeriodSeconds ?? OFFER_GRACE_PERIOD_SECONDS,
    sepLimitCents: opts?.sepLimitCents ?? SEP_REGULATORY_LIMIT_CENTS,
    minPlatformSpreadBps: opts?.minPlatformSpreadBps ?? DEFAULT_MIN_PLATFORM_SPREAD_BPS,
    rejectionsPerStep: opts?.rejectionsPerStep ?? DEFAULT_REJECTIONS_PER_STEP,
    stepUpBps: opts?.stepUpBps ?? DEFAULT_STEP_UP_BPS,
    defaultMinChunkSizeCents: opts?.defaultMinChunkSizeCents ?? DEFAULT_MIN_CHUNK_SIZE_CENTS,
  };
}

/**
 * Snapshot mínimo para garantir rollback limpo em memória caso qualquer
 * invariante (saldo, teto SEP, remaining_amount, spread mínimo) falhe.
 */
function buildRequestHash(scope: string, offerId: string, amountCents?: number): string {
  return hashPayload({ scope, offerId, amountCents: amountCents ?? null });
}

export class MemoryAuctionEngine {
  private readonly store: typeof memoryStore;
  private readonly mutex: KeyedMutex;
  private readonly cfg: AuctionEngineConfig;
  private readonly nowFn: () => Date;
  private readonly emitSideEffects: boolean;

  constructor(
    store: typeof memoryStore = memoryStore,
    opts?: AuctionEngineOptions & { mutex?: KeyedMutex },
  ) {
    this.store = store;
    this.mutex = opts?.mutex ?? memoryAuctionMutex;
    this.cfg = resolveConfig(opts);
    this.nowFn = opts?.now ?? (() => new Date());
    this.emitSideEffects = opts?.emitSideEffects ?? true;
  }

  private getOrCreatePairMetrics(lenderId: string, borrowerId: string) {
    let row = this.store.pairMetrics.find(
      (p) => p.lenderId === lenderId && p.borrowerId === borrowerId,
    );
    if (!row) {
      row = {
        lenderId,
        borrowerId,
        activeOpenBalanceCents: 0,
        totalVolumeTransactedCents: 0,
        loansCount: 0,
        ordersCount: 0,
        onTimeRatio: 1,
        delayOrRejectPenalty: 0,
        pairRelationshipScore: 0.5,
        updatedAt: this.nowFn(),
      };
      this.store.pairMetrics.push(row);
    }
    return row;
  }

  private getActivePortfolioCents(lenderId: string): number {
    return this.store.positions
      .filter((p) => p.investorId === lenderId && (p.status === "reserved" || p.status === "active"))
      .reduce((sum, p) => sum + p.principalBalanceCents, 0);
  }

  private getAlreadyAcceptedOnLoanCents(lenderId: string, loanId: string): number {
    return this.store.fractions
      .filter(
        (f) =>
          f.lenderId === lenderId &&
          f.loanId === loanId &&
          (f.status === "OPEN" || f.status === "FUNDED"),
      )
      .reduce((sum, f) => sum + f.amountCents, 0);
  }

  async createLoanQuote(input: CreateQuoteInput) {
    const now = this.nowFn();
    const rates = computeQuoteRates({
      borrowerRateBps: input.borrowerRateBps,
      minPlatformSpreadBps: input.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps,
    });
    const geo = normalizeInstantGeo(input.geo);
    const { regionCode, cityCode } = deriveRegionAndCityCodes({
      state: input.state,
      city: input.city ?? geo.city,
    });
    const expiresAt = new Date(now.getTime() + (input.quoteTtlMinutes ?? 15) * 60_000);
    const quote = {
      id: crypto.randomUUID(),
      userId: input.userId,
      loanId: null,
      amountCents: Math.round(input.amountCents),
      termDays: Math.round(input.termDays),
      cycle: input.cycle,
      installmentsTotal: Math.round(input.installmentsTotal),
      offeredRateBps: rates.borrowerFixedRateBps,
      minStartingLenderRateBps: rates.minStartingLenderRateBps,
      minPlatformSpreadBps: rates.minPlatformSpreadBps,
      status: input.status ?? ("ABANDONED" as const),
      calendarContextDate: input.calendarContextDate ?? now.toISOString().slice(0, 10),
      regionCode,
      cityCode,
      requestLat: geo.lat,
      requestLng: geo.lng,
      requestCity: geo.city,
      requestNeighborhood: geo.neighborhood,
      requestCep: geo.cep,
      locationAccuracyM: geo.locationAccuracyM,
      geohashH3: geo.geohashH3,
      expiresAt,
      submittedAt: input.status === "SUBMITTED" ? now : null,
      createdAt: now,
    };
    this.store.loanQuotes.push(quote);
    return { ...quote, maxLenderRateBps: rates.maxLenderRateBps };
  }

  async initializeLoanAuction(loanId: string) {
    return this.mutex.withLocks([`loan:${loanId}`], async () => {
      const loan = this.store.loans.find((l) => l.id === loanId);
      if (!loan) {
        throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");
      }

      const currentStatus: LoanAuctionStatus = loan.auctionStatus ?? "DRAFT";
      if (currentStatus === "DRAFT") {
        assertLoanAuctionTransition("DRAFT", "OPEN");
        loan.auctionStatus = "OPEN";
      }

      if (loan.status === "pending_review") {
        loan.status = "funding";
      }

      const rates = computeQuoteRates({
        borrowerRateBps: loan.borrowerFixedRateBps ?? loan.interestRatePct,
        minPlatformSpreadBps: loan.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps,
      });

      loan.borrowerFixedRateBps = rates.borrowerFixedRateBps;
      loan.minPlatformSpreadBps = rates.minPlatformSpreadBps;
      loan.minStartingLenderRateBps = loan.minStartingLenderRateBps ?? rates.minStartingLenderRateBps;
      loan.currentOfferedRateBps = loan.currentOfferedRateBps ?? loan.minStartingLenderRateBps;
      loan.remainingAmountCents = loan.remainingAmountCents ?? loan.amountCents;
      loan.rejectionCount = loan.rejectionCount ?? 0;
      loan.auctionRound = loan.auctionRound ?? 1;
      loan.currentCapLoanBps = loan.currentCapLoanBps ?? roundLoanCapBps(loan.auctionRound);
      loan.minChunkSizeCents = loan.minChunkSizeCents ?? this.cfg.defaultMinChunkSizeCents;
      loan.fundingExpiresAt =
        loan.fundingExpiresAt ?? new Date(this.nowFn().getTime() + 48 * 60 * 60 * 1000);
      loan.updatedAt = this.nowFn();

      return loan;
    });
  }

  /**
   * Despacho exclusivo 1-a-1 com TTL de 60s, Greedy Chunking, Score Credor,
   * Anti-Gaming e fallback progressivo de cap por empréstimo (10% -> 20% -> 35%).
   */
  async dispatchNextOffer(loanId: string): Promise<DispatchedOfferResult | null> {
    await this.initializeLoanAuction(loanId);

    return this.mutex.withLocks([`loan:${loanId}`], async () => {
      const loan = this.store.loans.find((l) => l.id === loanId);
      if (!loan) {
        throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");
      }

      const remaining = loan.remainingAmountCents ?? loan.amountCents;
      if (loan.auctionStatus === "FUNDED" || remaining <= 0) {
        return null;
      }

      // Garante despacho exclusivo 1-a-1: se já houver oferta SENT ativa não expirada, não duplica
      const now = this.nowFn();
      const activeOffer = this.store.offers.find(
        (o) =>
          o.loanId === loanId &&
          o.status === "pending" &&
          o.expiresAt.getTime() + this.cfg.gracePeriodSeconds * 1000 >= now.getTime(),
      );
      if (activeOffer) {
        const score = this.computeCurrentLenderScore(activeOffer.investorId, loan.borrowerId);
        return {
          offerId: activeOffer.id,
          loanId: loan.id,
          lenderId: activeOffer.investorId,
          offerAmountCents: activeOffer.offeredAmountCents ?? activeOffer.maxAmountCents,
          offeredRateBps: activeOffer.ratePct,
          round: activeOffer.escalationRound,
          capLoanBps: loan.currentCapLoanBps ?? roundLoanCapBps(loan.auctionRound ?? 1),
          lenderScore: score,
          isResidualException: remaining < (loan.minChunkSizeCents ?? this.cfg.defaultMinChunkSizeCents) * 2,
          expiresAt: activeOffer.expiresAt,
        };
      }

      const currentRateBps =
        loan.currentOfferedRateBps ?? loan.minStartingLenderRateBps ?? loan.interestRatePct;
      const startRound = loan.auctionRound ?? 1;
      const maxRound = ROUND_CAP_LOAN_BPS_LADDER.length;

      for (let round = startRound; round <= maxRound; round++) {
        const capLoanBps = roundLoanCapBps(round);
        const candidates = this.findRankedCandidates({
          loan,
          remaining,
          currentRateBps,
          capLoanBps,
          allowPreviouslyAccepted: round >= 2,
        });

        if (candidates.length === 0) continue;

        const chosen = candidates[0];
        loan.auctionRound = round;
        loan.currentCapLoanBps = capLoanBps;
        loan.updatedAt = now;

        const expiresAt = new Date(now.getTime() + this.cfg.ttlSeconds * 1000);
        const offerId = crypto.randomUUID();
        const offer = {
          id: offerId,
          loanId: loan.id,
          investorId: chosen.lenderId,
          fractionId: null,
          minAmountCents: chosen.isResidualException
            ? chosen.offerAmountCents
            : Math.min(chosen.offerAmountCents, loan.minChunkSizeCents ?? this.cfg.defaultMinChunkSizeCents),
          maxAmountCents: chosen.offerAmountCents,
          offeredAmountCents: chosen.offerAmountCents,
          acceptedAmountCents: null,
          ratePct: currentRateBps,
          status: "pending" as const,
          sentAt: now,
          expiresAt,
          respondedAt: null,
          pushDismissedAt: null,
          escalationRound: round,
          idempotencyKey: null,
          actionLat: null,
          actionLng: null,
          actionCity: null,
          actionNeighborhood: null,
          actionCep: null,
          locationAccuracyM: null,
          geohashH3: null,
          createdAt: now,
        };

        this.store.offers.push(offer);
        this.store.offerEvents.push({
          id: crypto.randomUUID(),
          offerId: offer.id,
          fractionId: null,
          loanId: loan.id,
          lenderId: chosen.lenderId,
          offerAmountCents: chosen.offerAmountCents,
          offeredRateBps: currentRateBps,
          round,
          status: "SENT",
          dispatchedAt: now,
          expiresAt,
          respondedAt: null,
          idempotencyKey: null,
          actionLat: null,
          actionLng: null,
          actionCity: null,
          actionNeighborhood: null,
          actionCep: null,
          locationAccuracyM: null,
          geohashH3: null,
          createdAt: now,
        });

        if (this.emitSideEffects) {
          const investor = this.store.investorProfiles.find((i) => i.id === chosen.lenderId);
          if (investor) {
            await createNotification({
              userId: investor.userId,
              kind: "oferta",
              title: "Nova oferta exclusiva de investimento",
              description: `Oferta de R$ ${formatCentsBRL(chosen.offerAmountCents)} no contrato ${loan.contractId} a ${(currentRateBps / 100).toFixed(2).replace(".", ",")}%. Expira em ${this.cfg.ttlSeconds}s.`,
              route: `/oferta-detalhe?id=${offer.id}`,
            });
          }
          sseManager.emit(chosen.lenderId, "offer_created", {
            offerId: offer.id,
            loanContractId: loan.contractId,
            maxAmountCents: offer.maxAmountCents,
            minAmountCents: offer.minAmountCents,
            ratePct: offer.ratePct,
            expiresAt: offer.expiresAt.toISOString(),
            round,
          });
        }

        return {
          offerId: offer.id,
          loanId: loan.id,
          lenderId: chosen.lenderId,
          offerAmountCents: chosen.offerAmountCents,
          offeredRateBps: currentRateBps,
          round,
          capLoanBps,
          lenderScore: chosen.score,
          isResidualException: chosen.isResidualException,
          expiresAt,
        };
      }

      return null;
    });
  }

  private computeCurrentLenderScore(lenderId: string, borrowerId: string): number {
    const lf = this.store.lenderFeatures.find((f) => f.lenderId === lenderId);
    const pm = this.store.pairMetrics.find(
      (p) => p.lenderId === lenderId && p.borrowerId === borrowerId,
    );
    return computeLenderScore({
      acceptRate: lf?.acceptRate ?? 0.5,
      inactionRate: lf?.inactionRate ?? 0,
      pairRelationshipScore: pm?.pairRelationshipScore ?? 0.5,
    });
  }

  private findRankedCandidates(params: {
    loan: (typeof memoryStore.loans)[number];
    remaining: number;
    currentRateBps: number;
    capLoanBps: number;
    allowPreviouslyAccepted: boolean;
  }) {
    const { loan, remaining, currentRateBps, capLoanBps, allowPreviouslyAccepted } = params;
    const borrower = this.store.borrowerProfiles.find((b) => b.id === loan.borrowerId);
    const borrowerUserId = borrower?.userId;

    const results: Array<{
      lenderId: string;
      offerAmountCents: number;
      score: number;
      isResidualException: boolean;
    }> = [];

    for (const inv of this.store.investorProfiles) {
      if (inv.status !== "active") continue;
      // Não permite auto-financiamento do próprio tomador
      if (borrowerUserId && inv.userId === borrowerUserId) continue;

      const wallet = this.store.wallets.find((w) => w.userId === inv.userId && w.type === "main");
      if (!wallet || wallet.balanceCents <= 0) continue;

      const priorEvents: PriorOfferEventSummary[] = this.store.offerEvents
        .filter((ev) => ev.lenderId === inv.id && ev.loanId === loan.id)
        .map((ev) => ({
          status: ev.status,
          offeredRateBps: ev.offeredRateBps,
          offerAmountCents: ev.offerAmountCents,
        }));

      // Nunca envia duas ofertas simultâneas para o mesmo credor no mesmo empréstimo
      const hasPendingOffer = this.store.offers.some(
        (o) => o.loanId === loan.id && o.investorId === inv.id && o.status === "pending",
      );
      if (hasPendingOffer) continue;

      // Regra Anti-Gaming explícita: exclui credor com REJECTED em taxa <= taxa atual
      if (isExcludedByAntiGaming({ priorEventsOnLoan: priorEvents, currentOfferedRateBps: currentRateBps })) {
        continue;
      }

      const alreadyAcceptedOnLoanCents = this.getAlreadyAcceptedOnLoanCents(inv.id, loan.id);
      if (!allowPreviouslyAccepted && alreadyAcceptedOnLoanCents > 0) {
        continue;
      }

      const lf = this.store.lenderFeatures.find((f) => f.lenderId === inv.id);
      const pm = this.store.pairMetrics.find(
        (p) => p.lenderId === inv.id && p.borrowerId === loan.borrowerId,
      );
      const isQualifiedInvestor = Boolean(
        inv.isQualifiedInvestor || inv.investorType === "qualified" || inv.investorType === "professional",
      );

      const chunk = computeOfferChunkCents({
        loanTotalAmountCents: loan.amountCents,
        remainingAmountCents: remaining,
        minChunkSizeCents: loan.minChunkSizeCents ?? this.cfg.defaultMinChunkSizeCents,
        currentCapLoanBps: capLoanBps,
        alreadyAcceptedOnLoanCents,
        walletBalanceAvailableCents: wallet.balanceCents,
        activePortfolioCents: this.getActivePortfolioCents(inv.id),
        acceptedAmountMinCents: lf?.acceptedAmountMinCents ?? this.cfg.defaultMinChunkSizeCents,
        acceptedAmountMaxCents: lf?.acceptedAmountMaxCents ?? this.cfg.sepLimitCents,
        isQualifiedInvestor,
        pairActiveOpenBalanceCents: pm?.activeOpenBalanceCents ?? 0,
        sepLimitCents: this.cfg.sepLimitCents,
      });

      if (!chunk.eligible) continue;

      results.push({
        lenderId: inv.id,
        offerAmountCents: chunk.offerAmountCents,
        score: computeLenderScore({
          acceptRate: lf?.acceptRate ?? 0.5,
          inactionRate: lf?.inactionRate ?? 0,
          pairRelationshipScore: pm?.pairRelationshipScore ?? 0.5,
        }),
        isResidualException: chunk.isResidualException,
      });
    }

    return results.sort((a, b) => b.score - a.score || b.offerAmountCents - a.offerAmountCents);
  }

  async acceptOffer(input: AcceptOfferInput): Promise<AcceptOfferResult> {
    const offerPreview = this.store.offers.find((o) => o.id === input.offerId);
    if (!offerPreview) {
      throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
    }

    // Locks ordenados por chave para prevenir deadlocks, double-spend, overfunding e corrida no teto SEP
    return this.mutex.withLocks(
      [`loan:${offerPreview.loanId}`, `lender:${input.lenderId}`, `offer:${input.offerId}`],
      async () => {
        const now = this.nowFn();
        const idemKey = input.idempotencyKey?.trim() || null;

        // 1. Checagem de idempotência
        if (idemKey) {
          const existing = this.store.idempotencyKeys.find((k) => k.key === idemKey);
          if (existing) {
            const reqHash = buildRequestHash("accept", input.offerId, input.acceptedAmountCents);
            if (existing.userId !== input.lenderId || existing.requestHash !== reqHash) {
              throw new AuctionDomainError(
                "idempotency_conflict",
                409,
                "Idempotency-Key já utilizada com payload diferente.",
              );
            }
            return {
              ...(existing.responseBody as unknown as AcceptOfferResult),
              replayed: true,
            };
          }
        }

        const offer = this.store.offers.find((o) => o.id === input.offerId);
        if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");

        if (offer.investorId !== input.lenderId) {
          throw new AuctionDomainError(
            "offer_forbidden",
            403,
            "Oferta não pertence ao credor autenticado.",
          );
        }

        if (offer.status !== "pending") {
          throw new AuctionDomainError(
            "offer_already_resolved",
            409,
            "Esta oferta já foi respondida ou encerrada.",
            { currentStatus: offer.status },
          );
        }

        // 2. Validação de TTL + grace period no servidor (2–3s)
        const deadlineMs = offer.expiresAt.getTime() + this.cfg.gracePeriodSeconds * 1000;
        if (now.getTime() > deadlineMs) {
          assertOfferEventTransition("SENT", "INACTIVE_EXPIRED");
          offer.status = "expired";
          offer.respondedAt = now;
          this.store.offerEvents.push({
            id: crypto.randomUUID(),
            offerId: offer.id,
            fractionId: null,
            loanId: offer.loanId,
            lenderId: offer.investorId,
            offerAmountCents: offer.offeredAmountCents ?? offer.maxAmountCents,
            offeredRateBps: offer.ratePct,
            round: offer.escalationRound,
            status: "INACTIVE_EXPIRED",
            dispatchedAt: offer.sentAt,
            expiresAt: offer.expiresAt,
            respondedAt: now,
            idempotencyKey: idemKey,
            actionLat: null,
            actionLng: null,
            actionCity: null,
            actionNeighborhood: null,
            actionCep: null,
            locationAccuracyM: null,
            geohashH3: null,
            createdAt: now,
          });
          throw new AuctionDomainError(
            "offer_expired",
            409,
            "Esta oferta expirou além do período de tolerância (grace period).",
            { expiredAt: offer.expiresAt.toISOString(), gracePeriodSeconds: this.cfg.gracePeriodSeconds },
          );
        }

        const loan = this.store.loans.find((l) => l.id === offer.loanId);
        if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

        const remaining = loan.remainingAmountCents ?? loan.amountCents;
        if (loan.auctionStatus === "FUNDED" || remaining <= 0) {
          throw new AuctionDomainError("loan_already_funded", 409, "Este empréstimo já atingiu 100% de captação.");
        }

        const amountCents = Math.floor(
          input.acceptedAmountCents ?? offer.offeredAmountCents ?? offer.maxAmountCents,
        );
        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          throw new AuctionDomainError("invalid_amount", 422, "Valor de fração inválido.");
        }
        if (amountCents < offer.minAmountCents || amountCents > offer.maxAmountCents) {
          throw new AuctionDomainError(
            "invalid_amount",
            422,
            `O valor deve estar entre ${offer.minAmountCents} e ${offer.maxAmountCents} centavos.`,
          );
        }
        if (amountCents > remaining) {
          throw new AuctionDomainError(
            "insufficient_remaining_amount",
            409,
            "O valor informado excede o saldo remanescente do empréstimo.",
            { remainingAmountCents: remaining, requestedAmountCents: amountCents },
          );
        }

        const investor = this.store.investorProfiles.find((i) => i.id === input.lenderId);
        if (!investor) {
          throw new AuctionDomainError("investor_not_found", 404, "Perfil de investidor não encontrado.");
        }

        const borrowerFixedRateBps = loan.borrowerFixedRateBps ?? loan.interestRatePct;
        const minSpreadBps = loan.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps;
        const platformSpreadBps = computePlatformSpreadBps(borrowerFixedRateBps, offer.ratePct);
        if (platformSpreadBps < minSpreadBps) {
          throw new AuctionDomainError(
            "min_platform_spread_violated",
            422,
            "A taxa oferecida viola o piso mínimo de spread da plataforma.",
          );
        }

        // 3. Conformidade Regulatória SEP (R$ 15.000,00) validada atomicamente ANTES do débito
        const isQualified = Boolean(
          investor.isQualifiedInvestor ||
            investor.investorType === "qualified" ||
            investor.investorType === "professional",
        );
        const pair = this.getOrCreatePairMetrics(investor.id, loan.borrowerId);
        if (!isQualified && pair.activeOpenBalanceCents + amountCents > this.cfg.sepLimitCents) {
          throw new AuctionDomainError(
            "regulatory_limit_exceeded",
            422,
            "Limite regulatório SEP de R$ 15.000,00 por par credor-tomador excedido para investidor não qualificado.",
            {
              sepLimitCents: this.cfg.sepLimitCents,
              activeOpenBalanceCents: pair.activeOpenBalanceCents,
              requestedAmountCents: amountCents,
            },
          );
        }

        // 4. Validação atômica de saldo da carteira (previne double-spend)
        const wallet = this.store.wallets.find(
          (w) => w.userId === investor.userId && w.type === "main",
        );
        if (!wallet || wallet.balanceCents < amountCents) {
          throw new AuctionDomainError(
            "insufficient_wallet_balance",
            422,
            "Saldo disponível insuficiente na carteira para aceitar esta fração.",
            {
              walletBalanceAvailableCents: wallet?.balanceCents ?? 0,
              requestedAmountCents: amountCents,
            },
          );
        }

        // 5. Valida transições de estado antes de mutar qualquer registro
        const newRemaining = remaining - amountCents;
        const newAuctionStatus: LoanAuctionStatus = newRemaining === 0 ? "FUNDED" : "FUNDING";
        assertOfferEventTransition(offerStatusToEventStatus(offer.status), "ACCEPTED");
        assertLoanAuctionTransition(loan.auctionStatus ?? "OPEN", newAuctionStatus);

        const geo = normalizeInstantGeo(input.geo);
        const fractionId = crypto.randomUUID();
        const positionId = crypto.randomUUID();
        const walletTransactionId = crypto.randomUUID();

        // ── Mutação síncrona atômica (saldos/limites/frações/eventos) ─────────
        wallet.balanceCents -= amountCents;
        wallet.updatedAt = now;

        const userMetric = this.store.userMetrics.find((u) => u.userId === investor.userId);
        if (userMetric) {
          userMetric.walletBalanceAvailableCents = wallet.balanceCents;
          userMetric.updatedAt = now;
        }

        pair.activeOpenBalanceCents += amountCents;
        pair.totalVolumeTransactedCents += amountCents;
        pair.ordersCount += 1;
        pair.updatedAt = now;

        this.store.walletTransactions.push({
          id: walletTransactionId,
          walletId: wallet.id,
          type: "investment_out",
          direction: "debit",
          amountCents,
          status: "completed",
          pixKey: null,
          description: `Fração aceita no contrato ${loan.contractId}`,
          referenceId: fractionId,
          createdAt: now,
        });

        this.store.positions.push({
          id: positionId,
          fundingOrderOfferId: offer.id,
          parentPositionId: null,
          loanId: loan.id,
          investorId: investor.id,
          principalBalanceCents: amountCents,
          originalPrincipalCents: amountCents,
          totalReturnedCents: 0,
          ratePct: offer.ratePct,
          walletTransactionId,
          status: newRemaining === 0 ? "active" : "reserved",
          createdAt: now,
        });

        this.store.fractions.push({
          id: fractionId,
          loanId: loan.id,
          offerId: offer.id,
          lenderId: investor.id,
          positionId,
          walletTransactionId,
          amountCents,
          acceptedRateBps: offer.ratePct,
          borrowerFixedRateBps,
          platformSpreadBps,
          round: offer.escalationRound,
          status: "FUNDED",
          createdAt: now,
          fundedAt: now,
          settledAt: null,
        });

        offer.status = "accepted";
        offer.fractionId = fractionId;
        offer.acceptedAmountCents = amountCents;
        offer.respondedAt = now;
        offer.idempotencyKey = idemKey;
        offer.actionLat = geo.lat;
        offer.actionLng = geo.lng;
        offer.actionCity = geo.city;
        offer.actionNeighborhood = geo.neighborhood;
        offer.actionCep = geo.cep;
        offer.locationAccuracyM = geo.locationAccuracyM;
        offer.geohashH3 = geo.geohashH3;

        this.store.offerEvents.push({
          id: crypto.randomUUID(),
          offerId: offer.id,
          fractionId,
          loanId: loan.id,
          lenderId: investor.id,
          offerAmountCents: amountCents,
          offeredRateBps: offer.ratePct,
          round: offer.escalationRound,
          status: "ACCEPTED",
          dispatchedAt: offer.sentAt,
          expiresAt: offer.expiresAt,
          respondedAt: now,
          idempotencyKey: idemKey,
          actionLat: geo.lat,
          actionLng: geo.lng,
          actionCity: geo.city,
          actionNeighborhood: geo.neighborhood,
          actionCep: geo.cep,
          locationAccuracyM: geo.locationAccuracyM,
          geohashH3: geo.geohashH3,
          createdAt: now,
        });

        loan.remainingAmountCents = newRemaining;
        loan.auctionStatus = newAuctionStatus;
        loan.borrowerFixedRateBps = borrowerFixedRateBps;
        loan.updatedAt = now;

        // 6. Cancelamento em lote (`CANCELLED_OVERFUND`) ao atingir 100% de captação
        let cancelledOverfundCount = 0;
        if (newRemaining === 0) {
          loan.status = "active";
          loan.grantedAt = loan.grantedAt ?? now;
          for (const pos of this.store.positions) {
            if (pos.loanId === loan.id && pos.status === "reserved") {
              pos.status = "active";
            }
          }
          for (const pending of this.store.offers) {
            if (pending.loanId === loan.id && pending.status === "pending" && pending.id !== offer.id) {
              pending.status = "cancelled_overfund";
              pending.respondedAt = now;
              cancelledOverfundCount += 1;
              this.store.offerEvents.push({
                id: crypto.randomUUID(),
                offerId: pending.id,
                fractionId: null,
                loanId: loan.id,
                lenderId: pending.investorId,
                offerAmountCents: pending.offeredAmountCents ?? pending.maxAmountCents,
                offeredRateBps: pending.ratePct,
                round: pending.escalationRound,
                status: "CANCELLED_OVERFUND",
                dispatchedAt: pending.sentAt,
                expiresAt: pending.expiresAt,
                respondedAt: now,
                idempotencyKey: null,
                actionLat: null,
                actionLng: null,
                actionCity: null,
                actionNeighborhood: null,
                actionCep: null,
                locationAccuracyM: null,
                geohashH3: null,
                createdAt: now,
              });
            }
          }
        }

        const result: AcceptOfferResult = {
          offerId: offer.id,
          fractionId,
          positionId,
          walletTransactionId,
          loanId: loan.id,
          acceptedAmountCents: amountCents,
          acceptedRateBps: offer.ratePct,
          borrowerFixedRateBps,
          platformSpreadBps,
          loanRemainingCents: newRemaining,
          loanAuctionStatus: newAuctionStatus,
          cancelledOverfundCount,
          walletBalanceAfterCents: wallet.balanceCents,
          pairActiveOpenBalanceCents: pair.activeOpenBalanceCents,
        };

        if (idemKey) {
          this.store.idempotencyKeys.push({
            key: idemKey,
            scope: "offer_accept",
            userId: input.lenderId,
            offerId: offer.id,
            requestHash: buildRequestHash("accept", input.offerId, input.acceptedAmountCents),
            statusCode: 200,
            responseBody: result as unknown as Record<string, unknown>,
            createdAt: now,
          });
        }

        if (this.emitSideEffects) {
          this.store.loanEvents.push({
            id: crypto.randomUUID(),
            loanId: loan.id,
            eventType: newRemaining === 0 ? "loan_funded" : "note_added",
            actorId: investor.userId,
            actorType: "user",
            payload: {
              fractionId,
              offerId: offer.id,
              amountCents,
              acceptedRateBps: offer.ratePct,
              platformSpreadBps,
              cancelledOverfundCount,
            },
            occurredAt: now,
          });
          sseManager.emit(investor.id, "offer_accepted", {
            offerId: offer.id,
            fractionId,
            amountCents,
            loanRemainingCents: newRemaining,
          });
        }

        return result;
      },
    );
  }

  async rejectOffer(input: RejectOfferInput): Promise<RejectOfferResult> {
    const offerPreview = this.store.offers.find((o) => o.id === input.offerId);
    if (!offerPreview) {
      throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
    }

    const innerResult = await this.mutex.withLocks(
      [`loan:${offerPreview.loanId}`, `offer:${input.offerId}`],
      async () => {
        const now = this.nowFn();
        const idemKey = input.idempotencyKey?.trim() || null;

        if (idemKey) {
          const existing = this.store.idempotencyKeys.find((k) => k.key === idemKey);
          if (existing) {
            const reqHash = buildRequestHash("reject", input.offerId);
            if (existing.userId !== input.lenderId || existing.requestHash !== reqHash) {
              throw new AuctionDomainError(
                "idempotency_conflict",
                409,
                "Idempotency-Key já utilizada com payload diferente.",
              );
            }
            return {
              result: {
                ...(existing.responseBody as unknown as RejectOfferResult),
                replayed: true,
              },
              shouldDispatch: false,
            };
          }
        }

        const offer = this.store.offers.find((o) => o.id === input.offerId);
        if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");

        if (offer.investorId !== input.lenderId) {
          throw new AuctionDomainError(
            "offer_forbidden",
            403,
            "Oferta não pertence ao credor autenticado.",
          );
        }

        if (offer.status !== "pending") {
          throw new AuctionDomainError(
            "offer_already_resolved",
            409,
            "Esta oferta já foi respondida ou encerrada.",
            { currentStatus: offer.status },
          );
        }

        const loan = this.store.loans.find((l) => l.id === offer.loanId);
        if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

        assertOfferEventTransition(offerStatusToEventStatus(offer.status), "REJECTED");

        const geo = normalizeInstantGeo(input.geo);
        offer.status = "rejected";
        offer.respondedAt = now;
        offer.idempotencyKey = idemKey;
        offer.actionLat = geo.lat;
        offer.actionLng = geo.lng;
        offer.actionCity = geo.city;
        offer.actionNeighborhood = geo.neighborhood;
        offer.actionCep = geo.cep;
        offer.locationAccuracyM = geo.locationAccuracyM;
        offer.geohashH3 = geo.geohashH3;

        this.store.offerEvents.push({
          id: crypto.randomUUID(),
          offerId: offer.id,
          fractionId: null,
          loanId: loan.id,
          lenderId: offer.investorId,
          offerAmountCents: offer.offeredAmountCents ?? offer.maxAmountCents,
          offeredRateBps: offer.ratePct,
          round: offer.escalationRound,
          status: "REJECTED",
          dispatchedAt: offer.sentAt,
          expiresAt: offer.expiresAt,
          respondedAt: now,
          idempotencyKey: idemKey,
          actionLat: geo.lat,
          actionLng: geo.lng,
          actionCity: geo.city,
          actionNeighborhood: geo.neighborhood,
          actionCep: geo.cep,
          locationAccuracyM: geo.locationAccuracyM,
          geohashH3: geo.geohashH3,
          createdAt: now,
        });

        const borrowerFixedRateBps = loan.borrowerFixedRateBps ?? loan.interestRatePct;
        const minPlatformSpreadBps = loan.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps;
        const minStartingLenderRateBps =
          loan.minStartingLenderRateBps ?? Math.max(0, borrowerFixedRateBps - minPlatformSpreadBps);

        // Recusa explícita (`REJECTED`) pode elevar a taxa respeitando o piso de spread da plataforma
        const step = nextStepOnExplicitRejection({
          currentRejectionCount: loan.rejectionCount ?? 0,
          minStartingLenderRateBps,
          borrowerFixedRateBps,
          minPlatformSpreadBps,
          rejectionsPerStep: this.cfg.rejectionsPerStep,
          stepUpBps: this.cfg.stepUpBps,
        });

        loan.rejectionCount = step.newRejectionCount;
        loan.currentOfferedRateBps = step.newOfferedRateBps;
        loan.updatedAt = now;

        const baseResult: RejectOfferResult = {
          offerId: offer.id,
          loanId: loan.id,
          rejectionCount: step.newRejectionCount,
          newOfferedRateBps: step.newOfferedRateBps,
          steppedUp: step.steppedUp,
          nextOffer: null,
        };

        if (idemKey) {
          this.store.idempotencyKeys.push({
            key: idemKey,
            scope: "offer_reject",
            userId: input.lenderId,
            offerId: offer.id,
            requestHash: buildRequestHash("reject", input.offerId),
            statusCode: 200,
            responseBody: baseResult as unknown as Record<string, unknown>,
            createdAt: now,
          });
        }

        return { result: baseResult, shouldDispatch: input.dispatchNext !== false };
      },
    );

    if (innerResult.shouldDispatch) {
      innerResult.result.nextOffer = await this.dispatchNextOffer(innerResult.result.loanId);
    }

    return innerResult.result;
  }

  /**
   * Marca oferta expirada como `INACTIVE_EXPIRED`.
   * REGRA OBRIGATÓRIA: inação NUNCA incrementa `rejectionCount` nem sobe a taxa.
   */
  async expireOffer(offerId: string, dispatchNext = false): Promise<ExpireOfferResult> {
    const offerPreview = this.store.offers.find((o) => o.id === offerId);
    if (!offerPreview) {
      throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
    }

    const result = await this.mutex.withLocks(
      [`loan:${offerPreview.loanId}`, `offer:${offerId}`],
      async () => {
        const offer = this.store.offers.find((o) => o.id === offerId);
        if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
        if (offer.status !== "pending") {
          throw new AuctionDomainError(
            "offer_already_resolved",
            409,
            "Esta oferta já foi respondida ou encerrada.",
          );
        }
        const loan = this.store.loans.find((l) => l.id === offer.loanId);
        if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

        const now = this.nowFn();
        assertOfferEventTransition(offerStatusToEventStatus(offer.status), "INACTIVE_EXPIRED");
        offer.status = "expired";
        offer.respondedAt = now;

        this.store.offerEvents.push({
          id: crypto.randomUUID(),
          offerId: offer.id,
          fractionId: null,
          loanId: loan.id,
          lenderId: offer.investorId,
          offerAmountCents: offer.offeredAmountCents ?? offer.maxAmountCents,
          offeredRateBps: offer.ratePct,
          round: offer.escalationRound,
          status: "INACTIVE_EXPIRED",
          dispatchedAt: offer.sentAt,
          expiresAt: offer.expiresAt,
          respondedAt: now,
          idempotencyKey: null,
          actionLat: null,
          actionLng: null,
          actionCity: null,
          actionNeighborhood: null,
          actionCep: null,
          locationAccuracyM: null,
          geohashH3: null,
          createdAt: now,
        });

        return {
          offerId: offer.id,
          loanId: loan.id,
          status: "INACTIVE_EXPIRED" as const,
          offeredRateUnchangedBps: loan.currentOfferedRateBps ?? offer.ratePct,
          nextOffer: null as DispatchedOfferResult | null,
        };
      },
    );

    if (dispatchNext) {
      result.nextOffer = await this.dispatchNextOffer(result.loanId);
    }

    return result;
  }

  async expireStaleOffers(dispatchNext = true): Promise<ExpireOfferResult[]> {
    const nowMs = this.nowFn().getTime();
    const graceMs = this.cfg.gracePeriodSeconds * 1000;
    const staleIds = this.store.offers
      .filter((o) => o.status === "pending" && nowMs > o.expiresAt.getTime() + graceMs)
      .map((o) => o.id);

    const results: ExpireOfferResult[] = [];
    for (const id of staleIds) {
      try {
        results.push(await this.expireOffer(id, dispatchNext));
      } catch (err) {
        if (!isAuctionDomainError(err) || err.code !== "offer_already_resolved") throw err;
      }
    }
    return results;
  }
}

export class PgAuctionEngine {
  private readonly cfg: AuctionEngineConfig;
  private readonly nowFn: () => Date;
  private readonly emitSideEffects: boolean;

  constructor(opts?: AuctionEngineOptions) {
    this.cfg = resolveConfig(opts);
    this.nowFn = opts?.now ?? (() => new Date());
    this.emitSideEffects = opts?.emitSideEffects ?? true;
  }

  async createLoanQuote(input: CreateQuoteInput) {
    const now = this.nowFn();
    const rates = computeQuoteRates({
      borrowerRateBps: input.borrowerRateBps,
      minPlatformSpreadBps: input.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps,
    });
    const geo = normalizeInstantGeo(input.geo);
    const { regionCode, cityCode } = deriveRegionAndCityCodes({
      state: input.state,
      city: input.city ?? geo.city,
    });
    const expiresAt = new Date(now.getTime() + (input.quoteTtlMinutes ?? 15) * 60_000);

    const [inserted] = await db
      .insert(loanQuotesTable)
      .values({
        userId: input.userId,
        amountCents: Math.round(input.amountCents),
        termDays: Math.round(input.termDays),
        cycle: input.cycle,
        installmentsTotal: Math.round(input.installmentsTotal),
        offeredRateBps: rates.borrowerFixedRateBps,
        minStartingLenderRateBps: rates.minStartingLenderRateBps,
        minPlatformSpreadBps: rates.minPlatformSpreadBps,
        status: input.status ?? "ABANDONED",
        calendarContextDate: input.calendarContextDate ?? now.toISOString().slice(0, 10),
        regionCode,
        cityCode,
        requestLat: geo.lat !== null ? String(geo.lat) : null,
        requestLng: geo.lng !== null ? String(geo.lng) : null,
        requestCity: geo.city,
        requestNeighborhood: geo.neighborhood,
        requestCep: geo.cep,
        locationAccuracyM: geo.locationAccuracyM !== null ? String(geo.locationAccuracyM) : null,
        geohashH3: geo.geohashH3,
        expiresAt,
        submittedAt: input.status === "SUBMITTED" ? now : null,
      })
      .returning();

    return { ...inserted, maxLenderRateBps: rates.maxLenderRateBps };
  }

  async initializeLoanAuction(loanId: string) {
    const [loan] = await db
      .select()
      .from(loansTable)
      .where(eq(loansTable.id, loanId))
      .limit(1);
    if (!loan) {
      throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");
    }

    const rates = computeQuoteRates({
      borrowerRateBps: loan.borrowerFixedRateBps ?? loan.interestRatePct,
      minPlatformSpreadBps: loan.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps,
    });
    const nextAuctionStatus: LoanAuctionStatus =
      loan.auctionStatus === "DRAFT" ? "OPEN" : loan.auctionStatus;

    const [updated] = await db
      .update(loansTable)
      .set({
        status: loan.status === "pending_review" ? "funding" : loan.status,
        auctionStatus: nextAuctionStatus,
        remainingAmountCents: loan.remainingAmountCents ?? loan.amountCents,
        borrowerFixedRateBps: rates.borrowerFixedRateBps,
        minPlatformSpreadBps: rates.minPlatformSpreadBps,
        minStartingLenderRateBps: loan.minStartingLenderRateBps ?? rates.minStartingLenderRateBps,
        currentOfferedRateBps: loan.currentOfferedRateBps ?? rates.minStartingLenderRateBps,
        currentCapLoanBps: loan.currentCapLoanBps || roundLoanCapBps(loan.auctionRound || 1),
        minChunkSizeCents: loan.minChunkSizeCents || this.cfg.defaultMinChunkSizeCents,
        fundingExpiresAt:
          loan.fundingExpiresAt ?? new Date(this.nowFn().getTime() + 48 * 60 * 60 * 1000),
        updatedAt: this.nowFn(),
      })
      .where(eq(loansTable.id, loanId))
      .returning();

    return updated;
  }

  async dispatchNextOffer(loanId: string): Promise<DispatchedOfferResult | null> {
    await this.initializeLoanAuction(loanId);

    return db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${loanId}))`);

      const [loan] = await tx
        .select()
        .from(loansTable)
        .where(eq(loansTable.id, loanId))
        .for("update");
      if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

      const remaining = loan.remainingAmountCents ?? loan.amountCents;
      if (loan.auctionStatus === "FUNDED" || remaining <= 0) return null;

      const now = this.nowFn();
      const [borrower] = await tx
        .select({ userId: borrowerProfilesTable.userId })
        .from(borrowerProfilesTable)
        .where(eq(borrowerProfilesTable.id, loan.borrowerId))
        .limit(1);

      const pendingOffers = await tx
        .select()
        .from(fundingOrderOffersTable)
        .where(and(eq(fundingOrderOffersTable.loanId, loanId), eq(fundingOrderOffersTable.status, "pending")));

      const activeOffer = pendingOffers.find(
        (o) => o.expiresAt.getTime() + this.cfg.gracePeriodSeconds * 1000 >= now.getTime(),
      );
      if (activeOffer) {
        return {
          offerId: activeOffer.id,
          loanId: loan.id,
          lenderId: activeOffer.investorId,
          offerAmountCents: activeOffer.offeredAmountCents ?? activeOffer.maxAmountCents,
          offeredRateBps: activeOffer.ratePct,
          round: activeOffer.escalationRound,
          capLoanBps: loan.currentCapLoanBps,
          lenderScore: 0.5,
          isResidualException: remaining < loan.minChunkSizeCents * 2,
          expiresAt: activeOffer.expiresAt,
        };
      }

      const [investors, wallets, features, pairs, priorEvents, fractions, positions] = await Promise.all([
        tx.select().from(investorProfilesTable).where(eq(investorProfilesTable.status, "active")),
        tx.select().from(walletsTable).where(eq(walletsTable.type, "main")),
        tx.select().from(lenderFeaturesTable),
        tx.select().from(pairMetricsTable).where(eq(pairMetricsTable.borrowerId, loan.borrowerId)),
        tx.select().from(offerEventsTable).where(eq(offerEventsTable.loanId, loanId)),
        tx.select().from(fractionsTable).where(eq(fractionsTable.loanId, loanId)),
        tx.select().from(positionsTable),
      ]);

      const walletByUser = new Map(wallets.map((w) => [w.userId, w]));
      const featureByLender = new Map(features.map((f) => [f.lenderId, f]));
      const pairByLender = new Map(pairs.map((p) => [p.lenderId, p]));

      const currentRateBps =
        loan.currentOfferedRateBps ?? loan.minStartingLenderRateBps ?? loan.interestRatePct;
      const startRound = loan.auctionRound || 1;

      for (let round = startRound; round <= ROUND_CAP_LOAN_BPS_LADDER.length; round++) {
        const capLoanBps = roundLoanCapBps(round);
        const candidates: Array<{
          lenderId: string;
          userId: string;
          offerAmountCents: number;
          score: number;
          isResidualException: boolean;
        }> = [];

        for (const inv of investors) {
          if (borrower && inv.userId === borrower.userId) continue;
          const w = walletByUser.get(inv.userId);
          if (!w || w.balanceCents <= 0) continue;

          const evs: PriorOfferEventSummary[] = priorEvents
            .filter((e) => e.lenderId === inv.id)
            .map((e) => ({
              status: e.status,
              offeredRateBps: e.offeredRateBps,
              offerAmountCents: e.offerAmountCents,
            }));

          const hasPendingOffer = pendingOffers.some((o) => o.investorId === inv.id);
          if (hasPendingOffer) continue;
          if (isExcludedByAntiGaming({ priorEventsOnLoan: evs, currentOfferedRateBps: currentRateBps })) {
            continue;
          }

          const alreadyAcceptedOnLoanCents = fractions
            .filter((f) => f.lenderId === inv.id && (f.status === "OPEN" || f.status === "FUNDED"))
            .reduce((s, f) => s + f.amountCents, 0);

          if (round < 2 && alreadyAcceptedOnLoanCents > 0) continue;

          const lf = featureByLender.get(inv.id);
          const pm = pairByLender.get(inv.id);
          const activePortfolioCents = positions
            .filter((p) => p.investorId === inv.id && (p.status === "reserved" || p.status === "active"))
            .reduce((s, p) => s + p.principalBalanceCents, 0);

          const isQualifiedInvestor = Boolean(
            inv.isQualifiedInvestor || inv.investorType === "qualified" || inv.investorType === "professional",
          );

          const chunk = computeOfferChunkCents({
            loanTotalAmountCents: loan.amountCents,
            remainingAmountCents: remaining,
            minChunkSizeCents: loan.minChunkSizeCents || this.cfg.defaultMinChunkSizeCents,
            currentCapLoanBps: capLoanBps,
            alreadyAcceptedOnLoanCents,
            walletBalanceAvailableCents: w.balanceCents,
            activePortfolioCents,
            acceptedAmountMinCents: lf?.acceptedAmountMinCents ?? this.cfg.defaultMinChunkSizeCents,
            acceptedAmountMaxCents: lf?.acceptedAmountMaxCents ?? this.cfg.sepLimitCents,
            isQualifiedInvestor,
            pairActiveOpenBalanceCents: pm?.activeOpenBalanceCents ?? 0,
            sepLimitCents: this.cfg.sepLimitCents,
          });
          if (!chunk.eligible) continue;

          candidates.push({
            lenderId: inv.id,
            userId: inv.userId,
            offerAmountCents: chunk.offerAmountCents,
            isResidualException: chunk.isResidualException,
            score: computeLenderScore({
              acceptRate: Number(lf?.acceptRate ?? 0.5),
              inactionRate: Number(lf?.inactionRate ?? 0),
              pairRelationshipScore: Number(pm?.pairRelationshipScore ?? 0.5),
            }),
          });
        }

        if (candidates.length === 0) continue;
        candidates.sort((a, b) => b.score - a.score || b.offerAmountCents - a.offerAmountCents);
        const chosen = candidates[0];

        await tx
          .update(loansTable)
          .set({ auctionRound: round, currentCapLoanBps: capLoanBps, updatedAt: now })
          .where(eq(loansTable.id, loan.id));

        const expiresAt = new Date(now.getTime() + this.cfg.ttlSeconds * 1000);
        const [offer] = await tx
          .insert(fundingOrderOffersTable)
          .values({
            loanId: loan.id,
            investorId: chosen.lenderId,
            minAmountCents: chosen.isResidualException
              ? chosen.offerAmountCents
              : Math.min(chosen.offerAmountCents, loan.minChunkSizeCents || this.cfg.defaultMinChunkSizeCents),
            maxAmountCents: chosen.offerAmountCents,
            offeredAmountCents: chosen.offerAmountCents,
            ratePct: currentRateBps,
            status: "pending",
            sentAt: now,
            expiresAt,
            escalationRound: round,
          })
          .returning();

        await tx.insert(offerEventsTable).values({
          offerId: offer.id,
          loanId: loan.id,
          lenderId: chosen.lenderId,
          offerAmountCents: chosen.offerAmountCents,
          offeredRateBps: currentRateBps,
          round,
          status: "SENT",
          dispatchedAt: now,
          expiresAt,
        });

        if (this.emitSideEffects) {
          sseManager.emit(chosen.lenderId, "offer_created", {
            offerId: offer.id,
            loanContractId: loan.contractId,
            maxAmountCents: offer.maxAmountCents,
            minAmountCents: offer.minAmountCents,
            ratePct: offer.ratePct,
            expiresAt: offer.expiresAt.toISOString(),
            round,
          });
        }

        return {
          offerId: offer.id,
          loanId: loan.id,
          lenderId: chosen.lenderId,
          offerAmountCents: chosen.offerAmountCents,
          offeredRateBps: currentRateBps,
          round,
          capLoanBps,
          lenderScore: chosen.score,
          isResidualException: chosen.isResidualException,
          expiresAt,
        };
      }

      return null;
    });
  }

  async acceptOffer(input: AcceptOfferInput): Promise<AcceptOfferResult> {
    try {
      return await db.transaction(async (tx) => {
        const now = this.nowFn();
        const idemKey = input.idempotencyKey?.trim() || null;

        if (idemKey) {
          const [existing] = await tx
            .select()
            .from(idempotencyKeysTable)
            .where(eq(idempotencyKeysTable.key, idemKey))
            .limit(1);
          if (existing) {
            const reqHash = buildRequestHash("accept", input.offerId, input.acceptedAmountCents);
            if (existing.userId !== input.lenderId || existing.requestHash !== reqHash) {
              throw new AuctionDomainError(
                "idempotency_conflict",
                409,
                "Idempotency-Key já utilizada com payload diferente.",
              );
            }
            return {
              ...(existing.responseBody as unknown as AcceptOfferResult),
              replayed: true,
            };
          }
        }

        const [offer] = await tx
          .select()
          .from(fundingOrderOffersTable)
          .where(eq(fundingOrderOffersTable.id, input.offerId))
          .for("update");
        if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");

        if (offer.investorId !== input.lenderId) {
          throw new AuctionDomainError("offer_forbidden", 403, "Oferta não pertence ao credor autenticado.");
        }
        if (offer.status !== "pending") {
          throw new AuctionDomainError("offer_already_resolved", 409, "Esta oferta já foi respondida ou encerrada.");
        }
        if (now.getTime() > offer.expiresAt.getTime() + this.cfg.gracePeriodSeconds * 1000) {
          throw new AuctionDomainError(
            "offer_expired",
            409,
            "Esta oferta expirou além do período de tolerância (grace period).",
          );
        }

        // Advisory lock por loan_id + FOR UPDATE (previne overfunding)
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${offer.loanId}))`);

        const [loan] = await tx
          .select()
          .from(loansTable)
          .where(eq(loansTable.id, offer.loanId))
          .for("update");
        if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

        const remaining = loan.remainingAmountCents ?? loan.amountCents;
        if (loan.auctionStatus === "FUNDED" || remaining <= 0) {
          throw new AuctionDomainError("loan_already_funded", 409, "Este empréstimo já atingiu 100% de captação.");
        }

        const amountCents = Math.floor(
          input.acceptedAmountCents ?? offer.offeredAmountCents ?? offer.maxAmountCents,
        );
        if (!Number.isFinite(amountCents) || amountCents <= 0) {
          throw new AuctionDomainError("invalid_amount", 422, "Valor de fração inválido.");
        }
        if (amountCents < offer.minAmountCents || amountCents > offer.maxAmountCents) {
          throw new AuctionDomainError(
            "invalid_amount",
            422,
            `O valor deve estar entre ${offer.minAmountCents} e ${offer.maxAmountCents} centavos.`,
          );
        }
        if (amountCents > remaining) {
          throw new AuctionDomainError(
            "insufficient_remaining_amount",
            409,
            "O valor informado excede o saldo remanescente do empréstimo.",
          );
        }

        const [investor] = await tx
          .select()
          .from(investorProfilesTable)
          .where(eq(investorProfilesTable.id, input.lenderId))
          .for("update");
        if (!investor) {
          throw new AuctionDomainError("investor_not_found", 404, "Perfil de investidor não encontrado.");
        }

        const borrowerFixedRateBps = loan.borrowerFixedRateBps ?? loan.interestRatePct;
        const platformSpreadBps = computePlatformSpreadBps(borrowerFixedRateBps, offer.ratePct);
        if (platformSpreadBps < loan.minPlatformSpreadBps) {
          throw new AuctionDomainError(
            "min_platform_spread_violated",
            422,
            "A taxa oferecida viola o piso mínimo de spread da plataforma.",
          );
        }

        await tx
          .insert(pairMetricsTable)
          .values({ lenderId: investor.id, borrowerId: loan.borrowerId })
          .onConflictDoNothing();

        const [pair] = await tx
          .select()
          .from(pairMetricsTable)
          .where(
            and(
              eq(pairMetricsTable.lenderId, investor.id),
              eq(pairMetricsTable.borrowerId, loan.borrowerId),
            ),
          )
          .for("update");

        const isQualified = Boolean(
          investor.isQualifiedInvestor ||
            investor.investorType === "qualified" ||
            investor.investorType === "professional",
        );

        if (!isQualified && (pair.activeOpenBalanceCents + amountCents) > this.cfg.sepLimitCents) {
          throw new AuctionDomainError(
            "regulatory_limit_exceeded",
            422,
            "Limite regulatório SEP de R$ 15.000,00 por par credor-tomador excedido para investidor não qualificado.",
          );
        }

        const [wallet] = await tx
          .select()
          .from(walletsTable)
          .where(and(eq(walletsTable.userId, investor.userId), eq(walletsTable.type, "main")))
          .for("update");
        if (!wallet || wallet.balanceCents < amountCents) {
          throw new AuctionDomainError(
            "insufficient_wallet_balance",
            422,
            "Saldo disponível insuficiente na carteira para aceitar esta fração.",
          );
        }

        const newRemaining = remaining - amountCents;
        const newAuctionStatus: LoanAuctionStatus = newRemaining === 0 ? "FUNDED" : "FUNDING";
        const geo = normalizeInstantGeo(input.geo);

        // Débito atômico na carteira
        const newWalletBalance = wallet.balanceCents - amountCents;
        await tx
          .update(walletsTable)
          .set({ balanceCents: newWalletBalance, updatedAt: now })
          .where(eq(walletsTable.id, wallet.id));

        await tx
          .update(userMetricsTable)
          .set({ walletBalanceAvailableCents: newWalletBalance, updatedAt: now })
          .where(eq(userMetricsTable.userId, investor.userId));

        const newPairBalance = pair.activeOpenBalanceCents + amountCents;
        await tx
          .update(pairMetricsTable)
          .set({
            activeOpenBalanceCents: newPairBalance,
            totalVolumeTransactedCents: pair.totalVolumeTransactedCents + amountCents,
            ordersCount: pair.ordersCount + 1,
            updatedAt: now,
          })
          .where(
            and(
              eq(pairMetricsTable.lenderId, investor.id),
              eq(pairMetricsTable.borrowerId, loan.borrowerId),
            ),
          );

        const [walletTx] = await tx
          .insert(walletTransactionsTable)
          .values({
            walletId: wallet.id,
            type: "investment_out",
            direction: "debit",
            amountCents,
            status: "completed",
            description: `Fração aceita no contrato ${loan.contractId}`,
          })
          .returning();

        const [position] = await tx
          .insert(positionsTable)
          .values({
            fundingOrderOfferId: offer.id,
            loanId: loan.id,
            investorId: investor.id,
            principalBalanceCents: amountCents,
            originalPrincipalCents: amountCents,
            ratePct: offer.ratePct,
            walletTransactionId: walletTx.id,
            status: newRemaining === 0 ? "active" : "reserved",
          })
          .returning();

        const [fraction] = await tx
          .insert(fractionsTable)
          .values({
            loanId: loan.id,
            offerId: offer.id,
            lenderId: investor.id,
            positionId: position.id,
            walletTransactionId: walletTx.id,
            amountCents,
            acceptedRateBps: offer.ratePct,
            borrowerFixedRateBps,
            platformSpreadBps,
            round: offer.escalationRound,
            status: "FUNDED",
            fundedAt: now,
          })
          .returning();

        await tx
          .update(fundingOrderOffersTable)
          .set({
            status: "accepted",
            fractionId: fraction.id,
            acceptedAmountCents: amountCents,
            respondedAt: now,
            idempotencyKey: idemKey,
            actionLat: geo.lat !== null ? String(geo.lat) : null,
            actionLng: geo.lng !== null ? String(geo.lng) : null,
            actionCity: geo.city,
            actionNeighborhood: geo.neighborhood,
            actionCep: geo.cep,
            locationAccuracyM: geo.locationAccuracyM !== null ? String(geo.locationAccuracyM) : null,
            geohashH3: geo.geohashH3,
          })
          .where(eq(fundingOrderOffersTable.id, offer.id));

        await tx.insert(offerEventsTable).values({
          offerId: offer.id,
          fractionId: fraction.id,
          loanId: loan.id,
          lenderId: investor.id,
          offerAmountCents: amountCents,
          offeredRateBps: offer.ratePct,
          round: offer.escalationRound,
          status: "ACCEPTED",
          dispatchedAt: offer.sentAt,
          expiresAt: offer.expiresAt,
          respondedAt: now,
          idempotencyKey: idemKey,
          actionLat: geo.lat !== null ? String(geo.lat) : null,
          actionLng: geo.lng !== null ? String(geo.lng) : null,
          actionCity: geo.city,
          actionNeighborhood: geo.neighborhood,
          actionCep: geo.cep,
          locationAccuracyM: geo.locationAccuracyM !== null ? String(geo.locationAccuracyM) : null,
          geohashH3: geo.geohashH3,
        });

        await tx
          .update(loansTable)
          .set({
            remainingAmountCents: newRemaining,
            auctionStatus: newAuctionStatus,
            ...(newRemaining === 0 ? { status: "active", grantedAt: loan.grantedAt ?? now } : {}),
            updatedAt: now,
          })
          .where(eq(loansTable.id, loan.id));

        // Cancelamento em lote (`CANCELLED_OVERFUND`) ao atingir 100%
        let cancelledOverfundCount = 0;
        if (newRemaining === 0) {
          await tx
            .update(positionsTable)
            .set({ status: "active" })
            .where(and(eq(positionsTable.loanId, loan.id), eq(positionsTable.status, "reserved")));

          const cancelled = await tx
            .update(fundingOrderOffersTable)
            .set({ status: "cancelled_overfund", respondedAt: now })
            .where(
              and(
                eq(fundingOrderOffersTable.loanId, loan.id),
                eq(fundingOrderOffersTable.status, "pending"),
                ne(fundingOrderOffersTable.id, offer.id),
              ),
            )
            .returning();

          cancelledOverfundCount = cancelled.length;
          if (cancelled.length > 0) {
            await tx.insert(offerEventsTable).values(
              cancelled.map((c) => ({
                offerId: c.id,
                loanId: loan.id,
                lenderId: c.investorId,
                offerAmountCents: c.offeredAmountCents ?? c.maxAmountCents,
                offeredRateBps: c.ratePct,
                round: c.escalationRound,
                status: "CANCELLED_OVERFUND" as const,
                dispatchedAt: c.sentAt,
                expiresAt: c.expiresAt,
                respondedAt: now,
              })),
            );
          }
        }

        const result: AcceptOfferResult = {
          offerId: offer.id,
          fractionId: fraction.id,
          positionId: position.id,
          walletTransactionId: walletTx.id,
          loanId: loan.id,
          acceptedAmountCents: amountCents,
          acceptedRateBps: offer.ratePct,
          borrowerFixedRateBps,
          platformSpreadBps,
          loanRemainingCents: newRemaining,
          loanAuctionStatus: newAuctionStatus,
          cancelledOverfundCount,
          walletBalanceAfterCents: newWalletBalance,
          pairActiveOpenBalanceCents: newPairBalance,
        };

        if (idemKey) {
          await tx.insert(idempotencyKeysTable).values({
            key: idemKey,
            scope: "offer_accept",
            userId: input.lenderId,
            offerId: offer.id,
            requestHash: buildRequestHash("accept", input.offerId, input.acceptedAmountCents),
            statusCode: 200,
            responseBody: result as unknown as Record<string, unknown>,
          });
        }

        await tx.insert(loanEventsTable).values({
          loanId: loan.id,
          eventType: newRemaining === 0 ? "loan_funded" : "note_added",
          actorId: investor.userId,
          actorType: "user",
          payload: {
            fractionId: fraction.id,
            offerId: offer.id,
            amountCents,
            acceptedRateBps: offer.ratePct,
            platformSpreadBps,
            cancelledOverfundCount,
          },
        });

        return result;
      });
    } catch (err) {
      if (isAuctionDomainError(err)) throw err;
      const mapped = mapPgErrorToDomainError(err);
      if (mapped) throw mapped;
      throw err;
    }
  }

  async rejectOffer(input: RejectOfferInput): Promise<RejectOfferResult> {
    const inner = await db.transaction(async (tx) => {
      const now = this.nowFn();
      const idemKey = input.idempotencyKey?.trim() || null;

      if (idemKey) {
        const [existing] = await tx
          .select()
          .from(idempotencyKeysTable)
          .where(eq(idempotencyKeysTable.key, idemKey))
          .limit(1);
        if (existing) {
          const reqHash = buildRequestHash("reject", input.offerId);
          if (existing.userId !== input.lenderId || existing.requestHash !== reqHash) {
            throw new AuctionDomainError(
              "idempotency_conflict",
              409,
              "Idempotency-Key já utilizada com payload diferente.",
            );
          }
          return {
            result: { ...(existing.responseBody as unknown as RejectOfferResult), replayed: true },
            shouldDispatch: false,
          };
        }
      }

      const [offer] = await tx
        .select()
        .from(fundingOrderOffersTable)
        .where(eq(fundingOrderOffersTable.id, input.offerId))
        .for("update");
      if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
      if (offer.investorId !== input.lenderId) {
        throw new AuctionDomainError("offer_forbidden", 403, "Oferta não pertence ao credor autenticado.");
      }
      if (offer.status !== "pending") {
        throw new AuctionDomainError("offer_already_resolved", 409, "Esta oferta já foi respondida ou encerrada.");
      }

      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${offer.loanId}))`);

      const [loan] = await tx
        .select()
        .from(loansTable)
        .where(eq(loansTable.id, offer.loanId))
        .for("update");
      if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

      const geo = normalizeInstantGeo(input.geo);
      await tx
        .update(fundingOrderOffersTable)
        .set({
          status: "rejected",
          respondedAt: now,
          idempotencyKey: idemKey,
          actionLat: geo.lat !== null ? String(geo.lat) : null,
          actionLng: geo.lng !== null ? String(geo.lng) : null,
          actionCity: geo.city,
          actionNeighborhood: geo.neighborhood,
          actionCep: geo.cep,
          locationAccuracyM: geo.locationAccuracyM !== null ? String(geo.locationAccuracyM) : null,
          geohashH3: geo.geohashH3,
        })
        .where(eq(fundingOrderOffersTable.id, offer.id));

      await tx.insert(offerEventsTable).values({
        offerId: offer.id,
        loanId: loan.id,
        lenderId: offer.investorId,
        offerAmountCents: offer.offeredAmountCents ?? offer.maxAmountCents,
        offeredRateBps: offer.ratePct,
        round: offer.escalationRound,
        status: "REJECTED",
        dispatchedAt: offer.sentAt,
        expiresAt: offer.expiresAt,
        respondedAt: now,
        idempotencyKey: idemKey,
        actionLat: geo.lat !== null ? String(geo.lat) : null,
        actionLng: geo.lng !== null ? String(geo.lng) : null,
        actionCity: geo.city,
        actionNeighborhood: geo.neighborhood,
        actionCep: geo.cep,
        locationAccuracyM: geo.locationAccuracyM !== null ? String(geo.locationAccuracyM) : null,
        geohashH3: geo.geohashH3,
      });

      const borrowerFixedRateBps = loan.borrowerFixedRateBps ?? loan.interestRatePct;
      const minPlatformSpreadBps = loan.minPlatformSpreadBps ?? this.cfg.minPlatformSpreadBps;
      const minStartingLenderRateBps =
        loan.minStartingLenderRateBps ?? Math.max(0, borrowerFixedRateBps - minPlatformSpreadBps);

      const step = nextStepOnExplicitRejection({
        currentRejectionCount: loan.rejectionCount ?? 0,
        minStartingLenderRateBps,
        borrowerFixedRateBps,
        minPlatformSpreadBps,
        rejectionsPerStep: this.cfg.rejectionsPerStep,
        stepUpBps: this.cfg.stepUpBps,
      });

      await tx
        .update(loansTable)
        .set({
          rejectionCount: step.newRejectionCount,
          currentOfferedRateBps: step.newOfferedRateBps,
          updatedAt: now,
        })
        .where(eq(loansTable.id, loan.id));

      const baseResult: RejectOfferResult = {
        offerId: offer.id,
        loanId: loan.id,
        rejectionCount: step.newRejectionCount,
        newOfferedRateBps: step.newOfferedRateBps,
        steppedUp: step.steppedUp,
        nextOffer: null,
      };

      if (idemKey) {
        await tx.insert(idempotencyKeysTable).values({
          key: idemKey,
          scope: "offer_reject",
          userId: input.lenderId,
          offerId: offer.id,
          requestHash: buildRequestHash("reject", input.offerId),
          statusCode: 200,
          responseBody: baseResult as unknown as Record<string, unknown>,
        });
      }

      return { result: baseResult, shouldDispatch: input.dispatchNext !== false };
    });

    if (inner.shouldDispatch) {
      inner.result.nextOffer = await this.dispatchNextOffer(inner.result.loanId);
    }

    return inner.result;
  }

  async expireOffer(offerId: string, dispatchNext = false): Promise<ExpireOfferResult> {
    const res = await db.transaction(async (tx) => {
      const now = this.nowFn();
      const [offer] = await tx
        .select()
        .from(fundingOrderOffersTable)
        .where(eq(fundingOrderOffersTable.id, offerId))
        .for("update");
      if (!offer) throw new AuctionDomainError("offer_not_found", 404, "Oferta não encontrada.");
      if (offer.status !== "pending") {
        throw new AuctionDomainError("offer_already_resolved", 409, "Esta oferta já foi respondida ou encerrada.");
      }

      const [loan] = await tx
        .select()
        .from(loansTable)
        .where(eq(loansTable.id, offer.loanId))
        .limit(1);
      if (!loan) throw new AuctionDomainError("loan_not_found", 404, "Empréstimo não encontrado.");

      await tx
        .update(fundingOrderOffersTable)
        .set({ status: "expired", respondedAt: now })
        .where(eq(fundingOrderOffersTable.id, offer.id));

      await tx.insert(offerEventsTable).values({
        offerId: offer.id,
        loanId: loan.id,
        lenderId: offer.investorId,
        offerAmountCents: offer.offeredAmountCents ?? offer.maxAmountCents,
        offeredRateBps: offer.ratePct,
        round: offer.escalationRound,
        status: "INACTIVE_EXPIRED",
        dispatchedAt: offer.sentAt,
        expiresAt: offer.expiresAt,
        respondedAt: now,
      });

      return {
        offerId: offer.id,
        loanId: loan.id,
        status: "INACTIVE_EXPIRED" as const,
        offeredRateUnchangedBps: loan.currentOfferedRateBps ?? offer.ratePct,
        nextOffer: null as DispatchedOfferResult | null,
      };
    });

    if (dispatchNext) {
      res.nextOffer = await this.dispatchNextOffer(res.loanId);
    }

    return res;
  }

  async expireStaleOffers(dispatchNext = true): Promise<ExpireOfferResult[]> {
    const cutoff = new Date(this.nowFn().getTime() - this.cfg.gracePeriodSeconds * 1000);
    const pending = await db
      .select({ id: fundingOrderOffersTable.id, expiresAt: fundingOrderOffersTable.expiresAt })
      .from(fundingOrderOffersTable)
      .where(eq(fundingOrderOffersTable.status, "pending"));

    const stale = pending.filter((p) => p.expiresAt.getTime() < cutoff.getTime());
    const results: ExpireOfferResult[] = [];
    for (const s of stale) {
      try {
        results.push(await this.expireOffer(s.id, dispatchNext));
      } catch (err) {
        if (!isAuctionDomainError(err) || err.code !== "offer_already_resolved") throw err;
      }
    }
    return results;
  }
}

export type AuctionEngine = MemoryAuctionEngine | PgAuctionEngine;

export function createMemoryAuctionEngine(
  store: typeof memoryStore = memoryStore,
  opts?: AuctionEngineOptions & { mutex?: KeyedMutex },
): MemoryAuctionEngine {
  return new MemoryAuctionEngine(store, opts);
}

export const auctionEngine: AuctionEngine = hasDatabase
  ? new PgAuctionEngine()
  : new MemoryAuctionEngine(memoryStore);

export type { RegisteredAddressGeo };
