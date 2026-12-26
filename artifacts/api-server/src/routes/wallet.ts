import { Router } from "express";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db, hasDatabase, walletsTable, walletTransactionsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { ensureWallet } from "../lib/wallet.js";
import { createNotification, formatCentsBRL } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

const withdrawSchema = z.object({
  amountCents: z.number().int().min(100, "Valor mínimo para saque é R$ 1,00"),
  pixKey: z.string().trim().min(3, "Informe uma chave Pix válida"),
});

// GET /api/wallet
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const wallet = await ensureWallet(userId);

  if (!hasDatabase) {
    const transactions = memoryStore.walletTransactions
      .filter((t) => t.walletId === wallet.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 50);
    res.json({ wallet, transactions });
    return;
  }

  const transactions = await db
    .select()
    .from(walletTransactionsTable)
    .where(eq(walletTransactionsTable.walletId, wallet.id))
    .orderBy(desc(walletTransactionsTable.createdAt))
    .limit(50);

  res.json({ wallet, transactions });
});

// POST /api/wallet/withdraw
router.post("/withdraw", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const parsed = withdrawSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Dados inválidos";
    res.status(400).json({ error: firstIssue, details: parsed.error.flatten() });
    return;
  }

  const { amountCents, pixKey } = parsed.data;
  const wallet = await ensureWallet(userId);

  if (!hasDatabase) {
    if (wallet.balanceCents < amountCents) {
      res.status(400).json({ error: "Saldo insuficiente" });
      return;
    }

    const now = new Date();
    wallet.balanceCents -= amountCents;
    wallet.updatedAt = now;

    const transaction = {
      id: crypto.randomUUID(),
      walletId: wallet.id,
      type: "withdrawal" as const,
      direction: "debit" as const,
      amountCents,
      status: "completed" as const,
      pixKey,
      description: "Saque via Pix",
      referenceId: null,
      createdAt: now,
    };
    memoryStore.walletTransactions.push(transaction);

    await createNotification({
      userId,
      kind: "transferencia",
      title: "Saque realizado",
      description: `R$ ${formatCentsBRL(amountCents)} enviados para ${pixKey} via Pix.`,
      route: "/conta",
      readAt: null,
      createdAt: now,
    });

    res.json({ wallet, transaction });
    return;
  }

  const result = await db.transaction(async (tx) => {
    const [updatedWallet] = await tx
      .update(walletsTable)
      .set({
        balanceCents: sql`${walletsTable.balanceCents} - ${amountCents}`,
        updatedAt: new Date(),
      })
      .where(and(eq(walletsTable.id, wallet.id), gte(walletsTable.balanceCents, amountCents)))
      .returning();

    if (!updatedWallet) {
      return null;
    }

    const [transaction] = await tx
      .insert(walletTransactionsTable)
      .values({
        walletId: wallet.id,
        type: "withdrawal",
        direction: "debit",
        amountCents,
        status: "completed",
        pixKey,
        description: "Saque via Pix",
      })
      .returning();

    await createNotification(
      {
        userId,
        kind: "transferencia",
        title: "Saque realizado",
        description: `R$ ${formatCentsBRL(amountCents)} enviados para ${pixKey} via Pix.`,
        route: "/conta",
      },
      tx,
    );

    return { wallet: updatedWallet, transaction };
  });

  if (!result) {
    res.status(400).json({ error: "Saldo insuficiente" });
    return;
  }

  res.json(result);
});

export default router;
