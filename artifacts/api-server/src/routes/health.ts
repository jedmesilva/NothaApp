import { Router, type IRouter } from "express";
import { hasDatabase, pool } from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/healthz/db", async (_req, res) => {
  if (!hasDatabase || !pool) {
    res.json({
      hasDatabase: false,
      connected: false,
      mode: "in-memory",
      tableCount: 0,
      message: "DATABASE_URL is not configured on this service.",
    });
    return;
  }

  try {
    const result = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    res.json({
      hasDatabase: true,
      connected: true,
      mode: "postgres",
      tableCount: result.rows.length,
      tables: result.rows.map((r) => r.table_name),
    });
  } catch (err) {
    res.status(500).json({
      hasDatabase: true,
      connected: false,
      mode: "postgres",
      tableCount: 0,
      error: err instanceof Error ? err.message : "Database connection failed",
    });
  }
});

export default router;
