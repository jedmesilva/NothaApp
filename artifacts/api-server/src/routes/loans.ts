import { Router } from "express";
import { eq, and, count, desc, inArray, sql } from "drizzle-orm";
import {
  db,
  hasDatabase,
  borrowerProfilesTable,
  loansTable,
  loanEventsTable,
  fundingOrderOffersTable,
  positionsTable,
  loanInstallmentsTable,
  fractionsTable,
  loanQuotesTable,
} from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { z } from "zod";
import { runDistribution } from "../lib/distribution-engine.js";
import { createNotification, formatCentsBRL } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";
import {
  auctionEngine,
  computeQuoteRates,
  DEFAULT_MIN_CHUNK_SIZE_CENTS,
  DEFAULT_MIN_PLATFORM_SPREAD_BPS,
  roundLoanCapBps,
} from "../lib/auction/index.js";

const geoSchema = z
  .object({
    lat: z.number().finite().min(-90).max(90).nullable().optional(),
    lng: z.number().finite().min(-180).max(180).nullable().optional(),
    city: z.string().max(120).nullable().optional(),
    neighborhood: z.string().max(120).nullable().optional(),
    cep: z.string().max(16).nullable().optional(),
    locationAccuracyM: z.number().finite().min(0).max(100000).nullable().optional(),
    geohashH3: z.string().max(32).nullable().optional(),
  })
  .optional();

const createQuoteSchema = z.object({
  amountCents: z.number().int().min(1000),
  cicloKey: z.enum(["diario", "semanal", "mensal"]),
  numPeriodos: z.number().int().min(1),
  prazoDias: z.number().int().min(1),
  taxaTotal: z.number().min(0),
  minPlatformSpreadBps: z.number().int().min(0).max(5000).optional(),
  calendarContextDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  state: z.string().max(2).optional(),
  city: z.string().max(120).optional(),
  status: z.enum(["ABANDONED", "CANCELLED", "SUBMITTED"]).optional(),
  geo: geoSchema,
});

const createLoanSchema = z.object({
  amountCents:  z.number().int().min(1000),
  cicloKey:     z.enum(["diario", "semanal", "mensal"]),
  numPeriodos:  z.number().int().min(1),
  prazoDias:    z.number().int().min(1),
  taxaTotal:    z.number().min(0),
  quoteId:      z.string().min(1).optional(),
  minPlatformSpreadBps: z.number().int().min(0).max(5000).optional(),
});

class CreditLimitExceededError extends Error {
  constructor() { super("CREDIT_LIMIT_EXCEEDED"); }
}

const router = Router();

// POST /api/loans — cria uma solicitação de empréstimo
router.post("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const parsed = createLoanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
    return;
  }

  const { amountCents, cicloKey, numPeriodos, prazoDias, taxaTotal, quoteId, minPlatformSpreadBps } =
    parsed.data;
  const borrowerRateBps = Math.round(taxaTotal * 100);
  const rateEnvelope = computeQuoteRates({
    borrowerRateBps,
    minPlatformSpreadBps: minPlatformSpreadBps ?? DEFAULT_MIN_PLATFORM_SPREAD_BPS,
  });

  if (!hasDatabase) {
    let borrower = memoryStore.borrowerProfiles.find((b) => b.userId === userId);
    const now = new Date();
    if (!borrower) {
      borrower = {
        id: crypto.randomUUID(),
        userId,
        status: "active",
        documentStatus: "approved",
        creditLimitCents: 1500000,
        usedCreditCents: 0,
        creditScore: 800,
        riskTier: "a",
        createdAt: now,
        updatedAt: now,
      };
      memoryStore.borrowerProfiles.push(borrower);
    }

    const available = borrower.creditLimitCents - borrower.usedCreditCents;
    if (available < amountCents) {
      res.status(422).json({ error: "Limite de crédito insuficiente" });
      return;
    }

    const year = now.getFullYear();
    const suffix = String(Math.floor(10000 + Math.random() * 90000));
    const loan = {
      id: crypto.randomUUID(),
      borrowerId: borrower.id,
      amountCents,
      interestRatePct: borrowerRateBps,
      termDays: prazoDias,
      cycle: cicloKey,
      installmentsTotal: numPeriodos,
      status: "pending_review" as const,
      contractId: `EMP-${year}-${suffix}`,
      grantedAt: null,
      auctionStatus: "DRAFT" as const,
      remainingAmountCents: amountCents,
      borrowerFixedRateBps: rateEnvelope.borrowerFixedRateBps,
      minPlatformSpreadBps: rateEnvelope.minPlatformSpreadBps,
      minStartingLenderRateBps: rateEnvelope.minStartingLenderRateBps,
      currentOfferedRateBps: rateEnvelope.minStartingLenderRateBps,
      rejectionCount: 0,
      auctionRound: 1,
      currentCapLoanBps: roundLoanCapBps(1),
      minChunkSizeCents: DEFAULT_MIN_CHUNK_SIZE_CENTS,
      fundingExpiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
      createdAt: now,
      updatedAt: now,
    };

    memoryStore.loans.push(loan);
    if (quoteId) {
      const q = memoryStore.loanQuotes.find((item) => item.id === quoteId && item.userId === userId);
      if (q) {
        q.loanId = loan.id;
        q.status = "SUBMITTED";
        q.submittedAt = now;
      }
    }
    borrower.usedCreditCents += amountCents;
    borrower.updatedAt = now;
    memoryStore.loanEvents.push({
      id: crypto.randomUUID(),
      loanId: loan.id,
      eventType: "loan_requested",
      actorId: userId,
      actorType: "user",
      payload: { amountCents, cicloKey, numPeriodos, prazoDias, taxaTotal },
      occurredAt: now,
    });

    await createNotification({
      userId,
      kind: "emprestimo",
      title: "Solicitação enviada",
      description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(amountCents)} foi recebido e está em análise.`,
      route: `/emprestimo-detalhe?id=${loan.id}`,
      createdAt: now,
    });

    setImmediate(() => {
      runDistribution(loan.id).catch((err) => {
        console.error("[distribution-engine] Falha ao distribuir empréstimo", loan.id, err);
      });
    });

    res.status(201).json({ loan });
    return;
  }

  try {
    const loan = await db.transaction(async (tx) => {
      let [borrower] = await tx
        .select()
        .from(borrowerProfilesTable)
        .where(eq(borrowerProfilesTable.userId, userId))
        .for("update")
        .limit(1);

      if (!borrower) {
        [borrower] = await tx
          .insert(borrowerProfilesTable)
          .values({ userId })
          .returning();
      }

      const available = borrower.creditLimitCents - borrower.usedCreditCents;
      if (available < amountCents) {
        throw new CreditLimitExceededError();
      }

      const year       = new Date().getFullYear();
      const suffix     = String(Math.floor(10000 + Math.random() * 90000));
      const contractId = `EMP-${year}-${suffix}`;

      const [loan] = await tx
        .insert(loansTable)
        .values({
          borrowerId:        borrower.id,
          amountCents,
          interestRatePct:   borrowerRateBps,
          termDays:          prazoDias,
          cycle:             cicloKey,
          installmentsTotal: numPeriodos,
          status:            "pending_review",
          contractId,
          auctionStatus:     "DRAFT",
          remainingAmountCents: amountCents,
          borrowerFixedRateBps: rateEnvelope.borrowerFixedRateBps,
          minPlatformSpreadBps: rateEnvelope.minPlatformSpreadBps,
          minStartingLenderRateBps: rateEnvelope.minStartingLenderRateBps,
          currentOfferedRateBps: rateEnvelope.minStartingLenderRateBps,
          rejectionCount:    0,
          auctionRound:      1,
          currentCapLoanBps: roundLoanCapBps(1),
          minChunkSizeCents: DEFAULT_MIN_CHUNK_SIZE_CENTS,
          fundingExpiresAt:  new Date(Date.now() + 48 * 60 * 60 * 1000),
        })
        .returning();

      if (quoteId) {
        await tx
          .update(loanQuotesTable)
          .set({ loanId: loan.id, status: "SUBMITTED", submittedAt: new Date() })
          .where(and(eq(loanQuotesTable.id, quoteId), eq(loanQuotesTable.userId, userId)));
      }

      await tx
        .update(borrowerProfilesTable)
        .set({
          usedCreditCents: sql`${borrowerProfilesTable.usedCreditCents} + ${amountCents}`,
          updatedAt: new Date(),
        })
        .where(eq(borrowerProfilesTable.id, borrower.id));

      await tx.insert(loanEventsTable).values({
        loanId:    loan.id,
        eventType: "loan_requested",
        actorId:   userId,
        actorType: "user",
        payload:   { amountCents, cicloKey, numPeriodos, prazoDias, taxaTotal },
      });

      await createNotification(
        {
          userId,
          kind: "emprestimo",
          title: "Solicitação enviada",
          description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(amountCents)} foi recebido e está em análise.`,
          route: `/emprestimo-detalhe?id=${loan.id}`,
        },
        tx,
      );

      return loan;
    });

    setImmediate(() => {
      runDistribution(loan.id).catch((err) => {
        console.error("[distribution-engine] Falha ao distribuir empréstimo", loan.id, err);
      });
    });

    res.status(201).json({ loan });
  } catch (err) {
    if (err instanceof CreditLimitExceededError) {
      res.status(422).json({ error: "Limite de crédito insuficiente" });
      return;
    }
    throw err;
  }
});

// GET /api/loans — lista todos os empréstimos do tomador autenticado
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const borrower = memoryStore.borrowerProfiles.find((b) => b.userId === userId);
    if (!borrower) {
      res.json({ loans: [] });
      return;
    }
    const loans = memoryStore.loans
      .filter((l) => l.borrowerId === borrower.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((loan) => {
        const installmentsPaid = memoryStore.loanInstallments.filter(
          (i) => i.loanId === loan.id && i.status === "paid",
        ).length;
        const fundedAmountCents = memoryStore.positions
          .filter((p) => p.loanId === loan.id)
          .reduce((s, p) => s + p.originalPrincipalCents, 0);
        const lendersCount = memoryStore.offers.filter(
          (o) => o.loanId === loan.id && o.status === "accepted",
        ).length;
        const fundingEvent = memoryStore.loanEvents.find(
          (e) => e.loanId === loan.id && e.eventType === "loan_funding_started",
        );
        const unpaid = memoryStore.loanInstallments
          .filter((i) => i.loanId === loan.id && i.status !== "paid")
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        const allDates = memoryStore.loanInstallments
          .filter((i) => i.loanId === loan.id)
          .map((i) => i.dueDate)
          .sort();
        const nextInst = unpaid[0] ?? null;
        return {
          ...loan,
          installmentsPaid,
          fundedAmountCents,
          lendersCount,
          fundingStartedAt: fundingEvent?.occurredAt.toISOString() ?? null,
          nextDueDate: nextInst?.dueDate ?? null,
          nextDueAmountCents: nextInst?.amountCents ?? null,
          endDate: allDates.length > 0 ? allDates[allDates.length - 1] : null,
        };
      });
    res.json({ loans });
    return;
  }

  const [borrower] = await db
    .select({ id: borrowerProfilesTable.id })
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);

  if (!borrower) {
    res.json({ loans: [] });
    return;
  }

  const loans = await db
    .select()
    .from(loansTable)
    .where(eq(loansTable.borrowerId, borrower.id))
    .orderBy(desc(loansTable.createdAt));

  const loansWithData = await Promise.all(
    loans.map(async (loan) => {
      const [installments, filledOrders, lendersResult, fundingEvent] = await Promise.all([
        db
          .select({
            dueDate: loanInstallmentsTable.dueDate,
            amountCents: loanInstallmentsTable.amountCents,
            status: loanInstallmentsTable.status,
          })
          .from(loanInstallmentsTable)
          .where(eq(loanInstallmentsTable.loanId, loan.id)),
        db
          .select({ amountCents: positionsTable.originalPrincipalCents })
          .from(positionsTable)
          .where(eq(positionsTable.loanId, loan.id)),
        db
          .select({ count: count() })
          .from(fundingOrderOffersTable)
          .where(
            and(
              eq(fundingOrderOffersTable.loanId, loan.id),
              eq(fundingOrderOffersTable.status, "accepted"),
            ),
          ),
        db
          .select({ occurredAt: loanEventsTable.occurredAt })
          .from(loanEventsTable)
          .where(
            and(
              eq(loanEventsTable.loanId, loan.id),
              eq(loanEventsTable.eventType, "loan_funding_started"),
            ),
          )
          .limit(1),
      ]);

      const installmentsPaid = installments.filter((i) => i.status === "paid").length;
      const unpaid = installments
        .filter((i) => i.status !== "paid")
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const allDates = installments.map((i) => i.dueDate).sort();
      const nextInst = unpaid[0] ?? null;

      return {
        ...loan,
        installmentsPaid,
        fundedAmountCents: filledOrders.reduce((s, o) => s + o.amountCents, 0),
        lendersCount: Number(lendersResult[0]?.count ?? 0),
        fundingStartedAt: fundingEvent[0]?.occurredAt?.toISOString() ?? null,
        nextDueDate: nextInst?.dueDate ?? null,
        nextDueAmountCents: nextInst?.amountCents ?? null,
        endDate: allDates.length > 0 ? allDates[allDates.length - 1] : null,
      };
    }),
  );

  res.json({ loans: loansWithData });
});

// POST /api/loans/quotes — registra cotação/simulação com micro-localização e envelope de taxas
router.post("/quotes", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const parsed = createQuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
    return;
  }

  const quote = await auctionEngine.createLoanQuote({
    userId,
    amountCents: parsed.data.amountCents,
    termDays: parsed.data.prazoDias,
    cycle: parsed.data.cicloKey,
    installmentsTotal: parsed.data.numPeriodos,
    borrowerRateBps: Math.round(parsed.data.taxaTotal * 100),
    minPlatformSpreadBps: parsed.data.minPlatformSpreadBps,
    calendarContextDate: parsed.data.calendarContextDate,
    state: parsed.data.state,
    city: parsed.data.city,
    status: parsed.data.status,
    geo: parsed.data.geo,
  });

  res.status(201).json({ quote });
});

// GET /api/loans/:id/fractions — frações contábeis unificadas (taxa credor vs tomador e spread)
router.get("/:id/fractions", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const id = req.params["id"] as string;

  if (!hasDatabase) {
    const borrower = memoryStore.borrowerProfiles.find((b) => b.userId === userId);
    const loan = memoryStore.loans.find((l) => l.id === id);
    if (!loan || !borrower || loan.borrowerId !== borrower.id) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    const fractions = memoryStore.fractions.filter((f) => f.loanId === loan.id);
    res.json({ loanId: loan.id, fractions });
    return;
  }

  const [borrower] = await db
    .select({ id: borrowerProfilesTable.id })
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);
  if (!borrower) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const [loan] = await db
    .select({ id: loansTable.id })
    .from(loansTable)
    .where(and(eq(loansTable.id, id), eq(loansTable.borrowerId, borrower.id)))
    .limit(1);
  if (!loan) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const fractions = await db
    .select()
    .from(fractionsTable)
    .where(eq(fractionsTable.loanId, loan.id));

  res.json({ loanId: loan.id, fractions });
});

// GET /api/loans/:id — detalhe de um empréstimo com suas parcelas
router.get("/:id", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const id = req.params["id"] as string;

  if (!hasDatabase) {
    const borrower = memoryStore.borrowerProfiles.find((b) => b.userId === userId);
    if (!borrower) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    const loan = memoryStore.loans.find((l) => l.id === id && l.borrowerId === borrower.id);
    if (!loan) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    const installments = memoryStore.loanInstallments
      .filter((i) => i.loanId === loan.id)
      .sort((a, b) => a.installmentNumber - b.installmentNumber);
    const installmentsPaid = installments.filter((i) => i.status === "paid").length;
    const fundedAmountCents = memoryStore.positions
      .filter((p) => p.loanId === loan.id)
      .reduce((s, p) => s + p.originalPrincipalCents, 0);
    const lendersCount = memoryStore.offers.filter(
      (o) => o.loanId === loan.id && o.status === "accepted",
    ).length;
    const loanEvents = memoryStore.loanEvents.filter((e) => e.loanId === loan.id);
    const findEventIso = (type: string) =>
      loanEvents.find((e) => e.eventType === type)?.occurredAt.toISOString() ?? null;
    res.json({
      loan: {
        ...loan,
        installmentsPaid,
        fundedAmountCents,
        lendersCount,
        fundingStartedAt: findEventIso("loan_funding_started"),
        fundingCompletedAt: findEventIso("loan_funded"),
        settledAt: findEventIso("loan_settled"),
      },
      installments,
    });
    return;
  }

  const [borrower] = await db
    .select({ id: borrowerProfilesTable.id })
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);

  if (!borrower) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const [loan] = await db
    .select()
    .from(loansTable)
    .where(and(eq(loansTable.id, id), eq(loansTable.borrowerId, borrower.id)))
    .limit(1);

  if (!loan) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const [paidResult, filledOrders, lendersResult, installments, milestoneEvents] =
    await Promise.all([
      db
        .select({ count: count() })
        .from(loanInstallmentsTable)
        .where(
          and(
            eq(loanInstallmentsTable.loanId, loan.id),
            eq(loanInstallmentsTable.status, "paid"),
          ),
        ),
      db
        .select({ amountCents: positionsTable.originalPrincipalCents })
        .from(positionsTable)
        .where(eq(positionsTable.loanId, loan.id)),
      db
        .select({ count: count() })
        .from(fundingOrderOffersTable)
        .where(
          and(
            eq(fundingOrderOffersTable.loanId, loan.id),
            eq(fundingOrderOffersTable.status, "accepted"),
          ),
        ),
      db
        .select()
        .from(loanInstallmentsTable)
        .where(eq(loanInstallmentsTable.loanId, loan.id))
        .orderBy(loanInstallmentsTable.installmentNumber),
      db
        .select({
          eventType: loanEventsTable.eventType,
          occurredAt: loanEventsTable.occurredAt,
        })
        .from(loanEventsTable)
        .where(
          and(
            eq(loanEventsTable.loanId, loan.id),
            inArray(loanEventsTable.eventType, [
              "loan_funding_started",
              "loan_funded",
              "loan_settled",
            ]),
          ),
        ),
    ]);

  const findMilestoneIso = (type: string) =>
    milestoneEvents.find((e) => e.eventType === type)?.occurredAt?.toISOString() ?? null;

  res.json({
    loan: {
      ...loan,
      installmentsPaid: Number(paidResult[0]?.count ?? 0),
      fundedAmountCents: filledOrders.reduce((s, o) => s + o.amountCents, 0),
      lendersCount: Number(lendersResult[0]?.count ?? 0),
      fundingStartedAt: findMilestoneIso("loan_funding_started"),
      fundingCompletedAt: findMilestoneIso("loan_funded"),
      settledAt: findMilestoneIso("loan_settled"),
    },
    installments,
  });
});

// PATCH /api/loans/:id/cancel — cancela uma solicitação em análise ou captação
router.patch("/:id/cancel", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const id = req.params["id"] as string;

  if (!hasDatabase) {
    const borrower = memoryStore.borrowerProfiles.find((b) => b.userId === userId);
    if (!borrower) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    const loan = memoryStore.loans.find((l) => l.id === id && l.borrowerId === borrower.id);
    if (!loan) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    if (loan.status !== "pending_review" && loan.status !== "funding") {
      res.status(422).json({ error: "Apenas solicitações em análise ou captação podem ser canceladas" });
      return;
    }
    loan.status = "cancelled";
    loan.updatedAt = new Date();
    borrower.usedCreditCents = Math.max(0, borrower.usedCreditCents - loan.amountCents);
    borrower.updatedAt = new Date();
    memoryStore.loanEvents.push({
      id: crypto.randomUUID(),
      loanId: loan.id,
      eventType: "loan_cancelled",
      actorId: userId,
      actorType: "user",
      occurredAt: new Date(),
    });
    await createNotification({
      userId,
      kind: "emprestimo",
      title: "Empréstimo cancelado",
      description: `A solicitação ${loan.contractId} foi cancelada e seu limite foi liberado.`,
      route: "/(tabs)",
    });
    res.json({ loan });
    return;
  }

  const [borrower] = await db
    .select({ id: borrowerProfilesTable.id })
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);

  if (!borrower) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const [loan] = await db
    .select()
    .from(loansTable)
    .where(and(eq(loansTable.id, id), eq(loansTable.borrowerId, borrower.id)))
    .limit(1);

  if (!loan) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  if (loan.status !== "pending_review" && loan.status !== "funding") {
    res.status(422).json({ error: "Apenas solicitações em análise ou captação podem ser canceladas" });
    return;
  }

  const updated = await db.transaction(async (tx) => {
    const [updatedLoan] = await tx
      .update(loansTable)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(loansTable.id, id))
      .returning();

    await tx
      .update(borrowerProfilesTable)
      .set({
        usedCreditCents: sql`GREATEST(0, ${borrowerProfilesTable.usedCreditCents} - ${loan.amountCents})`,
        updatedAt: new Date(),
      })
      .where(eq(borrowerProfilesTable.id, borrower.id));

    await tx.insert(loanEventsTable).values({
      loanId:    loan.id,
      eventType: "loan_cancelled",
      actorId:   userId,
      actorType: "user",
    });

    await createNotification(
      {
        userId,
        kind: "emprestimo",
        title: "Empréstimo cancelado",
        description: `A solicitação ${loan.contractId} foi cancelada e seu limite foi liberado.`,
        route: "/(tabs)",
      },
      tx,
    );

    return updatedLoan;
  });

  res.json({ loan: updated });
});

export default router;
