import { defineConfig } from "drizzle-kit";
import path from "path";

const rawUrl = process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

function resolveDrizzleUrl(connectionString: string): string {
  if (process.env.DATABASE_SSL === "false") return connectionString;
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    const isLocalOrInternal =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".railway.internal");
    if (!isLocalOrInternal && !parsed.searchParams.has("sslmode")) {
      parsed.searchParams.set("sslmode", "no-verify");
      return parsed.toString();
    }
  } catch {
    // ignore URL parse errors
  }
  return connectionString;
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "postgresql",
  dbCredentials: {
    url: resolveDrizzleUrl(rawUrl),
  },
});
