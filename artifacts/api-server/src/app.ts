import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

const currentDir =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const mobileDistDir = [
  path.resolve(currentDir, "../../mobile/dist"),
  path.resolve(currentDir, "../mobile/dist"),
  path.resolve(process.cwd(), "artifacts/mobile/dist"),
  path.resolve(process.cwd(), "../mobile/dist"),
].find((dir) => fs.existsSync(path.join(dir, "index.html")));

if (mobileDistDir) {
  app.use(express.static(mobileDistDir, { index: false }));
  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path === "/api" ||
      req.path.startsWith("/api/")
    ) {
      next();
      return;
    }
    res.sendFile(path.join(mobileDistDir, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.json({ service: "notha-api", status: "ok" });
  });
}

// Global error handler — always returns JSON
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : "Erro interno no servidor";
  logger.error(err);
  res.status(500).json({ error: message });
});

export default app;
