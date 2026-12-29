import { Router } from "express";
import { eq, and, inArray, sql, lt, ne } from "drizzle-orm";
import type { PositionStatus } from "@workspace/db";
import {
  db,
  hasDatabase,
  investorProfilesTable,
  positionsTable,
  loansTable,
  loanInstallmentsTable,
  loanEventsTable,
  fundingOrderOffersTable,
  pushTokensTable,
  installmentPaymentDistributionsTable,
} from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import * as sseManager from "../lib/sse-manager.js";
import { createNotification, formatCentsBRL } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

/** Resolve investorProfile.id a partir do userId autenticado. */
async function getInvestorId(userId: string): Promise<string | null> {
  if (!hasDatabase) {
    return memoryStore.investorProfiles.find((p) => p.userId === userId)?.id ?? null;
  }
  const [profile] = await db
    .select({ id: investorProfilesTable.id })
    .from(investorProfilesTable)
    .where(eq(investorProfilesTable.userId, userId))
    .limit(1);
  return profile?.id ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/investor/positions
//
// Retorna:
//   summary   — totais consolidados de todas as posições do investidor
//   positions — lista com detalhes do loan + próxima/última parcela
// ─────────────────────────────────────────────────────────────────────────────
router.get("/positions", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.json({ summary: emptySummary(), positions: [] });
    return;
  }

  if (!hasDatabase) {
    const investorPositions = memoryStore.positions.filter((p) => p.investorId === investorId);
    if (investorPositions.length === 0) {
      res.json({ summary: emptySummary(), positions: [] });
      return;
    }

    const positions = investorPositions
      .map((position) => {
        const loan = memoryStore.loans.find((l) => l.id === position.loanId);
        if (!loan) return null;

        const installments = memoryStore.loanInstallments.filter((i) => i.loanId === loan.id);
        const pending = installments
          .filter((i) => i.status === "pending")
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        const overdue = installments
          .filter((i) => i.status === "overdue")
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        const all = [...installments].sort((a, b) => a.installmentNumber - b.installmentNumber);

        const fundedAmountCents = memoryStore.positions
          .filter(
            (p) =>
              p.loanId === loan.id &&
              (p.status === "reserved" || p.status === "active"),
          )
          .reduce((sum, p) => sum + p.principalBalanceCents, 0);

        const findEventIso = (type: string) =>
          memoryStore.loanEvents
            .find((e) => e.loanId === loan.id && e.eventType === type)
            ?.occurredAt.toISOString() ?? null;

        return {
          ...position,
          loan: {
            id: loan.id,
            contractId: loan.contractId,
            amountCents: loan.amountCents,
            cycle: loan.cycle,
            installmentsTotal: loan.installmentsTotal,
            termDays: loan.termDays,
            status: loan.status,
            grantedAt: loan.grantedAt,
            createdAt: loan.createdAt,
            fundedAmountCents,
            fundingStartedAt: findEventIso("loan_funding_started"),
            fundingCompletedAt: findEventIso("loan_funded"),
            settledAt: findEventIso("loan_settled"),
          },
          installments: all,
          nextInstallment: pending[0] ?? null,
          lastInstallment: all[all.length - 1] ?? null,
          hasOverdue: overdue.length > 0,
          earliestOverdue: overdue[0] ?? null,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    const summary = {
      principalBalanceCents: positions.reduce((s, p) => s + p.principalBalanceCents, 0),
      originalPrincipalCents: positions.reduce((s, p) => s + p.originalPrincipalCents, 0),
      totalReturnedCents: positions.reduce((s, p) => s + p.totalReturnedCents, 0),
      activeCount: positions.filter((p) => p.status === "active").length,
      hasAnyOverdue: positions.some((p) => p.hasOverdue),
    };

    res.json({ summary, positions });
    return;
  }

  // Todas as posições do investidor (join direto com loans)
  const rows = await db
    .select({
      position: positionsTable,
      loan: {
        id:                loansTable.id,
        contractId:        loansTable.contractId,
        amountCents:       loansTable.amountCents,
        cycle:             loansTable.cycle,
        installmentsTotal: loansTable.installmentsTotal,
        termDays:          loansTable.termDays,
        status:            loansTable.status,
        grantedAt:         loansTable.grantedAt,
        createdAt:         loansTable.createdAt,
      },
    })
    .from(positionsTable)
    .innerJoin(loansTable, eq(positionsTable.loanId, loansTable.id))
    .where(eq(positionsTable.investorId, investorId));

  if (rows.length === 0) {
    res.json({ summary: emptySummary(), positions: [] });
    return;
  }

  // Busca todas as parcelas dos loans envolvidos de uma só vez
  const loanIds = [...new Set(rows.map((r) => r.loan.id))];
  const allInstallments = await db
    .select()
    .from(loanInstallmentsTable)
    .where(inArray(loanInstallmentsTable.loanId, loanIds));

  // Agrupa parcelas por loanId
  const installmentsByLoan = new Map<string, typeof allInstallments>();
  for (const inst of allInstallments) {
    if (!installmentsByLoan.has(inst.loanId)) installmentsByLoan.set(inst.loanId, []);
    installmentsByLoan.get(inst.loanId)!.push(inst);
  }

  // Total captado por empréstimo — soma das positions em reserved ou active
  const fundedRows = await db
    .select({
      loanId: positionsTable.loanId,
      fundedCents: sql<number>`COALESCE(SUM(${positionsTable.principalBalanceCents}), 0)`,
    })
    .from(positionsTable)
    .where(
      and(
        inArray(positionsTable.loanId, loanIds),
        inArray(positionsTable.status, ["reserved", "active"] as PositionStatus[]),
      ),
    )
    .groupBy(positionsTable.loanId);

  const fundedByLoan = new Map(
    fundedRows.map((r) => [r.loanId, Number(r.fundedCents)]),
  );

  // Timestamps reais dos marcos de empréstimo
  const milestoneEventRows = await db
    .select({
      loanId:      loanEventsTable.loanId,
      eventType:   loanEventsTable.eventType,
      occurredAt:  loanEventsTable.occurredAt,
    })
    .from(loanEventsTable)
    .where(
      and(
        inArray(loanEventsTable.loanId, loanIds),
        inArray(loanEventsTable.eventType, [
          "loan_funding_started",
          "loan_funded",
          "loan_settled",
        ]),
      ),
    );

  const fundingStartedByLoan = new Map<string, string>();
  const fundingCompletedByLoan = new Map<string, string>();
  const settledByLoan = new Map<string, string>();
  for (const r of milestoneEventRows) {
    const iso = r.occurredAt.toISOString();
    if (r.eventType === "loan_funding_started") fundingStartedByLoan.set(r.loanId, iso);
    else if (r.eventType === "loan_funded") fundingCompletedByLoan.set(r.loanId, iso);
    else if (r.eventType === "loan_settled") settledByLoan.set(r.loanId, iso);
  }

  // Monta resultado por posição
  const positions = rows.map(({ position, loan }) => {
    const installments = installmentsByLoan.get(loan.id) ?? [];

    const pending = installments
      .filter((i) => i.status === "pending")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const overdue = installments
      .filter((i) => i.status === "overdue")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const all = [...installments].sort((a, b) =>
      a.installmentNumber - b.installmentNumber,
    );

    const nextInstallment = pending[0] ?? null;
    const lastInstallment = all[all.length - 1] ?? null;
    const hasOverdue = overdue.length > 0;
    const earliestOverdue = overdue[0] ?? null;

    return {
      ...position,
      loan: {
        ...loan,
        fundedAmountCents:  fundedByLoan.get(loan.id) ?? 0,
        fundingStartedAt:   fundingStartedByLoan.get(loan.id) ?? null,
        fundingCompletedAt: fundingCompletedByLoan.get(loan.id) ?? null,
        settledAt:          settledByLoan.get(loan.id) ?? null,
      },
      installments: all,
      nextInstallment,
      lastInstallment,
      hasOverdue,
      earliestOverdue,
    };
  });

  // Resumo consolidado (soma de todas as posições)
  const summary = {
    principalBalanceCents: positions.reduce(
      (s, p) => s + p.principalBalanceCents, 0,
    ),
    originalPrincipalCents: positions.reduce(
      (s, p) => s + p.originalPrincipalCents, 0,
    ),
    totalReturnedCents: positions.reduce(
      (s, p) => s + p.totalReturnedCents, 0,
    ),
    activeCount: positions.filter((p) => p.status === "active").length,
    hasAnyOverdue: positions.some((p) => p.hasOverdue),
  };

  res.json({ summary, positions });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/investor/offers
//
// Retorna as funding_order_offers com status "pending" ainda não expiradas,
// com detalhes do loan e do total já captado.
// ─────────────────────────────────────────────────────────────────────────────
router.get("/offers", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.json({ offers: [] });
    return;
  }

  const now = new Date();

  if (!hasDatabase) {
    const offerRows = memoryStore.offers.filter(
      (o) =>
        o.investorId === investorId &&
        o.status === "pending" &&
        o.expiresAt > now,
    );

    const offers = offerRows
      .map((offer) => {
        const loan = memoryStore.loans.find((l) => l.id === offer.loanId);
        if (!loan) return null;

        const fundedAmountCents = memoryStore.positions
          .filter(
            (p) =>
              p.loanId === loan.id &&
              (p.status === "reserved" || p.status === "active"),
          )
          .reduce((sum, p) => sum + p.principalBalanceCents, 0);

        const fundingStartedAt =
          memoryStore.loanEvents
            .find((e) => e.loanId === loan.id && e.eventType === "loan_funding_started")
            ?.occurredAt.toISOString() ?? null;

        return {
          ...offer,
          loan: {
            id: loan.id,
            contractId: loan.contractId,
            amountCents: loan.amountCents,
            cycle: loan.cycle,
            installmentsTotal: loan.installmentsTotal,
            termDays: loan.termDays,
            status: loan.status,
            createdAt: loan.createdAt,
            fundedAmountCents,
            fundingStartedAt,
          },
        };
      })
      .filter((o): o is NonNullable<typeof o> => o !== null);

    res.json({ offers });
    return;
  }

  // Ofertas pendentes não expiradas
  const offerRows = await db
    .select({
      offer: fundingOrderOffersTable,
      loan: {
        id:                loansTable.id,
        contractId:        loansTable.contractId,
        amountCents:       loansTable.amountCents,
        cycle:             loansTable.cycle,
        installmentsTotal: loansTable.installmentsTotal,
        termDays:          loansTable.termDays,
        status:            loansTable.status,
        createdAt:         loansTable.createdAt,
      },
    })
    .from(fundingOrderOffersTable)
    .innerJoin(loansTable, eq(fundingOrderOffersTable.loanId, loansTable.id))
    .where(
      and(
        eq(fundingOrderOffersTable.investorId, investorId),
        eq(fundingOrderOffersTable.status, "pending"),
        lt(sql`now()`, fundingOrderOffersTable.expiresAt),
      ),
    );

  if (offerRows.length === 0) {
    res.json({ offers: [] });
    return;
  }

  // Para cada loan, calcula quanto já foi captado via positions (reserved + active)
  const loanIds = [...new Set(offerRows.map((r) => r.loan.id))];
  const fundedRows = await db
    .select({
      loanId: positionsTable.loanId,
      fundedCents: sql<number>`COALESCE(SUM(${positionsTable.principalBalanceCents}), 0)`,
    })
    .from(positionsTable)
    .where(
      and(
        inArray(positionsTable.loanId, loanIds),
        inArray(positionsTable.status, ["reserved", "active"] as PositionStatus[]),
      ),
    )
    .groupBy(positionsTable.loanId);

  const fundedByLoan = new Map(
    fundedRows.map((r) => [r.loanId, Number(r.fundedCents)]),
  );

  // Timestamp real de início de captação por empréstimo
  const fundingEventRowsOffers = await db
    .select({
      loanId:     loanEventsTable.loanId,
      occurredAt: loanEventsTable.occurredAt,
    })
    .from(loanEventsTable)
    .where(
      and(
        inArray(loanEventsTable.loanId, loanIds),
        eq(loanEventsTable.eventType, "loan_funding_started"),
      ),
    );

  const fundingStartedByLoanOffers = new Map(
    fundingEventRowsOffers.map((r) => [r.loanId, r.occurredAt.toISOString()]),
  );

  const offers = offerRows.map(({ offer, loan }) => ({
    ...offer,
    loan: {
      ...loan,
      fundedAmountCents: fundedByLoan.get(loan.id) ?? 0,
      fundingStartedAt:  fundingStartedByLoanOffers.get(loan.id) ?? null,
    },
  }));

  res.json({ offers });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/investor/offers/:id/respond
//
// Aceita ou recusa uma oferta pendente.
// body: { action: "accepted" | "rejected", amountCents?: number }
//
// No aceite, o credor pode informar qualquer valor dentro de
// [minAmountCents, maxAmountCents]. Esse valor é gravado em
// acceptedAmountCents na oferta e define o tamanho da position criada.
//
// A position nasce com status "reserved" (saldo bloqueado na wallet,
// aguardando fechamento da captação do loan). O fechamento da captação
// transiciona reserved → active — não cria nada novo.
// ─────────────────────────────────────────────────────────────────────────────
router.post("/offers/:id/respond", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const { id }     = req.params as { id: string };
  const { action, amountCents } = req.body as { action: string; amountCents?: number };

  if (action !== "accepted" && action !== "rejected" && action !== "push_dismissed") {
    res.status(400).json({ error: "action must be 'accepted', 'rejected' or 'push_dismissed'" });
    return;
  }

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  if (!hasDatabase) {
    const offer = memoryStore.offers.find(
      (o) => o.id === id && o.investorId === investorId && o.status === "pending",
    );
    if (!offer) {
      res.status(404).json({ error: "Oferta não encontrada ou já respondida" });
      return;
    }

    if (action === "push_dismissed") {
      offer.pushDismissedAt = new Date();
      res.json({ ok: true, status: "pending" });
      return;
    }

    const acceptedAmountCents =
      action === "accepted" && amountCents != null
        ? Math.min(Math.max(amountCents, offer.minAmountCents), offer.maxAmountCents)
        : offer.maxAmountCents;

    offer.status = action as "accepted" | "rejected";
    offer.respondedAt = new Date();
    offer.acceptedAmountCents = action === "accepted" ? acceptedAmountCents : null;

    if (action === "accepted") {
      const positionId = crypto.randomUUID();
      memoryStore.positions.push({
        id: positionId,
        fundingOrderOfferId: offer.id,
        parentPositionId: null,
        loanId: offer.loanId,
        investorId: offer.investorId,
        principalBalanceCents: acceptedAmountCents,
        originalPrincipalCents: acceptedAmountCents,
        totalReturnedCents: 0,
        ratePct: offer.ratePct,
        walletTransactionId: null,
        status: "reserved",
        createdAt: new Date(),
      });

      const loan = memoryStore.loans.find((l) => l.id === offer.loanId);
      await createNotification({
        userId,
        kind: "oferta",
        title: "Investimento reservado",
        description: `Sua participação de R$ ${formatCentsBRL(acceptedAmountCents)}${loan ? ` em ${loan.contractId}` : ""} foi confirmada.`,
        route: `/ativo-detalhe?id=${positionId}`,
      });
    }

    res.json({ ok: true, status: action });
    return;
  }

  const [offer] = await db
    .select()
    .from(fundingOrderOffersTable)
    .where(
      and(
        eq(fundingOrderOffersTable.id, id),
        eq(fundingOrderOffersTable.investorId, investorId),
        eq(fundingOrderOffersTable.status, "pending"),
      ),
    );

  if (!offer) {
    res.status(404).json({ error: "Oferta não encontrada ou já respondida" });
    return;
  }

  // ── push_dismissed: registra rejeição do push card sem alterar status ──────
  // A oferta permanece "pending" e continua visível na lista. Apenas o overlay
  // não é re-exibido (o cliente filtra por pushDismissedAt).
  if (action === "push_dismissed") {
    await db
      .update(fundingOrderOffersTable)
      .set({ pushDismissedAt: new Date() })
      .where(eq(fundingOrderOffersTable.id, id));
    res.json({ ok: true, status: "pending" });
    return;
  }

  // Valor aceito: dentro de [minAmountCents, maxAmountCents]; default = maxAmountCents
  const acceptedAmountCents = (action === "accepted" && amountCents != null)
    ? Math.min(Math.max(amountCents, offer.minAmountCents), offer.maxAmountCents)
    : offer.maxAmountCents;

  await db
    .update(fundingOrderOffersTable)
    .set({
      status:              action as "accepted" | "rejected",
      respondedAt:         new Date(),
      acceptedAmountCents: action === "accepted" ? acceptedAmountCents : null,
    })
    .where(eq(fundingOrderOffersTable.id, id));

  // Ao aceitar: cria uma position individual com status "reserved".
  // Múltiplas posições por (investorId, loanId) são esperadas e corretas —
  // sem upsert, sem consolidação.
  if (action === "accepted") {
    const [createdPosition] = await db
      .insert(positionsTable)
      .values({
        fundingOrderOfferId:    offer.id,
        loanId:                 offer.loanId,
        investorId:             offer.investorId,
        principalBalanceCents:  acceptedAmountCents,
        originalPrincipalCents: acceptedAmountCents,
        totalReturnedCents:     0,
        ratePct:                offer.ratePct,
        status:                 "reserved",
      })
      .returning({ id: positionsTable.id });

    const [loan] = await db
      .select({ contractId: loansTable.contractId })
      .from(loansTable)
      .where(eq(loansTable.id, offer.loanId))
      .limit(1);

    await createNotification({
      userId,
      kind: "oferta",
      title: "Investimento reservado",
      description: `Sua participação de R$ ${formatCentsBRL(acceptedAmountCents)}${loan ? ` em ${loan.contractId}` : ""} foi confirmada.`,
      route: `/ativo-detalhe?id=${createdPosition.id}`,
    });
  }

  res.json({ ok: true, status: action });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/investor/events
//
// SSE — conexão persistente. O servidor empurra eventos em tempo real:
//   event: offer_created  → nova oferta criada pelo motor de distribuição
//   event: connected      → confirmação inicial de conexão
//   ": ping"              → heartbeat a cada 25 s (evita timeout do proxy)
//
// O cliente invalida o cache de ofertas ao receber "offer_created" e faz
// um refetch imediato — sem polling desnecessário.
// ─────────────────────────────────────────────────────────────────────────────
router.get("/events", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  // Cabeçalhos SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // desativa buffer do nginx/proxy
  res.flushHeaders();

  // Registra conexão no manager
  sseManager.addConnection(investorId, res);

  // Confirmação inicial
  res.write("event: connected\ndata: {}\n\n");

  // Heartbeat a cada 25 s para não deixar a conexão morrer no proxy
  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(heartbeat);
    }
  }, 25_000);

  // Limpa ao desconectar
  req.on("close", () => {
    clearInterval(heartbeat);
    sseManager.removeConnection(investorId, res);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/investor/push-token
//
// Registra (ou atualiza) o Expo Push Token do dispositivo do credor.
// body: { token: "ExponentPushToken[xxx]" }
// ─────────────────────────────────────────────────────────────────────────────
router.post("/push-token", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const { token } = req.body as { token?: string };

  if (!token || !token.startsWith("ExponentPushToken[")) {
    res.status(400).json({ error: "Token Expo inválido" });
    return;
  }

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.status(404).json({ error: "Investor not found" });
    return;
  }

  if (!hasDatabase) {
    const existing = memoryStore.pushTokens.find((t) => t.token === token);
    if (existing) {
      existing.investorId = investorId;
      existing.updatedAt = new Date();
    } else {
      memoryStore.pushTokens.push({
        id: crypto.randomUUID(),
        investorId,
        token,
        updatedAt: new Date(),
      });
    }
    res.json({ ok: true });
    return;
  }

  // Upsert: um token pode mudar de investidor (troca de conta no mesmo device)
  await db
    .insert(pushTokensTable)
    .values({ id: crypto.randomUUID(), investorId, token })
    .onConflictDoUpdate({
      target: pushTokensTable.token,
      set: { investorId, updatedAt: new Date() },
    });

  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/investor/cashflows?start=YYYY-MM-DD&end=YYYY-MM-DD
//
// Retorna os fluxos de caixa do investidor no período, prontos para XIRR:
//   aporte   — capital comprometido (negativo)
//   parcela  — distribuição recebida (positivo), com decomposição juros/principal
//   residual — saldo devedor ainda em aberto ao fim do período (positivo)
// ─────────────────────────────────────────────────────────────────────────────
router.get("/cashflows", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const { start, end } = req.query as { start?: string; end?: string };

  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    res.status(400).json({ error: "Parâmetros start e end obrigatórios (YYYY-MM-DD)" });
    return;
  }

  const startDate = new Date(start + "T00:00:00.000Z");
  const endDate   = new Date(end   + "T23:59:59.999Z");

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || endDate <= startDate) {
    res.status(400).json({ error: "Intervalo de datas inválido" });
    return;
  }

  const investorId = await getInvestorId(userId);
  if (!investorId) {
    res.json({ cashflows: [] });
    return;
  }

  type CashflowPos = {
    id: string;
    originalPrincipalCents: number;
    principalBalanceCents: number;
    createdAt: Date;
  };
  type CashflowDist = {
    positionId: string;
    amountCents: number;
    interestCents: number;
    principalCents: number;
    distributedAt: Date;
  };

  let positions: CashflowPos[];
  let allDists: CashflowDist[];

  if (!hasDatabase) {
    positions = memoryStore.positions
      .filter((p) => p.investorId === investorId && p.status !== "cancelled")
      .map((p) => ({
        id: p.id,
        originalPrincipalCents: p.originalPrincipalCents,
        principalBalanceCents: p.principalBalanceCents,
        createdAt: p.createdAt,
      }));

    if (positions.length === 0) {
      res.json({ cashflows: [] });
      return;
    }

    const posIds = new Set(positions.map((p) => p.id));
    allDists = memoryStore.distributions.filter((d) => posIds.has(d.positionId));
  } else {
    // Todas as posições não-canceladas do investidor
    positions = await db
      .select({
        id:                     positionsTable.id,
        originalPrincipalCents: positionsTable.originalPrincipalCents,
        principalBalanceCents:  positionsTable.principalBalanceCents,
        createdAt:              positionsTable.createdAt,
      })
      .from(positionsTable)
      .where(
        and(
          eq(positionsTable.investorId, investorId),
          ne(positionsTable.status, "cancelled" as PositionStatus),
        ),
      );

    if (positions.length === 0) {
      res.json({ cashflows: [] });
      return;
    }

    const positionIds = positions.map((p) => p.id);

    // Todas as distribuições do investidor — necessário para reconstruir saldo em qualquer data
    allDists = await db
      .select({
        positionId:    installmentPaymentDistributionsTable.positionId,
        amountCents:   installmentPaymentDistributionsTable.amountCents,
        interestCents: installmentPaymentDistributionsTable.interestCents,
        principalCents:installmentPaymentDistributionsTable.principalCents,
        distributedAt: installmentPaymentDistributionsTable.distributedAt,
      })
      .from(installmentPaymentDistributionsTable)
      .where(inArray(installmentPaymentDistributionsTable.positionId, positionIds));
  }

  // Agrupa distribuições por posição para facilitar cálculos
  const distByPos = new Map<string, CashflowDist[]>();
  for (const d of allDists) {
    if (!distByPos.has(d.positionId)) distByPos.set(d.positionId, []);
    distByPos.get(d.positionId)!.push(d);
  }

  type CashflowKind = "aporte" | "parcela" | "residual";
  const cashflows: Array<{
    date:          string;
    amountCents:   number;
    interestCents?: number;
    principalCents?:number;
    kind:          CashflowKind;
    positionId:    string;
  }> = [];

  for (const pos of positions) {
    const dists = distByPos.get(pos.id) ?? [];

    // ── APORTE ───────────────────────────────────────────────────────────────
    if (pos.createdAt >= startDate && pos.createdAt <= endDate) {
      // Posição criada dentro do período — aporte na data de criação
      cashflows.push({
        date:        pos.createdAt.toISOString().slice(0, 10),
        amountCents: -pos.originalPrincipalCents,
        kind:        "aporte",
        positionId:  pos.id,
      });
    } else if (pos.createdAt < startDate) {
      // Posição pré-existente — reconstruímos o saldo na data de início
      // saldo_em_start = saldo_atual + principal devolvido após start
      const principalAfterStart = dists
        .filter((d) => d.distributedAt > startDate)
        .reduce((s, d) => s + d.principalCents, 0);
      const balanceAtStart = pos.principalBalanceCents + principalAfterStart;
      if (balanceAtStart > 0) {
        cashflows.push({
          date:        start,
          amountCents: -balanceAtStart,
          kind:        "aporte",
          positionId:  pos.id,
        });
      }
    }

    // ── PARCELAS recebidas dentro do período ─────────────────────────────────
    for (const d of dists) {
      if (d.distributedAt >= startDate && d.distributedAt <= endDate) {
        cashflows.push({
          date:          d.distributedAt.toISOString().slice(0, 10),
          amountCents:   d.amountCents,
          interestCents: d.interestCents,
          principalCents:d.principalCents,
          kind:          "parcela",
          positionId:    pos.id,
        });
      }
    }

    // ── RESIDUAL ao fim do período ────────────────────────────────────────────
    // Só incluímos residual se a posição era relevante para o período
    if (pos.createdAt <= endDate) {
      const principalAfterEnd = dists
        .filter((d) => d.distributedAt > endDate)
        .reduce((s, d) => s + d.principalCents, 0);
      const balanceAtEnd = pos.principalBalanceCents + principalAfterEnd;
      if (balanceAtEnd > 0) {
        cashflows.push({
          date:        end,
          amountCents: balanceAtEnd,
          kind:        "residual",
          positionId:  pos.id,
        });
      }
    }
  }

  // Ordena cronologicamente (XIRR exige fluxos ordenados)
  cashflows.sort((a, b) => a.date.localeCompare(b.date));

  res.json({ cashflows });
});

function emptySummary() {
  return {
    principalBalanceCents: 0,
    originalPrincipalCents: 0,
    totalReturnedCents: 0,
    activeCount: 0,
    hasAnyOverdue: false,
  };
}

export default router;
