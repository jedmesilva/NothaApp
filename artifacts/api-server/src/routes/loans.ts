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
} from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { z } from "zod";
import { runDistribution } from "../lib/distribution-engine.js";
import { createNotification, formatCentsBRL } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const createLoanSchema = z.object({
  amountCents:  z.number().int().min(1000),
  cicloKey:     z.enum(["diario", "semanal", "mensal"]),
  numPeriodos:  z.number().int().min(1),
  prazoDias:    z.number().int().min(1),
  taxaTotal:    z.number().min(0),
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

  const { amountCents, cicloKey, numPeriodos, prazoDias, taxaTotal } = parsed.data;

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
      interestRatePct: Math.round(taxaTotal * 100),
      termDays: prazoDias,
      cycle: cicloKey,
      installmentsTotal: numPeriodos,
      status: "pending_review" as const,
      contractId: `EMP-${year}-${suffix}`,
      grantedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    memoryStore.loans.push(loan);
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
          interestRatePct:   Math.round(taxaTotal * 100),
          termDays:          prazoDias,
          cycle:             cicloKey,
          installmentsTotal: numPeriodos,
          status:            "pending_review",
          contractId,
        })
        .returning();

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
