import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, hasDatabase, revokedTokensTable } from "@workspace/db";
import { verifyToken, extractRawToken } from "../lib/auth.js";
import { memoryStore } from "../lib/memory-store.js";

export type AuthRequest = Request & {
  user: { jti: string; userId: string; email: string | null; phone?: string | null };
};

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractRawToken(req);

  if (!token) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Token inválido ou expirado" });
    return;
  }

  if (!hasDatabase) {
    if (memoryStore.revokedTokens.has(payload.jti)) {
      res.status(401).json({ error: "Sessão encerrada. Faça login novamente." });
      return;
    }
    (req as AuthRequest).user = payload;
    next();
    return;
  }

  // Verifica se o token foi revogado (logout)
  const revoked = await db
    .select({ jti: revokedTokensTable.jti })
    .from(revokedTokensTable)
    .where(eq(revokedTokensTable.jti, payload.jti))
    .limit(1);

  if (revoked.length > 0) {
    res.status(401).json({ error: "Sessão encerrada. Faça login novamente." });
    return;
  }

  (req as AuthRequest).user = payload;
  next();
}
