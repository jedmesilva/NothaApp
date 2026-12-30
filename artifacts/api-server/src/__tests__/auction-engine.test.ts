import { describe, expect, it } from "bun:test";
import type { memoryStore as SharedStoreType } from "../lib/memory-store.js";
import {
  KeyedMutex,
  computeInstallmentSplit,
  computeLenderScore,
  computeOfferChunkCents,
  computeQuoteRates,
  computeSteppedRateBps,
  createMemoryAuctionEngine,
  encodeGeohash,
  isAuctionDomainError,
  isExcludedByAntiGaming,
  normalizeInstantGeo,
  recomputeMemoryFeatureStore,
  roundLoanCapBps,
  assertLoanAuctionTransition,
  assertOfferEventTransition,
  SEP_REGULATORY_LIMIT_CENTS,
} from "../lib/auction/index.js";

type StoreShape = typeof SharedStoreType;

function makeEmptyStore(): StoreShape {
  return {
    users: [],
    userProfiles: [],
    wallets: [],
    walletTransactions: [],
    borrowerProfiles: [],
    investorProfiles: [],
    loans: [],
    loanInstallments: [],
    loanEvents: [],
    offers: [],
    positions: [],
    distributions: [],
    revokedTokens: new Set<string>(),
    pushTokens: [],
    notifications: [],
    passwordResetTokens: [],
    fractions: [],
    offerEvents: [],
    loanQuotes: [],
    calendarContext: [],
    userMetrics: [],
    borrowerFeatures: [],
    lenderFeatures: [],
    pairMetrics: [],
    idempotencyKeys: [],
  };
}

function addLender(
  store: StoreShape,
  opts: {
    id: string;
    balanceCents: number;
    isQualified?: boolean;
    acceptRate?: number;
    inactionRate?: number;
    acceptedAmountMinCents?: number;
    acceptedAmountMaxCents?: number;
  },
) {
  const now = new Date();
  const userId = `user-${opts.id}`;
  store.users.push({
    id: userId,
    name: `Credor ${opts.id}`,
    email: `${opts.id}@test.local`,
    phone: null,
    emailVerifiedAt: now,
    phoneVerifiedAt: null,
    passwordHash: "hash",
    createdAt: now,
    updatedAt: now,
  });
  store.investorProfiles.push({
    id: opts.id,
    userId,
    status: "active",
    investorType: opts.isQualified ? "qualified" : "retail",
    isQualifiedInvestor: Boolean(opts.isQualified),
    createdAt: now,
    updatedAt: now,
  });
  store.wallets.push({
    id: `wal-${opts.id}`,
    userId,
    type: "main",
    balanceCents: opts.balanceCents,
    createdAt: now,
    updatedAt: now,
  });
  store.userMetrics.push({
    userId,
    roleType: "LENDER_ONLY",
    walletBalanceAvailableCents: opts.balanceCents,
    isQualifiedInvestor: Boolean(opts.isQualified),
    registeredAddressGeo: {},
    createdAtBorrower: null,
    createdAtLender: now,
    createdAt: now,
    updatedAt: now,
  });
  store.lenderFeatures.push({
    lenderId: opts.id,
    acceptRate: opts.acceptRate ?? 0.7,
    rejectRate: 0.1,
    inactionRate: opts.inactionRate ?? 0.1,
    acceptedAmountMinCents: opts.acceptedAmountMinCents ?? 10_000,
    acceptedAmountAvgCents: 100_000,
    acceptedAmountMaxCents: opts.acceptedAmountMaxCents ?? 1_500_000,
    rejectedAmountMinCents: 0,
    rejectedAmountAvgCents: 0,
    rejectedAmountMaxCents: 0,
    acceptedRateMinBps: 200,
    acceptedRateAvgBps: 250,
    acceptedRateMaxBps: 300,
    rejectedRateAvgBps: 0,
    totalInvestedCents: 0,
    totalRejectedCents: 0,
    totalInactionCents: 0,
    totalOffersSent: 0,
    totalAccepted: 0,
    totalRejected: 0,
    totalInaction: 0,
    updatedAt: now,
  });
}

function addLoan(
  store: StoreShape,
  opts: {
    id: string;
    borrowerId?: string;
    amountCents: number;
    borrowerFixedRateBps?: number;
    minStartingLenderRateBps?: number;
    minPlatformSpreadBps?: number;
    currentCapLoanBps?: number;
    minChunkSizeCents?: number;
  },
) {
  const now = new Date();
  const borrowerId = opts.borrowerId ?? "borrower-1";
  const borrowerUserId = `user-${borrowerId}`;
  if (!store.borrowerProfiles.some((b) => b.id === borrowerId)) {
    store.users.push({
      id: borrowerUserId,
      name: "Tomador Teste",
      email: `${borrowerId}@test.local`,
      phone: null,
      emailVerifiedAt: now,
      phoneVerifiedAt: null,
      passwordHash: "hash",
      createdAt: now,
      updatedAt: now,
    });
    store.borrowerProfiles.push({
      id: borrowerId,
      userId: borrowerUserId,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 10_000_000,
      usedCreditCents: opts.amountCents,
      creditScore: 800,
      riskTier: "a",
      createdAt: now,
      updatedAt: now,
    });
  }

  const fixedRate = opts.borrowerFixedRateBps ?? 310;
  const spreadFloor = opts.minPlatformSpreadBps ?? 30;
  const startRate = opts.minStartingLenderRateBps ?? 250;

  store.loans.push({
    id: opts.id,
    borrowerId,
    amountCents: opts.amountCents,
    interestRatePct: fixedRate,
    termDays: 30,
    cycle: "mensal",
    installmentsTotal: 1,
    status: "funding",
    contractId: `EMP-TEST-${opts.id}`,
    grantedAt: null,
    auctionStatus: "OPEN",
    remainingAmountCents: opts.amountCents,
    borrowerFixedRateBps: fixedRate,
    minPlatformSpreadBps: spreadFloor,
    minStartingLenderRateBps: startRate,
    currentOfferedRateBps: startRate,
    rejectionCount: 0,
    auctionRound: 1,
    currentCapLoanBps: opts.currentCapLoanBps ?? 1000,
    minChunkSizeCents: opts.minChunkSizeCents ?? 10_000,
    fundingExpiresAt: new Date(now.getTime() + 48 * 3600_000),
    createdAt: now,
    updatedAt: now,
  });
}

function addManualOffer(
  store: StoreShape,
  opts: {
    id: string;
    loanId: string;
    lenderId: string;
    amountCents: number;
    rateBps?: number;
    expiresAt: Date;
    minAmountCents?: number;
    round?: number;
  },
) {
  const now = new Date(opts.expiresAt.getTime() - 60_000);
  store.offers.push({
    id: opts.id,
    loanId: opts.loanId,
    investorId: opts.lenderId,
    fractionId: null,
    minAmountCents: opts.minAmountCents ?? opts.amountCents,
    maxAmountCents: opts.amountCents,
    offeredAmountCents: opts.amountCents,
    acceptedAmountCents: null,
    ratePct: opts.rateBps ?? 250,
    status: "pending",
    sentAt: now,
    expiresAt: opts.expiresAt,
    respondedAt: null,
    pushDismissedAt: null,
    escalationRound: opts.round ?? 1,
    idempotencyKey: null,
    createdAt: now,
  });
  store.offerEvents.push({
    id: `oev-${opts.id}`,
    offerId: opts.id,
    fractionId: null,
    loanId: opts.loanId,
    lenderId: opts.lenderId,
    offerAmountCents: opts.amountCents,
    offeredRateBps: opts.rateBps ?? 250,
    round: opts.round ?? 1,
    status: "SENT",
    dispatchedAt: now,
    expiresAt: opts.expiresAt,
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
}

describe("Arbitragem de Spread & Split Contábil", () => {
  it("calcula envelope de taxas garantindo piso min_platform_spread", () => {
    const env = computeQuoteRates({ borrowerRateBps: 310, minPlatformSpreadBps: 30 });
    expect(env.borrowerFixedRateBps).toBe(310);
    expect(env.maxLenderRateBps).toBe(280);
    expect(env.minStartingLenderRateBps).toBe(250);
  });

  it("sobe taxa em degraus a cada 2 REJECTED e trava no teto do spread mínimo", () => {
    expect(
      computeSteppedRateBps({
        minStartingLenderRateBps: 250,
        borrowerFixedRateBps: 310,
        minPlatformSpreadBps: 30,
        explicitRejections: 0,
      }),
    ).toBe(250);
    expect(
      computeSteppedRateBps({
        minStartingLenderRateBps: 250,
        borrowerFixedRateBps: 310,
        minPlatformSpreadBps: 30,
        explicitRejections: 1,
      }),
    ).toBe(250);
    expect(
      computeSteppedRateBps({
        minStartingLenderRateBps: 250,
        borrowerFixedRateBps: 310,
        minPlatformSpreadBps: 30,
        explicitRejections: 2,
      }),
    ).toBe(265);
    expect(
      computeSteppedRateBps({
        minStartingLenderRateBps: 250,
        borrowerFixedRateBps: 310,
        minPlatformSpreadBps: 30,
        explicitRejections: 4,
      }),
    ).toBe(280);
    // Mesmo com 20 recusas, nunca ultrapassa borrowerFixedRateBps - minPlatformSpreadBps (280)
    expect(
      computeSteppedRateBps({
        minStartingLenderRateBps: 250,
        borrowerFixedRateBps: 310,
        minPlatformSpreadBps: 30,
        explicitRejections: 20,
      }),
    ).toBe(280);
  });

  it("faz split contábil exato por fraction_id preservando centavos", () => {
    const splits = computeInstallmentSplit({
      loanTotalAmountCents: 100_000,
      borrowerInterestCents: 3_100,
      fractions: [
        { fractionId: "f1", amountCents: 50_000, acceptedRateBps: 250, borrowerFixedRateBps: 310 },
        { fractionId: "f2", amountCents: 50_000, acceptedRateBps: 280, borrowerFixedRateBps: 310 },
      ],
    });
    expect(splits[0].platformSpreadBps).toBe(60);
    expect(splits[1].platformSpreadBps).toBe(30);
    const totalConserved = splits.reduce((s, r) => s + r.lenderNetCents + r.platformSpreadCents, 0);
    expect(totalConserved).toBe(103_100);
  });
});

describe("Alocação Dinâmica (Greedy Chunking), Score & Micro-Localização", () => {
  it("aplica min() de todos os limites e exceção de resíduo final", () => {
    const normal = computeOfferChunkCents({
      loanTotalAmountCents: 1_000_000,
      remainingAmountCents: 500_000,
      minChunkSizeCents: 10_000,
      currentCapLoanBps: 1000, // 10% = 100_000
      alreadyAcceptedOnLoanCents: 0,
      walletBalanceAvailableCents: 3_000_000,
      activePortfolioCents: 0, // 5% de 3M = 150_000
      acceptedAmountMinCents: 10_000,
      acceptedAmountMaxCents: 500_000,
      isQualifiedInvestor: false,
      pairActiveOpenBalanceCents: 0,
    });
    expect(normal.eligible).toBe(true);
    expect(normal.offerAmountCents).toBe(100_000);
    expect(normal.isResidualException).toBe(false);

    // Resíduo final < minChunkSize * 2 (15_000 < 20_000) aceita abaixo do piso
    const residual = computeOfferChunkCents({
      loanTotalAmountCents: 1_000_000,
      remainingAmountCents: 15_000,
      minChunkSizeCents: 10_000,
      currentCapLoanBps: 1000,
      alreadyAcceptedOnLoanCents: 0,
      walletBalanceAvailableCents: 3_000_000,
      activePortfolioCents: 0,
      acceptedAmountMinCents: 50_000, // piso maior que resíduo
      acceptedAmountMaxCents: 500_000,
      isQualifiedInvestor: false,
      pairActiveOpenBalanceCents: 0,
    });
    expect(residual.eligible).toBe(true);
    expect(residual.offerAmountCents).toBe(15_000);
    expect(residual.isResidualException).toBe(true);
  });

  it("ordena corretamente pelo Score Credor (0.5 accept + 0.3 (1-inaction) + 0.2 pair)", () => {
    const score = computeLenderScore({ acceptRate: 0.8, inactionRate: 0.2, pairRelationshipScore: 0.5 });
    expect(score).toBeCloseTo(0.74, 5);
  });

  it("valida máquina de estados e gera geohash determinístico", () => {
    expect(() => assertLoanAuctionTransition("DRAFT", "OPEN")).not.toThrow();
    expect(() => assertLoanAuctionTransition("FUNDED", "OPEN")).toThrow();
    expect(() => assertOfferEventTransition("ACCEPTED", "REJECTED")).toThrow();

    const geo = normalizeInstantGeo({ lat: -23.561414, lng: -46.655881, locationAccuracyM: 12.5 });
    expect(geo.geohashH3).toBe(encodeGeohash(-23.561414, -46.655881, 7));
    expect(geo.geohashH3?.length).toBe(7);
  });
});

describe("Concorrência & Integridade Transacional", () => {
  it("previne double-spend quando o mesmo credor tenta aceitar 2 ofertas acima do saldo", async () => {
    const store = makeEmptyStore();
    const mutex = new KeyedMutex();
    const engine = createMemoryAuctionEngine(store, { mutex, emitSideEffects: false });

    addLender(store, { id: "l1", balanceCents: 100_000 }); // R$ 1.000,00
    addLoan(store, { id: "loan-a", amountCents: 200_000 });
    addLoan(store, { id: "loan-b", amountCents: 200_000 });

    const exp = new Date(Date.now() + 60_000);
    addManualOffer(store, { id: "off-a", loanId: "loan-a", lenderId: "l1", amountCents: 80_000, expiresAt: exp });
    addManualOffer(store, { id: "off-b", loanId: "loan-b", lenderId: "l1", amountCents: 80_000, expiresAt: exp });

    const [r1, r2] = await Promise.allSettled([
      engine.acceptOffer({ offerId: "off-a", lenderId: "l1" }),
      engine.acceptOffer({ offerId: "off-b", lenderId: "l1" }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
    const rejected = [r1, r2].filter((r) => r.status === "rejected") as PromiseRejectedResult[];

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect(isAuctionDomainError(rejected[0].reason)).toBe(true);
    expect(rejected[0].reason.code).toBe("insufficient_wallet_balance");
    expect(store.wallets[0].balanceCents).toBe(20_000);
    expect(store.fractions.length).toBe(1);
  });

  it("previne overfunding e executa cancelamento em lote CANCELLED_OVERFUND", async () => {
    const store = makeEmptyStore();
    const mutex = new KeyedMutex();
    const engine = createMemoryAuctionEngine(store, { mutex, emitSideEffects: false });

    addLoan(store, { id: "loan-of", amountCents: 100_000 }); // precisa de R$ 1.000,00
    const exp = new Date(Date.now() + 60_000);

    for (let i = 1; i <= 5; i++) {
      addLender(store, { id: `l${i}`, balanceCents: 500_000 });
      addManualOffer(store, {
        id: `off-${i}`,
        loanId: "loan-of",
        lenderId: `l${i}`,
        amountCents: 50_000,
        expiresAt: exp,
      });
    }

    const results = await Promise.allSettled(
      [1, 2, 3, 4, 5].map((i) => engine.acceptOffer({ offerId: `off-${i}`, lenderId: `l${i}` })),
    );

    const ok = results.filter((r) => r.status === "fulfilled");
    const fail = results.filter((r) => r.status === "rejected");

    expect(ok.length).toBe(2); // 2 × R$ 500 = R$ 1.000 exatos
    expect(fail.length).toBe(3);

    const loan = store.loans.find((l) => l.id === "loan-of")!;
    expect(loan.remainingAmountCents).toBe(0);
    expect(loan.auctionStatus).toBe("FUNDED");

    // Restante das ofertas pendentes foi cancelada em lote por overfund
    const cancelledEvents = store.offerEvents.filter((e) => e.status === "CANCELLED_OVERFUND");
    expect(cancelledEvents.length).toBe(3);
  });

  it("blinda corrida no teto regulatório SEP de R$ 15.000,00 para não qualificados", async () => {
    const store = makeEmptyStore();
    const mutex = new KeyedMutex();
    const engine = createMemoryAuctionEngine(store, { mutex, emitSideEffects: false });

    addLender(store, { id: "l-retail", balanceCents: 5_000_000, isQualified: false });
    addLoan(store, { id: "loan-sep-1", borrowerId: "b-sep", amountCents: 2_000_000 });
    addLoan(store, { id: "loan-sep-2", borrowerId: "b-sep", amountCents: 2_000_000 });

    const exp = new Date(Date.now() + 60_000);
    addManualOffer(store, {
      id: "off-sep-1",
      loanId: "loan-sep-1",
      lenderId: "l-retail",
      amountCents: 900_000, // R$ 9.000
      expiresAt: exp,
    });
    addManualOffer(store, {
      id: "off-sep-2",
      loanId: "loan-sep-2",
      lenderId: "l-retail",
      amountCents: 900_000, // R$ 9.000 (soma R$ 18.000 > R$ 15.000)
      expiresAt: exp,
    });

    const [r1, r2] = await Promise.allSettled([
      engine.acceptOffer({ offerId: "off-sep-1", lenderId: "l-retail" }),
      engine.acceptOffer({ offerId: "off-sep-2", lenderId: "l-retail" }),
    ]);

    const ok = [r1, r2].filter((r) => r.status === "fulfilled");
    const fail = [r1, r2].filter((r) => r.status === "rejected") as PromiseRejectedResult[];

    expect(ok.length).toBe(1);
    expect(fail.length).toBe(1);
    expect(fail[0].reason.code).toBe("regulatory_limit_exceeded");
    expect(store.pairMetrics[0].activeOpenBalanceCents).toBe(900_000);
    expect(store.pairMetrics[0].activeOpenBalanceCents).toBeLessThanOrEqual(SEP_REGULATORY_LIMIT_CENTS);
    // Rollback limpo: carteira debitou apenas 1 operação
    expect(store.wallets[0].balanceCents).toBe(4_100_000);

    // Investidor qualificado pode ultrapassar R$ 15.000,00
    addLender(store, { id: "l-qual", balanceCents: 5_000_000, isQualified: true });
    addManualOffer(store, {
      id: "off-qual-1",
      loanId: "loan-sep-1",
      lenderId: "l-qual",
      amountCents: 900_000,
      expiresAt: exp,
    });
    addManualOffer(store, {
      id: "off-qual-2",
      loanId: "loan-sep-2",
      lenderId: "l-qual",
      amountCents: 900_000,
      expiresAt: exp,
    });
    const qualRes = await Promise.allSettled([
      engine.acceptOffer({ offerId: "off-qual-1", lenderId: "l-qual" }),
      engine.acceptOffer({ offerId: "off-qual-2", lenderId: "l-qual" }),
    ]);
    expect(qualRes.every((r) => r.status === "fulfilled")).toBe(true);
  });
});

describe("TTL Grace Period, Anti-Gaming, Fallback 2º Round & Idempotência", () => {
  it("aceita dentro do grace period (expiresAt + 2s) e recusa após (expiresAt + 4s) sem subir taxa", async () => {
    const store = makeEmptyStore();
    const baseTime = new Date("2026-12-30T12:00:00.000Z");
    let currentTime = new Date(baseTime.getTime() + 62_000); // +2s após expiresAt

    const engine = createMemoryAuctionEngine(store, {
      gracePeriodSeconds: 3,
      now: () => currentTime,
      emitSideEffects: false,
    });

    addLender(store, { id: "l1", balanceCents: 500_000 });
    addLender(store, { id: "l2", balanceCents: 500_000 });
    addLoan(store, { id: "loan-ttl", amountCents: 200_000, minStartingLenderRateBps: 250 });

    const expiresAt = new Date(baseTime.getTime() + 60_000);
    addManualOffer(store, { id: "off-grace-ok", loanId: "loan-ttl", lenderId: "l1", amountCents: 50_000, expiresAt });
    addManualOffer(store, { id: "off-grace-fail", loanId: "loan-ttl", lenderId: "l2", amountCents: 50_000, expiresAt });

    // +2s -> ACEITO (dentro do grace period de 3s)
    const ok = await engine.acceptOffer({ offerId: "off-grace-ok", lenderId: "l1" });
    expect(ok.acceptedAmountCents).toBe(50_000);

    // +4s -> EXPIRADO (INACTIVE_EXPIRED, taxa NÃO sobe)
    currentTime = new Date(baseTime.getTime() + 64_000);
    await expect(engine.acceptOffer({ offerId: "off-grace-fail", lenderId: "l2" })).rejects.toMatchObject({
      code: "offer_expired",
    });

    const loan = store.loans.find((l) => l.id === "loan-ttl")!;
    expect(loan.rejectionCount).toBe(0);
    expect(loan.currentOfferedRateBps).toBe(250);
    expect(store.offerEvents.some((e) => e.offerId === "off-grace-fail" && e.status === "INACTIVE_EXPIRED")).toBe(true);
  });

  it("exclui credor com REJECTED em taxa igual/menor (anti-gaming) e permite 2º round com relaxamento de cap", async () => {
    expect(
      isExcludedByAntiGaming({
        priorEventsOnLoan: [{ status: "REJECTED", offeredRateBps: 250, offerAmountCents: 50_000 }],
        currentOfferedRateBps: 250,
      }),
    ).toBe(true);
    expect(
      isExcludedByAntiGaming({
        priorEventsOnLoan: [{ status: "REJECTED", offeredRateBps: 250, offerAmountCents: 50_000 }],
        currentOfferedRateBps: 265,
      }),
    ).toBe(true);

    expect(roundLoanCapBps(1)).toBe(1000);
    expect(roundLoanCapBps(2)).toBe(2000);
    expect(roundLoanCapBps(3)).toBe(3500);

    const store = makeEmptyStore();
    const engine = createMemoryAuctionEngine(store, { emitSideEffects: false });

    addLender(store, { id: "l-accept", balanceCents: 10_000_000, acceptRate: 0.9, inactionRate: 0.05 });
    addLender(store, { id: "l-reject", balanceCents: 10_000_000, acceptRate: 0.5, inactionRate: 0.1 });
    addLoan(store, {
      id: "loan-r2",
      amountCents: 1_000_000,
      borrowerFixedRateBps: 310,
      minStartingLenderRateBps: 250,
      minPlatformSpreadBps: 30,
    });

    // Despacho 1: vai para l-accept (maior score), 10% = R$ 1.000
    const d1 = await engine.dispatchNextOffer("loan-r2");
    expect(d1?.lenderId).toBe("l-accept");
    expect(d1?.round).toBe(1);
    expect(d1?.offerAmountCents).toBe(100_000);
    await engine.acceptOffer({ offerId: d1!.offerId, lenderId: "l-accept" });

    // Despacho 2: l-reject recusa no round 1 -> anti-gaming impede reoferta para l-reject
    const d2 = await engine.dispatchNextOffer("loan-r2");
    expect(d2?.lenderId).toBe("l-reject");
    await engine.rejectOffer({ offerId: d2!.offerId, lenderId: "l-reject", dispatchNext: false });

    // Despacho 3: sem novos credores no round 1, motor relaxa para Round 2 (cap 20% = R$ 2.000)
    // e reoferece apenas o diferencial (R$ 1.000) para l-accept (excluindo l-reject por anti-gaming)
    const d3 = await engine.dispatchNextOffer("loan-r2");
    expect(d3).not.toBeNull();
    expect(d3?.round).toBe(2);
    expect(d3?.capLoanBps).toBe(2000);
    expect(d3?.lenderId).toBe("l-accept");
    expect(d3?.offerAmountCents).toBe(100_000); // cota_1 (100k) + cota_2 (100k) = 200k (20%)
  });

  it("garante idempotência em accept/reject e separa batch da Feature Store", async () => {
    const store = makeEmptyStore();
    const engine = createMemoryAuctionEngine(store, { emitSideEffects: false });

    addLender(store, { id: "l-idem", balanceCents: 1_000_000 });
    addLoan(store, { id: "loan-idem", amountCents: 500_000 });
    const exp = new Date(Date.now() + 60_000);
    addManualOffer(store, { id: "off-idem", loanId: "loan-idem", lenderId: "l-idem", amountCents: 100_000, expiresAt: exp });

    const first = await engine.acceptOffer({
      offerId: "off-idem",
      lenderId: "l-idem",
      idempotencyKey: "key-abc-123",
    });
    const replay = await engine.acceptOffer({
      offerId: "off-idem",
      lenderId: "l-idem",
      idempotencyKey: "key-abc-123",
    });
    expect(replay.replayed).toBe(true);
    expect(replay.fractionId).toBe(first.fractionId);
    expect(store.wallets[0].balanceCents).toBe(900_000); // debitado uma única vez

    await expect(
      engine.acceptOffer({
        offerId: "off-idem",
        lenderId: "l-idem",
        acceptedAmountCents: 50_000,
        idempotencyKey: "key-abc-123",
      }),
    ).rejects.toMatchObject({ code: "idempotency_conflict" });

    // Feature Store ainda não recalculada no caminho síncrono; batch atualiza a partir de offer_events
    const batch = recomputeMemoryFeatureStore(store);
    expect(batch.lendersUpdated).toBe(1);
    const lf = store.lenderFeatures.find((f) => f.lenderId === "l-idem")!;
    expect(lf.totalAccepted).toBe(1);
    expect(lf.acceptRate).toBe(1);
    expect(lf.totalInvestedCents).toBe(100_000);
  });
});
