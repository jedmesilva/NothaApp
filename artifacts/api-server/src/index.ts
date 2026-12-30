import { hasDatabase } from "@workspace/db";
import app from "./app";
import { logger } from "./lib/logger";
import { ensureSchema } from "./lib/ensure-schema.js";
import { ensureSeedData } from "./lib/seed-db.js";
import { seedNotificationsFromExistingDb, migrateLegacyNotificationRoutes } from "./lib/notifications.js";
import { startFeatureStoreScheduler } from "./lib/auction/index.js";

const rawPort = process.env["PORT"] ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function bootstrapDatabase() {
  if (!hasDatabase) {
    logger.warn("DATABASE_URL not set — running with in-memory store fallback");
    return;
  }

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      await ensureSchema();
      await ensureSeedData();
      await seedNotificationsFromExistingDb();
      await migrateLegacyNotificationRoutes();
      return;
    } catch (err) {
      logger.error({ err, attempt }, "Database bootstrap failed");
      if (attempt < 5) {
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
    }
  }
}

app.listen(port, "0.0.0.0", (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port, hasDatabase }, "Server listening");
  void bootstrapDatabase();
  startFeatureStoreScheduler();
});
