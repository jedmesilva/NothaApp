import { and, eq } from "drizzle-orm";
import {
  db,
  hasDatabase,
  borrowerProfilesTable,
  investorProfilesTable,
  loansTable,
  loanQuotesTable,
  loanInstallmentsTable,
  offerEventsTable,
  lenderFeaturesTable,
  borrowerFeaturesTable,
  pairMetricsTable,
  calendarContextTable,
} from "@workspace/db";
import { memoryStore, type MemCalendarContext } from "../memory-store.js";
import { logger } from "../logger.js";

/**
 * Jobs assíncronos / batch da Feature Store.
 *
 * Separação estrita da arquitetura:
 *   - Caminho síncrono (transacional): `remaining_amount_cents`,
 *     `wallet_balance_available_cents`, `pair_metrics.active_open_balance_cents`.
 *   - Caminho assíncrono / batch (este módulo): `lender_features`,
 *     `borrower_features`, `pair_metrics.pair_relationship_score`.
 */

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function minVal(values: number[]): number {
  return values.length === 0 ? 0 : Math.min(...values);
}

function maxVal(values: number[]): number {
  return values.length === 0 ? 0 : Math.max(...values);
}

function clamp01(v: number): number {
  return Number(Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)).toFixed(4));
}

export interface BatchRecomputeResult {
  lendersUpdated: number;
  borrowersUpdated: number;
  pairsUpdated: number;
  executedAt: string;
}

export function recomputeMemoryFeatureStore(store: typeof memoryStore = memoryStore): BatchRecomputeResult {
  const now = new Date();
  let lendersUpdated = 0;
  let borrowersUpdated = 0;
  let pairsUpdated = 0;

  // ── 1. lender_features (derivado de offer_events imutável) ────────────────
  for (const inv of store.investorProfiles) {
    const events = store.offerEvents.filter((e) => e.lenderId === inv.id);
    const accepted = events.filter((e) => e.status === "ACCEPTED");
    const rejected = events.filter((e) => e.status === "REJECTED");
    const inactive = events.filter((e) => e.status === "INACTIVE_EXPIRED");
    const resolvedTotal = accepted.length + rejected.length + inactive.length;

    const acceptedAmounts = accepted.map((e) => e.offerAmountCents);
    const rejectedAmounts = rejected.map((e) => e.offerAmountCents);
    const acceptedRates = accepted.map((e) => e.offeredRateBps);
    const rejectedRates = rejected.map((e) => e.offeredRateBps);

    const row = {
      lenderId: inv.id,
      acceptRate: resolvedTotal > 0 ? clamp01(accepted.length / resolvedTotal) : 0.5,
      rejectRate: resolvedTotal > 0 ? clamp01(rejected.length / resolvedTotal) : 0,
      inactionRate: resolvedTotal > 0 ? clamp01(inactive.length / resolvedTotal) : 0,
      acceptedAmountMinCents: acceptedAmounts.length > 0 ? minVal(acceptedAmounts) : 10000,
      acceptedAmountAvgCents: Math.round(avg(acceptedAmounts)),
      acceptedAmountMaxCents: acceptedAmounts.length > 0 ? Math.max(maxVal(acceptedAmounts), 10000) : 1500000,
      rejectedAmountMinCents: minVal(rejectedAmounts),
      rejectedAmountAvgCents: Math.round(avg(rejectedAmounts)),
      rejectedAmountMaxCents: maxVal(rejectedAmounts),
      acceptedRateMinBps: minVal(acceptedRates),
      acceptedRateAvgBps: Math.round(avg(acceptedRates)),
      acceptedRateMaxBps: maxVal(acceptedRates),
      rejectedRateAvgBps: Math.round(avg(rejectedRates)),
      totalInvestedCents: acceptedAmounts.reduce((s, v) => s + v, 0),
      totalRejectedCents: rejectedAmounts.reduce((s, v) => s + v, 0),
      totalInactionCents: inactive.reduce((s, e) => s + e.offerAmountCents, 0),
      totalOffersSent: events.filter((e) => e.status === "SENT").length,
      totalAccepted: accepted.length,
      totalRejected: rejected.length,
      totalInaction: inactive.length,
      updatedAt: now,
    };

    const idx = store.lenderFeatures.findIndex((f) => f.lenderId === inv.id);
    if (idx >= 0) store.lenderFeatures[idx] = row;
    else store.lenderFeatures.push(row);
    lendersUpdated += 1;
  }

  // ── 2. borrower_features (derivado de loans, loan_quotes e parcelas) ──────
  for (const borrower of store.borrowerProfiles) {
    const loans = store.loans.filter((l) => l.borrowerId === borrower.id);
    const quotes = store.loanQuotes.filter((q) => q.userId === borrower.userId);
    const abandonedQuotes = quotes.filter((q) => q.status === "ABANDONED");
    const cancelledQuotes = quotes.filter((q) => q.status === "CANCELLED");

    const reqAmounts = loans.map((l) => l.amountCents);
    const fundedLoans = loans.filter(
      (l) => l.auctionStatus === "FUNDED" || l.status === "active" || l.status === "settled",
    );
    const fundedAmounts = fundedLoans.map((l) => l.amountCents);
    const termDays = loans.map((l) => l.termDays);
    const rates = loans.map((l) => l.borrowerFixedRateBps ?? l.interestRatePct);

    const loanIds = new Set(loans.map((l) => l.id));
    const installments = store.loanInstallments.filter((i) => loanIds.has(i.loanId));
    const paidCount = installments.filter((i) => i.status === "paid").length;
    const overdueCount = installments.filter((i) => i.status === "overdue").length;
    const evalCount = paidCount + overdueCount;

    const totalRequestedCents = reqAmounts.reduce((s, v) => s + v, 0);
    const totalFundedCents = fundedAmounts.reduce((s, v) => s + v, 0);

    const row = {
      borrowerId: borrower.id,
      creditLimitTotalCents: borrower.creditLimitCents,
      limitUtilizationPctAvg:
        borrower.creditLimitCents > 0 ? clamp01(borrower.usedCreditCents / borrower.creditLimitCents) : 0,
      reqAmountMinCents: minVal(reqAmounts),
      reqAmountAvgCents: Math.round(avg(reqAmounts)),
      reqAmountMaxCents: maxVal(reqAmounts),
      fundedAmountMinCents: minVal(fundedAmounts),
      fundedAmountAvgCents: Math.round(avg(fundedAmounts)),
      fundedAmountMaxCents: maxVal(fundedAmounts),
      termDaysMin: minVal(termDays),
      termDaysAvg: Math.round(avg(termDays)),
      termDaysMax: maxVal(termDays),
      totalRequestedCents,
      totalFundedCents,
      fundingRatio: totalRequestedCents > 0 ? clamp01(totalFundedCents / totalRequestedCents) : 0,
      draftAbandonedCount: abandonedQuotes.length,
      avgRateOnAbandonedBps: Math.round(avg(abandonedQuotes.map((q) => q.offeredRateBps))),
      cancelRate: quotes.length > 0 ? clamp01(cancelledQuotes.length / quotes.length) : 0,
      interestRatePaidMinBps: minVal(rates),
      interestRatePaidAvgBps: Math.round(avg(rates)),
      interestRatePaidMaxBps: maxVal(rates),
      currentRiskScore: borrower.creditScore ?? 500,
      loanRequestFreqDays: 0,
      preferredHourBucket: null,
      preferredWeekday: null,
      installmentOnTimeRate: evalCount > 0 ? clamp01(paidCount / evalCount) : 1,
      loanPaidOffRate:
        loans.length > 0 ? clamp01(loans.filter((l) => l.status === "settled").length / loans.length) : 0,
      installmentLateRate: evalCount > 0 ? clamp01(overdueCount / evalCount) : 0,
      loanLateRate:
        loans.length > 0 ? clamp01(loans.filter((l) => l.status === "overdue").length / loans.length) : 0,
      defaultRate: loans.length > 0 ? clamp01(0 / loans.length) : 0,
      avgDaysToCure: 0,
      updatedAt: now,
    };

    const idx = store.borrowerFeatures.findIndex((f) => f.borrowerId === borrower.id);
    if (idx >= 0) store.borrowerFeatures[idx] = row;
    else store.borrowerFeatures.push(row);
    borrowersUpdated += 1;
  }

  // ── 3. pair_metrics.pair_relationship_score (NÃO altera activeOpenBalanceCents)
  for (const pm of store.pairMetrics) {
    const borrowerLoanIds = new Set(
      store.loans.filter((l) => l.borrowerId === pm.borrowerId).map((l) => l.id),
    );
    const pairEvents = store.offerEvents.filter(
      (e) => e.lenderId === pm.lenderId && borrowerLoanIds.has(e.loanId),
    );
    const acceptedCount = pairEvents.filter((e) => e.status === "ACCEPTED").length;
    const rejectedCount = pairEvents.filter((e) => e.status === "REJECTED").length;
    const totalDecisions = acceptedCount + rejectedCount;

    const acceptanceFactor = totalDecisions > 0 ? acceptedCount / totalDecisions : 0.5;
    const volumeFactor = Math.min(1, pm.totalVolumeTransactedCents / 500_000);
    const penalty = Math.min(0.4, rejectedCount * 0.1);

    pm.delayOrRejectPenalty = clamp01(penalty);
    pm.pairRelationshipScore = clamp01(
      pm.onTimeRatio * 0.45 + acceptanceFactor * 0.35 + volumeFactor * 0.2 - penalty,
    );
    pm.updatedAt = now;
    pairsUpdated += 1;
  }

  return {
    lendersUpdated,
    borrowersUpdated,
    pairsUpdated,
    executedAt: now.toISOString(),
  };
}

export async function recomputeFeatureStoreBatch(): Promise<BatchRecomputeResult> {
  if (!hasDatabase) {
    return recomputeMemoryFeatureStore(memoryStore);
  }

  const now = new Date();
  let lendersUpdated = 0;
  let borrowersUpdated = 0;
  let pairsUpdated = 0;

  const [investors, borrowers, events, loans, quotes, installments, pairs] = await Promise.all([
    db.select().from(investorProfilesTable),
    db.select().from(borrowerProfilesTable),
    db.select().from(offerEventsTable),
    db.select().from(loansTable),
    db.select().from(loanQuotesTable),
    db.select().from(loanInstallmentsTable),
    db.select().from(pairMetricsTable),
  ]);

  for (const inv of investors) {
    const evs = events.filter((e) => e.lenderId === inv.id);
    const accepted = evs.filter((e) => e.status === "ACCEPTED");
    const rejected = evs.filter((e) => e.status === "REJECTED");
    const inactive = evs.filter((e) => e.status === "INACTIVE_EXPIRED");
    const resolvedTotal = accepted.length + rejected.length + inactive.length;

    const acceptedAmounts = accepted.map((e) => e.offerAmountCents);
    const rejectedAmounts = rejected.map((e) => e.offerAmountCents);
    const acceptedRates = accepted.map((e) => e.offeredRateBps);
    const rejectedRates = rejected.map((e) => e.offeredRateBps);

    const payload = {
      lenderId: inv.id,
      acceptRate: String(resolvedTotal > 0 ? clamp01(accepted.length / resolvedTotal) : 0.5),
      rejectRate: String(resolvedTotal > 0 ? clamp01(rejected.length / resolvedTotal) : 0),
      inactionRate: String(resolvedTotal > 0 ? clamp01(inactive.length / resolvedTotal) : 0),
      acceptedAmountMinCents: acceptedAmounts.length > 0 ? minVal(acceptedAmounts) : 10000,
      acceptedAmountAvgCents: Math.round(avg(acceptedAmounts)),
      acceptedAmountMaxCents: acceptedAmounts.length > 0 ? Math.max(maxVal(acceptedAmounts), 10000) : 1500000,
      rejectedAmountMinCents: minVal(rejectedAmounts),
      rejectedAmountAvgCents: Math.round(avg(rejectedAmounts)),
      rejectedAmountMaxCents: maxVal(rejectedAmounts),
      acceptedRateMinBps: minVal(acceptedRates),
      acceptedRateAvgBps: Math.round(avg(acceptedRates)),
      acceptedRateMaxBps: maxVal(acceptedRates),
      rejectedRateAvgBps: Math.round(avg(rejectedRates)),
      totalInvestedCents: acceptedAmounts.reduce((s, v) => s + v, 0),
      totalRejectedCents: rejectedAmounts.reduce((s, v) => s + v, 0),
      totalInactionCents: inactive.reduce((s, e) => s + e.offerAmountCents, 0),
      totalOffersSent: evs.filter((e) => e.status === "SENT").length,
      totalAccepted: accepted.length,
      totalRejected: rejected.length,
      totalInaction: inactive.length,
      updatedAt: now,
    };

    await db
      .insert(lenderFeaturesTable)
      .values(payload)
      .onConflictDoUpdate({
        target: lenderFeaturesTable.lenderId,
        set: payload,
      });
    lendersUpdated += 1;
  }

  for (const borrower of borrowers) {
    const bLoans = loans.filter((l) => l.borrowerId === borrower.id);
    const bQuotes = quotes.filter((q) => q.userId === borrower.userId);
    const abandoned = bQuotes.filter((q) => q.status === "ABANDONED");
    const cancelled = bQuotes.filter((q) => q.status === "CANCELLED");
    const bLoanIds = new Set(bLoans.map((l) => l.id));
    const bInsts = installments.filter((i) => bLoanIds.has(i.loanId));

    const reqAmounts = bLoans.map((l) => l.amountCents);
    const fundedAmounts = bLoans
      .filter((l) => l.auctionStatus === "FUNDED" || l.status === "active" || l.status === "settled")
      .map((l) => l.amountCents);
    const termDays = bLoans.map((l) => l.termDays);
    const rates = bLoans.map((l) => l.borrowerFixedRateBps ?? l.interestRatePct);
    const paidCount = bInsts.filter((i) => i.status === "paid").length;
    const overdueCount = bInsts.filter((i) => i.status === "overdue").length;
    const evalCount = paidCount + overdueCount;
    const totalRequested = reqAmounts.reduce((s, v) => s + v, 0);
    const totalFunded = fundedAmounts.reduce((s, v) => s + v, 0);

    const payload = {
      borrowerId: borrower.id,
      creditLimitTotalCents: borrower.creditLimitCents,
      limitUtilizationPctAvg: String(
        borrower.creditLimitCents > 0 ? clamp01(borrower.usedCreditCents / borrower.creditLimitCents) : 0,
      ),
      reqAmountMinCents: minVal(reqAmounts),
      reqAmountAvgCents: Math.round(avg(reqAmounts)),
      reqAmountMaxCents: maxVal(reqAmounts),
      fundedAmountMinCents: minVal(fundedAmounts),
      fundedAmountAvgCents: Math.round(avg(fundedAmounts)),
      fundedAmountMaxCents: maxVal(fundedAmounts),
      termDaysMin: minVal(termDays),
      termDaysAvg: Math.round(avg(termDays)),
      termDaysMax: maxVal(termDays),
      totalRequestedCents: totalRequested,
      totalFundedCents: totalFunded,
      fundingRatio: String(totalRequested > 0 ? clamp01(totalFunded / totalRequested) : 0),
      draftAbandonedCount: abandoned.length,
      avgRateOnAbandonedBps: Math.round(avg(abandoned.map((q) => q.offeredRateBps))),
      cancelRate: String(bQuotes.length > 0 ? clamp01(cancelled.length / bQuotes.length) : 0),
      interestRatePaidMinBps: minVal(rates),
      interestRatePaidAvgBps: Math.round(avg(rates)),
      interestRatePaidMaxBps: maxVal(rates),
      currentRiskScore: borrower.creditScore ?? 500,
      loanRequestFreqDays: "0",
      installmentOnTimeRate: String(evalCount > 0 ? clamp01(paidCount / evalCount) : 1),
      loanPaidOffRate: String(
        bLoans.length > 0 ? clamp01(bLoans.filter((l) => l.status === "settled").length / bLoans.length) : 0,
      ),
      installmentLateRate: String(evalCount > 0 ? clamp01(overdueCount / evalCount) : 0),
      loanLateRate: String(
        bLoans.length > 0 ? clamp01(bLoans.filter((l) => l.status === "overdue").length / bLoans.length) : 0,
      ),
      defaultRate: "0",
      avgDaysToCure: "0",
      updatedAt: now,
    };

    await db
      .insert(borrowerFeaturesTable)
      .values(payload)
      .onConflictDoUpdate({
        target: borrowerFeaturesTable.borrowerId,
        set: payload,
      });
    borrowersUpdated += 1;
  }

  for (const pm of pairs) {
    const borrowerLoanIds = new Set(
      loans.filter((l) => l.borrowerId === pm.borrowerId).map((l) => l.id),
    );
    const pairEvents = events.filter(
      (e) => e.lenderId === pm.lenderId && borrowerLoanIds.has(e.loanId),
    );
    const acceptedCount = pairEvents.filter((e) => e.status === "ACCEPTED").length;
    const rejectedCount = pairEvents.filter((e) => e.status === "REJECTED").length;
    const totalDecisions = acceptedCount + rejectedCount;
    const acceptanceFactor = totalDecisions > 0 ? acceptedCount / totalDecisions : 0.5;
    const volumeFactor = Math.min(1, pm.totalVolumeTransactedCents / 500_000);
    const penalty = Math.min(0.4, rejectedCount * 0.1);
    const score = clamp01(
      Number(pm.onTimeRatio) * 0.45 + acceptanceFactor * 0.35 + volumeFactor * 0.2 - penalty,
    );

    await db
      .update(pairMetricsTable)
      .set({
        delayOrRejectPenalty: String(clamp01(penalty)),
        pairRelationshipScore: String(score),
        updatedAt: now,
      })
      .where(
        and(
          eq(pairMetricsTable.lenderId, pm.lenderId),
          eq(pairMetricsTable.borrowerId, pm.borrowerId),
        ),
      );
    pairsUpdated += 1;
  }

  return {
    lendersUpdated,
    borrowersUpdated,
    pairsUpdated,
    executedAt: now.toISOString(),
  };
}

export interface CalendarContextInput {
  date: string;
  regionCode?: string;
  cityCode?: string;
  isHoliday?: boolean;
  holidayScope?: string | null;
  holidayName?: string | null;
  isPaydayWindow?: boolean;
  seasonalityTag?: string | null;
  selicBps?: number | null;
  cdiBps?: number | null;
  externalEventTag?: string | null;
  metadata?: Record<string, unknown>;
}

export async function upsertCalendarContext(input: CalendarContextInput): Promise<MemCalendarContext> {
  const regionCode = (input.regionCode?.trim() || "BR").toUpperCase();
  const cityCode = (input.cityCode?.trim() || "*").toUpperCase();
  const now = new Date();

  const record: MemCalendarContext = {
    date: input.date,
    regionCode,
    cityCode,
    isHoliday: Boolean(input.isHoliday),
    holidayScope: input.holidayScope ?? null,
    holidayName: input.holidayName ?? null,
    isPaydayWindow: Boolean(input.isPaydayWindow),
    seasonalityTag: input.seasonalityTag ?? null,
    selicBps: input.selicBps ?? null,
    cdiBps: input.cdiBps ?? null,
    externalEventTag: input.externalEventTag ?? null,
    metadata: input.metadata ?? {},
    updatedAt: now,
  };

  if (!hasDatabase) {
    const idx = memoryStore.calendarContext.findIndex(
      (c) => c.date === record.date && c.regionCode === regionCode && c.cityCode === cityCode,
    );
    if (idx >= 0) memoryStore.calendarContext[idx] = record;
    else memoryStore.calendarContext.push(record);
    return record;
  }

  await db
    .insert(calendarContextTable)
    .values(record)
    .onConflictDoUpdate({
      target: [calendarContextTable.date, calendarContextTable.regionCode, calendarContextTable.cityCode],
      set: {
        isHoliday: record.isHoliday,
        holidayScope: record.holidayScope,
        holidayName: record.holidayName,
        isPaydayWindow: record.isPaydayWindow,
        seasonalityTag: record.seasonalityTag,
        selicBps: record.selicBps,
        cdiBps: record.cdiBps,
        externalEventTag: record.externalEventTag,
        metadata: record.metadata,
        updatedAt: now,
      },
    });
  return record;
}

export async function getCalendarContext(params: {
  date?: string;
  regionCode?: string;
  cityCode?: string;
}) {
  if (!hasDatabase) {
    return memoryStore.calendarContext.filter((c) => {
      if (params.date && c.date !== params.date) return false;
      if (params.regionCode && c.regionCode !== params.regionCode.toUpperCase()) return false;
      if (params.cityCode && c.cityCode !== params.cityCode.toUpperCase()) return false;
      return true;
    });
  }

  const rows = await db.select().from(calendarContextTable);
  return rows.filter((c) => {
    if (params.date && c.date !== params.date) return false;
    if (params.regionCode && c.regionCode !== params.regionCode.toUpperCase()) return false;
    if (params.cityCode && c.cityCode !== params.cityCode.toUpperCase()) return false;
    return true;
  });
}

let schedulerTimer: ReturnType<typeof setInterval> | null = null;

export function startFeatureStoreScheduler(intervalMs = 15 * 60_000): void {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void recomputeFeatureStoreBatch().catch((err) => {
      logger.error({ err }, "Feature Store batch recomputation failed");
    });
  }, intervalMs);
  if (typeof schedulerTimer.unref === "function") {
    schedulerTimer.unref();
  }
}
