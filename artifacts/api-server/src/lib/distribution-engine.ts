/**
 * Motor de distribuição simples (para testes)
 */
import { eq, and, gt, inArray } from "drizzle-orm";
import {
  db,
  hasDatabase,
  loansTable,
  borrowerProfilesTable,
  investorProfilesTable,
  walletsTable,
  fundingOrderOffersTable,
  loanEventsTable,
  pushTokensTable,
} from "@workspace/db";
import * as sseManager from "./sse-manager.js";
import { sendExpoPush } from "./expo-push.js";
import { createNotification, formatCentsBRL } from "./notifications.js";
import { memoryStore } from "./memory-store.js";

export interface DistributionResult {
  loanId: string;
  offersCreated: number;
  totalOfferedCents: number;
  investors: Array<{ investorId: string; amountCents: number }>;
  message?: string;
}

export async function runDistribution(loanId: string): Promise<DistributionResult> {
  if (!hasDatabase) {
    const loan = memoryStore.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error(`Empréstimo ${loanId} não encontrado`);
    if (loan.status !== "pending_review" && loan.status !== "funding") {
      throw new Error(`Empréstimo ${loanId} não pode ser distribuído no status "${loan.status}"`);
    }

    if (loan.status === "pending_review") {
      loan.status = "funding";
      loan.updatedAt = new Date();
      memoryStore.loanEvents.push(
        {
          id: crypto.randomUUID(),
          loanId,
          eventType: "loan_approved",
          actorType: "system",
          payload: { engine: "simple-distribution-v1", auto: true },
          occurredAt: new Date(),
        },
        {
          id: crypto.randomUUID(),
          loanId,
          eventType: "loan_funding_started",
          actorType: "system",
          payload: { engine: "simple-distribution-v1" },
          occurredAt: new Date(),
        },
      );
      const borrower = memoryStore.borrowerProfiles.find((b) => b.id === loan.borrowerId);
      if (borrower) {
        await createNotification({
          userId: borrower.userId,
          kind: "emprestimo",
          title: "Empréstimo em captação",
          description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(loan.amountCents)} foi aprovado e entrou em captação.`,
          route: `/emprestimo-detalhe?id=${loan.id}`,
        });
      }
    }

    const investors = memoryStore.investorProfiles
      .filter((inv) => inv.status === "active")
      .map((inv) => {
        const w = memoryStore.wallets.find((wal) => wal.userId === inv.userId && wal.type === "main");
        return w && w.balanceCents > 0 ? { investorId: inv.id, userId: inv.userId, balanceCents: w.balanceCents } : null;
      })
      .filter((x): x is { investorId: string; userId: string; balanceCents: number } => x !== null);

    if (investors.length === 0) {
      return {
        loanId,
        offersCreated: 0,
        totalOfferedCents: 0,
        investors: [],
        message: "Nenhum credor ativo com saldo encontrado",
      };
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const createdOffers = investors
      .map((inv) => {
        const maxAmountCents = Math.min(Math.floor(inv.balanceCents * 0.2), loan.amountCents);
        const minAmountCents = Math.min(
          Math.max(1_000, Math.round((maxAmountCents * 0.25) / 100) * 100),
          maxAmountCents,
        );
        return {
          id: crypto.randomUUID(),
          loanId,
          investorId: inv.investorId,
          minAmountCents,
          maxAmountCents,
          acceptedAmountCents: null,
          ratePct: loan.interestRatePct,
          status: "pending" as const,
          sentAt: now,
          expiresAt,
          respondedAt: null,
          pushDismissedAt: null,
          escalationRound: 1,
          createdAt: now,
        };
      })
      .filter((o) => o.maxAmountCents > 0);

    memoryStore.offers.push(...createdOffers);
    const investorUserById = new Map(investors.map((i) => [i.investorId, i.userId]));
    for (const offer of createdOffers) {
      const investorUserId = investorUserById.get(offer.investorId);
      if (investorUserId) {
        await createNotification({
          userId: investorUserId,
          kind: "oferta",
          title: "Nova oferta de investimento",
          description: `Oferta de até R$ ${formatCentsBRL(offer.maxAmountCents)} no contrato ${loan.contractId} a ${(offer.ratePct / 100).toFixed(2).replace(".", ",")}%.`,
          route: `/oferta-detalhe?id=${offer.id}`,
        });
      }
      sseManager.emit(offer.investorId, "offer_created", {
        offerId: offer.id,
        loanContractId: loan.contractId,
        maxAmountCents: offer.maxAmountCents,
        minAmountCents: offer.minAmountCents,
        ratePct: offer.ratePct,
      });
    }

    const totalOfferedCents = createdOffers.reduce((s, o) => s + o.maxAmountCents, 0);
    return {
      loanId,
      offersCreated: createdOffers.length,
      totalOfferedCents,
      investors: createdOffers.map((o) => ({ investorId: o.investorId, amountCents: o.maxAmountCents })),
    };
  }

  // ── 1. Carrega o empréstimo ───────────────────────────────────────────────
  const [loan] = await db
    .select()
    .from(loansTable)
    .where(eq(loansTable.id, loanId))
    .limit(1);

  if (!loan) throw new Error(`Empréstimo ${loanId} não encontrado`);

  if (loan.status !== "pending_review" && loan.status !== "funding") {
    throw new Error(
      `Empréstimo ${loanId} não pode ser distribuído no status "${loan.status}"`,
    );
  }

  // ── 2. Aprova e move para captação ───────────────────────────────────────
  if (loan.status === "pending_review") {
    await db
      .update(loansTable)
      .set({ status: "funding", updatedAt: new Date() })
      .where(eq(loansTable.id, loanId));

    await db.insert(loanEventsTable).values([
      {
        loanId,
        eventType: "loan_approved",
        actorType: "system",
        payload: { engine: "simple-distribution-v1", auto: true },
      },
      {
        loanId,
        eventType: "loan_funding_started",
        actorType: "system",
        payload: { engine: "simple-distribution-v1" },
      },
    ]);

    const [borrower] = await db
      .select({ userId: borrowerProfilesTable.userId })
      .from(borrowerProfilesTable)
      .where(eq(borrowerProfilesTable.id, loan.borrowerId))
      .limit(1);

    if (borrower) {
      await createNotification({
        userId: borrower.userId,
        kind: "emprestimo",
        title: "Empréstimo em captação",
        description: `Seu pedido ${loan.contractId} de R$ ${formatCentsBRL(loan.amountCents)} foi aprovado e entrou em captação.`,
        route: `/emprestimo-detalhe?id=${loan.id}`,
      });
    }
  }

  // ── 3. Lista todos os credores ativos com saldo > 0 ──────────────────────
  const investors = await db
    .select({
      investorId: investorProfilesTable.id,
      userId: investorProfilesTable.userId,
      balanceCents: walletsTable.balanceCents,
    })
    .from(investorProfilesTable)
    .innerJoin(
      walletsTable,
      and(
        eq(walletsTable.userId, investorProfilesTable.userId),
        eq(walletsTable.type, "main"),
        gt(walletsTable.balanceCents, 0),
      ),
    )
    .where(eq(investorProfilesTable.status, "active"));

  if (investors.length === 0) {
    return {
      loanId,
      offersCreated: 0,
      totalOfferedCents: 0,
      investors: [],
      message: "Nenhum credor ativo com saldo encontrado",
    };
  }

  // ── 4. Monta as ofertas: 20% do saldo de cada credor ────────────────────
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000); // 48 horas

  const offers = investors
    .map((inv) => {
      const maxAmountCents = Math.min(
        Math.floor(inv.balanceCents * 0.2),
        loan.amountCents,
      );
      const minAmountCents = Math.min(
        Math.max(1_000, Math.round(maxAmountCents * 0.25 / 100) * 100),
        maxAmountCents,
      );
      return {
        loanId,
        investorId: inv.investorId,
        maxAmountCents,
        minAmountCents,
        ratePct: loan.interestRatePct,
        status: "pending" as const,
        sentAt: now,
        expiresAt,
        escalationRound: 1,
      };
    })
    .filter((o) => o.maxAmountCents > 0);

  if (offers.length === 0) {
    return {
      loanId,
      offersCreated: 0,
      totalOfferedCents: 0,
      investors: [],
      message: "Saldos insuficientes para gerar ofertas (20% < 1 centavo)",
    };
  }

  // ── 5. Persiste as ofertas em batch (returning para obter os IDs) ────────
  const insertedOffers = await db
    .insert(fundingOrderOffersTable)
    .values(offers)
    .returning();

  const totalOfferedCents = insertedOffers.reduce((s, o) => s + o.maxAmountCents, 0);

  // ── 6. Notifica os credores em tempo real ─────────────────────────────────
  const offlineInvestorIds: string[] = [];
  const investorUserById = new Map(investors.map((i) => [i.investorId, i.userId]));

  for (const offer of insertedOffers) {
    const investorUserId = investorUserById.get(offer.investorId);
    if (investorUserId) {
      await createNotification({
        userId: investorUserId,
        kind: "oferta",
        title: "Nova oferta de investimento",
        description: `Oferta de até R$ ${formatCentsBRL(offer.maxAmountCents)} no contrato ${loan.contractId} a ${(offer.ratePct / 100).toFixed(2).replace(".", ",")}%.`,
        route: `/oferta-detalhe?id=${offer.id}`,
      });
    }
    const delivered = sseManager.emit(offer.investorId, "offer_created", {
      offerId:        offer.id,
      loanContractId: loan.contractId,
      maxAmountCents: offer.maxAmountCents,
      minAmountCents: offer.minAmountCents,
      ratePct:        offer.ratePct,
    });
    if (!delivered) offlineInvestorIds.push(offer.investorId);
  }

  if (offlineInvestorIds.length > 0) {
    const tokenRows = await db
      .select({ investorId: pushTokensTable.investorId, token: pushTokensTable.token })
      .from(pushTokensTable)
      .where(inArray(pushTokensTable.investorId, offlineInvestorIds));

    if (tokenRows.length > 0) {
      const offerByInvestor = new Map(insertedOffers.map((o) => [o.investorId, o]));
      await sendExpoPush(
        tokenRows.map(({ investorId, token }) => {
          const o = offerByInvestor.get(investorId)!;
          const valorR = (o.maxAmountCents / 100).toFixed(2).replace(".", ",");
          const taxaPct = (o.ratePct / 100).toFixed(2).replace(".", ",");
          return {
            to: token,
            title: "Nova oferta de investimento 💰",
            body: `R$ ${valorR} a ${taxaPct}% ao mês — toque para ver`,
            data: { type: "offer", offerId: o.id, route: `/oferta-detalhe?id=${o.id}` },
            sound: "default" as const,
            channelId: "offers",
          };
        }),
      );
    }
  }

  await db.insert(loanEventsTable).values({
    loanId,
    eventType: "note_added",
    actorType: "system",
    payload: {
      note: `Motor de distribuição criou ${offers.length} oferta(s) — total ofertado: R$ ${(totalOfferedCents / 100).toFixed(2)}`,
      engine: "simple-distribution-v1",
      offersCount: offers.length,
      totalOfferedCents,
    },
  });

  return {
    loanId,
    offersCreated: offers.length,
    totalOfferedCents,
    investors: offers.map((o) => ({
      investorId: o.investorId,
      amountCents: o.maxAmountCents,
    })),
  };
}
