import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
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

const DYNAMIC_EXPO_HOST = "__EXPO_HOST__";

function resolveExistingDir(candidates: string[], sentinelFile: string): string | undefined {
  return candidates.find((dir) => fs.existsSync(path.join(dir, sentinelFile)));
}

function getRequestOrigin(req: express.Request) {
  const rawProto = req.headers["x-forwarded-proto"];
  const protocol =
    (Array.isArray(rawProto) ? rawProto[0] : rawProto)?.split(",")[0]?.trim() ||
    req.protocol ||
    "https";
  const rawHost = req.headers["x-forwarded-host"] || req.headers["host"] || "localhost:3000";
  const host = (Array.isArray(rawHost) ? rawHost[0] : rawHost).split(",")[0].trim();
  return { protocol, host, baseUrl: `${protocol}://${host}` };
}

function replaceExpoHost(content: string, host: string): string {
  return content.split(DYNAMIC_EXPO_HOST).join(host);
}

const mobileBaseCandidates = [
  path.resolve(currentDir, "../../mobile"),
  path.resolve(currentDir, "../mobile"),
  path.resolve(process.cwd(), "artifacts/mobile"),
  path.resolve(process.cwd(), "../mobile"),
];

const expoStaticDir = resolveExistingDir(
  mobileBaseCandidates.map((base) => path.join(base, "static-build")),
  "android/manifest.json",
);
const expoMobileDir = expoStaticDir ? path.dirname(expoStaticDir) : undefined;
const expoLandingTemplatePath = expoMobileDir
  ? path.join(expoMobileDir, "server/templates/landing-page.html")
  : undefined;

const EXPO_MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".map": "application/json",
};

if (expoStaticDir && expoMobileDir) {
  let appName = "notha";
  try {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(expoMobileDir, "app.json"), "utf-8"),
    ) as { expo?: { name?: string } };
    appName = appJson.expo?.name || appName;
  } catch {
    // keep default app name
  }

  const landingTemplate =
    expoLandingTemplatePath && fs.existsSync(expoLandingTemplatePath)
      ? fs.readFileSync(expoLandingTemplatePath, "utf-8")
      : null;

  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path === "/api" ||
      req.path.startsWith("/api/")
    ) {
      next();
      return;
    }

    if (req.path === "/" || req.path === "/manifest") {
      const platform = req.headers["expo-platform"];
      if (platform === "ios" || platform === "android") {
        const manifestPath = path.join(expoStaticDir, platform, "manifest.json");
        if (!fs.existsSync(manifestPath)) {
          res.status(404).json({ error: `Manifest not found for platform: ${platform}` });
          return;
        }
        const { host } = getRequestOrigin(req);
        const manifest = replaceExpoHost(fs.readFileSync(manifestPath, "utf-8"), host);
        res.setHeader("content-type", "application/json");
        res.setHeader("expo-protocol-version", "1");
        res.setHeader("expo-sfv-version", "0");
        res.send(manifest);
        return;
      }

      if (req.path === "/" && landingTemplate) {
        const { baseUrl, host } = getRequestOrigin(req);
        const html = landingTemplate
          .replace(/BASE_URL_PLACEHOLDER/g, baseUrl)
          .replace(/EXPS_URL_PLACEHOLDER/g, host)
          .replace(/APP_NAME_PLACEHOLDER/g, appName);
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.send(html);
        return;
      }
    }

    const safePath = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, "");
    const filePath = path.join(expoStaticDir, safePath);
    if (
      filePath.startsWith(expoStaticDir) &&
      fs.existsSync(filePath) &&
      !fs.statSync(filePath).isDirectory()
    ) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = EXPO_MIME_TYPES[ext] || "application/octet-stream";
      if (ext === ".js" || ext === ".json") {
        const { host } = getRequestOrigin(req);
        const content = replaceExpoHost(fs.readFileSync(filePath, "utf-8"), host);
        res.setHeader("content-type", contentType);
        res.send(content);
        return;
      }
      res.setHeader("content-type", contentType);
      res.sendFile(filePath);
      return;
    }

    next();
  });
}

function findMobileDistDir(): string | undefined {
  return resolveExistingDir(
    mobileBaseCandidates.map((base) => path.join(base, "dist")),
    "index.html",
  );
}

let webBuildStarted = false;
function triggerWebBuildIfNeeded(): void {
  if (webBuildStarted || process.env.NODE_ENV === "production") return;
  const mobileRoot = resolveExistingDir(mobileBaseCandidates, "package.json");
  if (!mobileRoot) return;
  webBuildStarted = true;
  logger.info("Web bundle missing — building Expo web app in background");
  const child = spawn("npm", ["run", "build:web"], {
    cwd: mobileRoot,
    stdio: "ignore",
  });
  child.on("exit", (code) => {
    logger.info({ code }, "Background Expo web build finished");
  });
}

if (!findMobileDistDir()) {
  triggerWebBuildIfNeeded();
}

app.use((req, res, next) => {
  if (
    req.method !== "GET" ||
    req.path === "/api" ||
    req.path.startsWith("/api/")
  ) {
    next();
    return;
  }

  const distDir = findMobileDistDir();
  if (!distDir) {
    triggerWebBuildIfNeeded();
    res
      .status(200)
      .setHeader("content-type", "text/html; charset=utf-8")
      .send(
        '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="refresh" content="3"><title>Notha</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:#15301f">Preparando interface web...</body></html>',
      );
    return;
  }

  const safePath = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, "");
  const assetPath = path.join(distDir, safePath);
  if (
    safePath !== "/" &&
    assetPath.startsWith(distDir) &&
    fs.existsSync(assetPath) &&
    !fs.statSync(assetPath).isDirectory()
  ) {
    res.sendFile(assetPath);
    return;
  }

  res.sendFile(path.join(distDir, "index.html"));
});

// Global error handler — always returns JSON
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : "Erro interno no servidor";
  logger.error(err);
  res.status(500).json({ error: message });
});

export default app;
