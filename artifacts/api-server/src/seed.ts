import { pool } from "@workspace/db";
import { ensureSeedData } from "./lib/seed-db.js";
import { logger } from "./lib/logger.js";

async function main() {
  const seeded = await ensureSeedData();
  logger.info({ seeded }, seeded ? "Seed completed" : "Seed skipped (already populated or no DATABASE_URL)");
  if (pool) {
    await pool.end();
  }
}

main().catch((err) => {
  logger.error({ err }, "Failed to seed database");
  process.exit(1);
});
