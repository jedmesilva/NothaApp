import { Router } from "express";
import { eq, sum } from "drizzle-orm";
import { db, hasDatabase, walletsTable, loansTable } from "@workspace/db";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

const AMPLITUDE_PCT = 5;

// GET /api/market-rate
router.get("/", async (_req, res) => {
  let ofertaCentavos = 0;
  let demandaCentavos = 0;

  if (!hasDatabase) {
    ofertaCentavos = memoryStore.wallets.reduce((s, w) => s + w.balanceCents, 0);
    demandaCentavos = memoryStore.loans
      .filter((l) => l.status === "funding")
      .reduce((s, l) => s + l.amountCents, 0);
  } else {
    const [ofertaRow, demandaRow] = await Promise.all([
      db.select({ total: sum(walletsTable.balanceCents) }).from(walletsTable),
      db
        .select({ total: sum(loansTable.amountCents) })
        .from(loansTable)
        .where(eq(loansTable.status, "funding")),
    ]);
    ofertaCentavos = Number(ofertaRow[0]?.total ?? 0);
    demandaCentavos = Number(demandaRow[0]?.total ?? 0);
  }

  const totalPool = ofertaCentavos + demandaCentavos;
  const desequilibrio = totalPool === 0 ? 0 : (demandaCentavos - ofertaCentavos) / totalPool;
  const ajustePct = desequilibrio * AMPLITUDE_PCT;

  res.json({
    ofertaCentavos,
    demandaCentavos,
    desequilibrio,
    ajustePct,
    parametros: {
      amplitudePct: AMPLITUDE_PCT,
    },
  });
});

export default router;
