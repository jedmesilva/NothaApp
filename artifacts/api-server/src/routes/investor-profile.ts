import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, hasDatabase, investorProfilesTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { createNotification } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

// GET /api/investor-profile
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const profile = memoryStore.investorProfiles.find((p) => p.userId === userId) ?? null;
    res.json({ profile });
    return;
  }

  const [profile] = await db
    .select()
    .from(investorProfilesTable)
    .where(eq(investorProfilesTable.userId, userId))
    .limit(1);

  res.json({ profile: profile ?? null });
});

// POST /api/investor-profile
router.post("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const existing = memoryStore.investorProfiles.find((p) => p.userId === userId);
    if (existing) {
      res.status(409).json({ error: "Perfil de investidor já existe" });
      return;
    }
    const now = new Date();
    const profile = {
      id: crypto.randomUUID(),
      userId,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.investorProfiles.push(profile);
    await createNotification({
      userId,
      kind: "conta",
      title: "Perfil de investidor ativo",
      description: "Agora você pode receber ofertas e investir em contratos pela sua carteira.",
      route: "/(tabs)/carteira",
    });
    res.status(201).json({ profile });
    return;
  }

  const [existing] = await db
    .select({ id: investorProfilesTable.id })
    .from(investorProfilesTable)
    .where(eq(investorProfilesTable.userId, userId))
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "Perfil de investidor já existe" });
    return;
  }

  const [profile] = await db
    .insert(investorProfilesTable)
    .values({ userId, status: "active" })
    .returning();

  await createNotification({
    userId,
    kind: "conta",
    title: "Perfil de investidor ativo",
    description: "Agora você pode receber ofertas e investir em contratos pela sua carteira.",
    route: "/(tabs)/carteira",
  });

  res.status(201).json({ profile });
});

export default router;
