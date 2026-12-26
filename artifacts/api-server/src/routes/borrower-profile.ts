import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, hasDatabase, borrowerProfilesTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { createNotification } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

// GET /api/borrower-profile
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const profile = memoryStore.borrowerProfiles.find((p) => p.userId === userId) ?? null;
    res.json({ profile });
    return;
  }

  const [profile] = await db
    .select()
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);

  res.json({ profile: profile ?? null });
});

// POST /api/borrower-profile
router.post("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const existing = memoryStore.borrowerProfiles.find((p) => p.userId === userId);
    if (existing) {
      res.status(409).json({ error: "Perfil de tomador já existe" });
      return;
    }
    const now = new Date();
    const profile = {
      id: crypto.randomUUID(),
      userId,
      status: "active" as const,
      documentStatus: "approved" as const,
      creditLimitCents: 1500000,
      usedCreditCents: 0,
      creditScore: 800,
      riskTier: "a" as const,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.borrowerProfiles.push(profile);
    await createNotification({
      userId,
      kind: "conta",
      title: "Perfil de crédito ativado",
      description: "Seu perfil de tomador está ativo para simular e solicitar empréstimos.",
      route: "/(tabs)",
    });
    res.status(201).json({ profile });
    return;
  }

  const [existing] = await db
    .select({ id: borrowerProfilesTable.id })
    .from(borrowerProfilesTable)
    .where(eq(borrowerProfilesTable.userId, userId))
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "Perfil de tomador já existe" });
    return;
  }

  const [profile] = await db
    .insert(borrowerProfilesTable)
    .values({ userId })
    .returning();

  await createNotification({
    userId,
    kind: "conta",
    title: "Perfil de crédito ativado",
    description: "Seu perfil de tomador está ativo para simular e solicitar empréstimos.",
    route: "/(tabs)",
  });

  res.status(201).json({ profile });
});

export default router;
