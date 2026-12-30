import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, hasDatabase, investorProfilesTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { memoryStore } from "../lib/memory-store.js";
import {
  auctionEngine,
  isAuctionDomainError,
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

const acceptOfferSchema = z.object({
  acceptedAmountCents: z.number().int().positive().optional(),
  amountCents: z.number().int().positive().optional(),
  idempotencyKey: z.string().min(1).max(128).optional(),
  geo: geoSchema,
});

const rejectOfferSchema = z.object({
  idempotencyKey: z.string().min(1).max(128).optional(),
  dispatchNext: z.boolean().optional(),
  geo: geoSchema,
});

async function resolveInvestorId(userId: string): Promise<string | null> {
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

function readIdempotencyKey(headerVal: string | string[] | undefined, bodyKey?: string): string | null {
  const fromHeader = Array.isArray(headerVal) ? headerVal[0] : headerVal;
  const candidate = (fromHeader ?? bodyKey ?? "").trim();
  return candidate ? candidate.slice(0, 128) : null;
}

const router = Router();

// POST /api/offers/:offer_id/accept
router.post("/:offer_id/accept", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const offerId = String(req.params["offer_id"] ?? "").trim();

  const parsed = acceptOfferSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
    return;
  }

  const lenderId = await resolveInvestorId(userId);
  if (!lenderId) {
    res.status(404).json({ error: "Perfil de investidor não encontrado.", code: "investor_not_found" });
    return;
  }

  const idempotencyKey = readIdempotencyKey(req.headers["idempotency-key"], parsed.data.idempotencyKey);
  const acceptedAmountCents = parsed.data.acceptedAmountCents ?? parsed.data.amountCents;

  try {
    const result = await auctionEngine.acceptOffer({
      offerId,
      lenderId,
      acceptedAmountCents,
      idempotencyKey,
      geo: parsed.data.geo,
    });
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    if (isAuctionDomainError(err)) {
      res.status(err.httpStatus).json({ ok: false, ...err.toJSON() });
      return;
    }
    throw err;
  }
});

// POST /api/offers/:offer_id/reject
router.post("/:offer_id/reject", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const offerId = String(req.params["offer_id"] ?? "").trim();

  const parsed = rejectOfferSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
    return;
  }

  const lenderId = await resolveInvestorId(userId);
  if (!lenderId) {
    res.status(404).json({ error: "Perfil de investidor não encontrado.", code: "investor_not_found" });
    return;
  }

  const idempotencyKey = readIdempotencyKey(req.headers["idempotency-key"], parsed.data.idempotencyKey);

  try {
    const result = await auctionEngine.rejectOffer({
      offerId,
      lenderId,
      idempotencyKey,
      dispatchNext: parsed.data.dispatchNext,
      geo: parsed.data.geo,
    });
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    if (isAuctionDomainError(err)) {
      res.status(err.httpStatus).json({ ok: false, ...err.toJSON() });
      return;
    }
    throw err;
  }
});

// POST /api/offers/:offer_id/expire
router.post("/:offer_id/expire", requireAuth, async (req, res) => {
  const offerId = String(req.params["offer_id"] ?? "").trim();
  const dispatchNext = req.body?.dispatchNext !== false;

  try {
    const result = await auctionEngine.expireOffer(offerId, dispatchNext);
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    if (isAuctionDomainError(err)) {
      res.status(err.httpStatus).json({ ok: false, ...err.toJSON() });
      return;
    }
    throw err;
  }
});

export default router;
