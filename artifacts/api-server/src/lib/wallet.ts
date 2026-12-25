import { eq } from "drizzle-orm";
import { db, hasDatabase, walletsTable } from "@workspace/db";
import { memoryStore } from "./memory-store.js";

/** Retorna a carteira do usuário, criando-a se ainda não existir. */
export async function ensureWallet(userId: string) {
  if (!hasDatabase) {
    const existing = memoryStore.wallets.find((w) => w.userId === userId);
    if (existing) return existing;
    const now = new Date();
    const wallet = {
      id: crypto.randomUUID(),
      userId,
      type: "main",
      balanceCents: 500000, // R$ 5.000,00 demo inicial
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.wallets.push(wallet);
    return wallet;
  }

  const [existing] = await db
    .select()
    .from(walletsTable)
    .where(eq(walletsTable.userId, userId))
    .limit(1);

  if (existing) return existing;

  const [wallet] = await db
    .insert(walletsTable)
    .values({ userId })
    .onConflictDoNothing()
    .returning();

  return wallet;
}
