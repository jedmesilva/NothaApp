import { Router } from "express";
import { eq, inArray, desc } from "drizzle-orm";
import {
  db,
  hasDatabase,
  loansTable,
  fundingOrderOffersTable,
  investorProfilesTable,
  usersTable,
} from "@workspace/db";
import { runDistribution } from "../lib/distribution-engine.js";
import { memoryStore } from "../lib/memory-store.js";
import { z } from "zod";
import {
  auctionEngine,
  recomputeFeatureStoreBatch,
  upsertCalendarContext,
  getCalendarContext,
} from "../lib/auction/index.js";

const calendarContextSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  regionCode: z.string().max(16).optional(),
  cityCode: z.string().max(40).optional(),
  isHoliday: z.boolean().optional(),
  holidayScope: z.enum(["national", "state", "municipal", "local"]).nullable().optional(),
  holidayName: z.string().max(120).nullable().optional(),
  isPaydayWindow: z.boolean().optional(),
  seasonalityTag: z.string().max(64).nullable().optional(),
  selicBps: z.number().int().min(0).max(10000).nullable().optional(),
  cdiBps: z.number().int().min(0).max(10000).nullable().optional(),
  externalEventTag: z.string().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const router = Router();

// POST /api/admin/distribute/:loanId
router.post("/distribute/:loanId", async (req, res) => {
  const { loanId } = req.params as { loanId: string };

  try {
    const result = await runDistribution(loanId);
    res.json({ ok: true, result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    res.status(422).json({ ok: false, error: message });
  }
});

// POST /api/admin/distribute-all
router.post("/distribute-all", async (_req, res) => {
  const pendingLoans = !hasDatabase
    ? memoryStore.loans
        .filter((l) => l.status === "pending_review")
        .map((l) => ({ id: l.id, contractId: l.contractId }))
    : await db
        .select({ id: loansTable.id, contractId: loansTable.contractId })
        .from(loansTable)
        .where(eq(loansTable.status, "pending_review"));

  if (pendingLoans.length === 0) {
    res.json({ ok: true, processed: 0, message: "Nenhum empréstimo pendente" });
    return;
  }

  const results = await Promise.allSettled(
    pendingLoans.map((loan) => runDistribution(loan.id)),
  );

  const summary = results.map((r, i) => ({
    loanId: pendingLoans[i]!.id,
    contractId: pendingLoans[i]!.contractId,
    ...(r.status === "fulfilled"
      ? { ok: true, offersCreated: r.value.offersCreated }
      : { ok: false, error: r.reason instanceof Error ? r.reason.message : String(r.reason) }),
  }));

  res.json({ ok: true, processed: pendingLoans.length, results: summary });
});

// GET /api/admin/loans/pending
router.get("/loans/pending", async (_req, res) => {
  if (!hasDatabase) {
    const loans = memoryStore.loans
      .filter((l) => l.status === "pending_review" || l.status === "funding")
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    res.json({ loans });
    return;
  }

  const loans = await db
    .select()
    .from(loansTable)
    .where(inArray(loansTable.status, ["pending_review", "funding"]))
    .orderBy(desc(loansTable.createdAt));

  res.json({ loans });
});

// GET /api/admin/offers/:loanId
router.get("/offers/:loanId", async (req, res) => {
  const { loanId } = req.params as { loanId: string };

  if (!hasDatabase) {
    const loan = memoryStore.loans.find((l) => l.id === loanId);
    if (!loan) {
      res.status(404).json({ error: "Empréstimo não encontrado" });
      return;
    }
    const offers = memoryStore.offers
      .filter((o) => o.loanId === loanId)
      .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())
      .map((o) => {
        const inv = memoryStore.investorProfiles.find((i) => i.id === o.investorId);
        const usr = inv ? memoryStore.users.find((u) => u.id === inv.userId) : undefined;
        return {
          id: o.id,
          investorId: o.investorId,
          maxAmountCents: o.maxAmountCents,
          ratePct: o.ratePct,
          status: o.status,
          sentAt: o.sentAt,
          expiresAt: o.expiresAt,
          escalationRound: o.escalationRound,
          investorUserId: inv?.userId ?? null,
          investorEmail: usr?.email ?? null,
        };
      });
    res.json({ loan, offersCount: offers.length, offers });
    return;
  }

  const [loan] = await db
    .select()
    .from(loansTable)
    .where(eq(loansTable.id, loanId))
    .limit(1);

  if (!loan) {
    res.status(404).json({ error: "Empréstimo não encontrado" });
    return;
  }

  const offers = await db
    .select({
      id: fundingOrderOffersTable.id,
      investorId: fundingOrderOffersTable.investorId,
      maxAmountCents: fundingOrderOffersTable.maxAmountCents,
      ratePct: fundingOrderOffersTable.ratePct,
      status: fundingOrderOffersTable.status,
      sentAt: fundingOrderOffersTable.sentAt,
      expiresAt: fundingOrderOffersTable.expiresAt,
      escalationRound: fundingOrderOffersTable.escalationRound,
      investorUserId: investorProfilesTable.userId,
    })
    .from(fundingOrderOffersTable)
    .innerJoin(
      investorProfilesTable,
      eq(investorProfilesTable.id, fundingOrderOffersTable.investorId),
    )
    .where(eq(fundingOrderOffersTable.loanId, loanId))
    .orderBy(desc(fundingOrderOffersTable.sentAt));

  const investorUserIds = [...new Set(offers.map((o) => o.investorUserId))];
  const users =
    investorUserIds.length > 0
      ? await db
          .select({ id: usersTable.id, email: usersTable.email })
          .from(usersTable)
          .where(inArray(usersTable.id, investorUserIds))
      : [];

  const userMap = Object.fromEntries(users.map((u) => [u.id, u.email]));

  const offersWithEmail = offers.map((o) => ({
    ...o,
    investorEmail: userMap[o.investorUserId] ?? null,
  }));

  res.json({
    loan,
    offersCount: offers.length,
    offers: offersWithEmail,
  });
});

// POST /api/admin/feature-store/recompute — job assíncrono/batch separado do caminho síncrono
router.post("/feature-store/recompute", async (_req, res) => {
  const result = await recomputeFeatureStoreBatch();
  res.json({ ok: true, ...result });
});

// POST /api/admin/auction/expire-stale — marca ofertas vencidas (+grace) como INACTIVE_EXPIRED
router.post("/auction/expire-stale", async (_req, res) => {
  const expired = await auctionEngine.expireStaleOffers(true);
  res.json({ ok: true, expiredCount: expired.length, expired });
});

// POST /api/admin/calendar-context — upsert (date, region_code, city_code)
router.post("/calendar-context", async (req, res) => {
  const parsed = calendarContextSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
    return;
  }
  const record = await upsertCalendarContext(parsed.data);
  res.status(200).json({ ok: true, context: record });
});

// GET /api/admin/calendar-context
router.get("/calendar-context", async (req, res) => {
  const { date, regionCode, cityCode } = req.query as {
    date?: string;
    regionCode?: string;
    cityCode?: string;
  };
  const items = await getCalendarContext({ date, regionCode, cityCode });
  res.json({ items });
});

export default router;
