import { Router } from "express";
import bcrypt from "bcryptjs";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  hasDatabase,
  usersTable,
  userProfilesTable,
  revokedTokensTable,
  passwordResetTokensTable,
} from "@workspace/db";
import { signToken, setAuthCookie, extractRawToken, verifyToken, COOKIE_NAME } from "../lib/auth.js";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { ensureWallet } from "../lib/wallet.js";
import { createNotification } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";
import {
  buildPasswordResetLinks,
  formatPhoneBR,
  generateResetToken,
  generateSmsOtpCode,
  hashSecret,
  isValidPhoneBR,
  normalizePhoneBR,
  safeEqualHash,
  sendPasswordResetEmail,
  sendPasswordResetSms,
} from "../lib/messaging.js";
import { checkRateLimit } from "../lib/rate-limit.js";

const router = Router();

const SALT_ROUNDS = 10;

function serializeAuthUser(u: {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone ? formatPhoneBR(u.phone) : null,
    emailVerified: Boolean(u.emailVerifiedAt),
    phoneVerified: Boolean(u.phoneVerifiedAt),
  };
}

const phoneInputSchema = z
  .string()
  .trim()
  .transform(normalizePhoneBR)
  .refine(isValidPhoneBR, "Digite um telefone válido com DDD.");

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Nome deve ter ao menos 2 caracteres"),
    email: z
      .string()
      .trim()
      .email("E-mail inválido")
      .transform((v) => v.toLowerCase())
      .optional(),
    phone: phoneInputSchema.optional(),
    password: z.string().min(8, "Senha deve ter ao menos 8 caracteres"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Informe um e-mail ou telefone para criar sua conta.",
  });

const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("E-mail inválido")
      .transform((v) => v.toLowerCase())
      .optional(),
    phone: phoneInputSchema.optional(),
    password: z.string().min(1, "Senha obrigatória"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Informe seu e-mail ou telefone.",
  });

const checkEmailSchema = z.object({
  email: z.string().trim().email("E-mail inválido"),
});

const checkPhoneSchema = z.object({
  phone: phoneInputSchema,
});

// POST /api/auth/check-email
router.post("/check-email", async (req, res) => {
  const parsed = checkEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "E-mail inválido" });
    return;
  }

  const email = parsed.data.email.toLowerCase();

  if (!hasDatabase) {
    const exists = memoryStore.users.some((u) => u.email?.toLowerCase() === email);
    res.json({ exists });
    return;
  }

  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  res.json({ exists: existing.length > 0 });
});

// POST /api/auth/check-phone
router.post("/check-phone", async (req, res) => {
  const parsed = checkPhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Telefone inválido" });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`check-phone:ip:${ip}`, 20, RATE_WINDOW_MS);
  if (!ipLimit.allowed) {
    res.status(429).json({ error: "Muitas tentativas. Aguarde alguns minutos." });
    return;
  }

  const phone = parsed.data.phone;
  const existing = await findUserByPhone(phone);
  res.json({ exists: Boolean(existing) });
});

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
      details: parsed.error.issues,
    });
    return;
  }

  const { name, email = null, phone = null, password } = parsed.data;
  const formattedPhone = phone ? formatPhoneBR(phone) : null;

  if (!hasDatabase) {
    if (email && memoryStore.users.some((u) => u.email?.toLowerCase() === email)) {
      res.status(409).json({ error: "E-mail já cadastrado" });
      return;
    }
    if (phone && (await findUserByPhone(phone))) {
      res.status(409).json({ error: "Telefone já cadastrado" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date();
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.users.push(user);

    if (formattedPhone) {
      memoryStore.userProfiles.push({
        userId: user.id,
        phone: formattedPhone,
        updatedAt: now,
      });
    }

    await ensureWallet(user.id);
    memoryStore.borrowerProfiles.push({
      id: crypto.randomUUID(),
      userId: user.id,
      status: "active",
      documentStatus: "approved",
      creditLimitCents: 1500000, // R$ 15.000,00
      usedCreditCents: 0,
      creditScore: 800,
      riskTier: "a",
      createdAt: now,
      updatedAt: now,
    });

    await createNotification({
      userId: user.id,
      kind: "conta",
      title: "Bem-vindo à Notha",
      description: "Sua conta foi criada. Confira seu limite de crédito ou ative seu perfil de investidor.",
      route: "/(tabs)",
    });

    const token = signToken({ userId: user.id, email: user.email, phone: user.phone });
    setAuthCookie(res, token);
    res.status(201).json({ user: serializeAuthUser(user), token });
    return;
  }

  if (email) {
    const existingEmail = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
    if (existingEmail.length > 0) {
      res.status(409).json({ error: "E-mail já cadastrado" });
      return;
    }
  }

  if (phone) {
    const existingPhone = await findUserByPhone(phone);
    if (existingPhone) {
      res.status(409).json({ error: "Telefone já cadastrado" });
      return;
    }
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [user] = await db
    .insert(usersTable)
    .values({
      name,
      email,
      phone,
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      passwordHash,
    })
    .returning({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      emailVerifiedAt: usersTable.emailVerifiedAt,
      phoneVerifiedAt: usersTable.phoneVerifiedAt,
    });

  if (formattedPhone) {
    await db
      .insert(userProfilesTable)
      .values({ userId: user.id, phone: formattedPhone, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: userProfilesTable.userId,
        set: { phone: formattedPhone, updatedAt: new Date() },
      });
  }

  await ensureWallet(user.id);
  await createNotification({
    userId: user.id,
    kind: "conta",
    title: "Bem-vindo à Notha",
    description: "Sua conta foi criada. Confira seu limite de crédito ou ative seu perfil de investidor.",
    route: "/(tabs)",
  });

  const token = signToken({ userId: user.id, email: user.email, phone: user.phone });
  setAuthCookie(res, token);

  res.status(201).json({ user: serializeAuthUser(user), token });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos" });
    return;
  }

  const { email, phone, password } = parsed.data;
  const wrongMsg = email ? "E-mail ou senha incorretos" : "Telefone ou senha incorretos";

  if (!hasDatabase) {
    let user = email
      ? memoryStore.users.find((u) => u.email?.toLowerCase() === email)
      : undefined;

    if (!user && phone) {
      const match = await findUserByPhone(phone);
      if (match) {
        user = memoryStore.users.find((u) => u.id === match.id);
      }
    }

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: wrongMsg });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email, phone: user.phone });
    setAuthCookie(res, token);
    res.json({ user: serializeAuthUser(user), token });
    return;
  }

  let user: typeof usersTable.$inferSelect | undefined;
  if (email) {
    [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
  } else if (phone) {
    const match = await findUserByPhone(phone);
    if (match) {
      [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, match.id))
        .limit(1);
    }
  }

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: wrongMsg });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email, phone: user.phone });
  setAuthCookie(res, token);

  res.json({ user: serializeAuthUser(user), token });
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  const token = extractRawToken(req);

  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      if (!hasDatabase) {
        memoryStore.revokedTokens.add(payload.jti);
      } else {
        const expiresAt = new Date((payload as { exp?: number }).exp! * 1000);
        await db
          .insert(revokedTokensTable)
          .values({ jti: payload.jti, expiresAt })
          .onConflictDoNothing();
      }
    }
  }

  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const user = memoryStore.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }
    res.json(serializeAuthUser(user));
    return;
  }

  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      emailVerifiedAt: usersTable.emailVerifiedAt,
      phoneVerifiedAt: usersTable.phoneVerifiedAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }

  res.json(serializeAuthUser(user));
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Senha atual obrigatória"),
  newPassword: z.string().min(8, "A nova senha deve ter ao menos 8 caracteres"),
});

// POST /api/auth/change-password
router.post("/change-password", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
    });
    return;
  }

  const { currentPassword, newPassword } = parsed.data;

  if (currentPassword === newPassword) {
    res.status(400).json({ error: "A nova senha deve ser diferente da senha atual" });
    return;
  }

  if (!hasDatabase) {
    const user = memoryStore.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: "Senha atual incorreta" });
      return;
    }
    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.updatedAt = new Date();
    res.json({ ok: true });
    return;
  }

  const [user] = await db
    .select({ id: usersTable.id, passwordHash: usersTable.passwordHash })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Senha atual incorreta" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await db
    .update(usersTable)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(usersTable.id, userId));

  res.json({ ok: true });
});

// ─── Recuperação de senha (E-mail com link + Telefone com código SMS) ────────

const EMAIL_RESET_TTL_MINUTES = 30;
const SMS_OTP_TTL_MINUTES = 10;
const RESET_SESSION_TTL_MINUTES = 10;
const SMS_MAX_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;

const GENERIC_RECOVERY_MESSAGE =
  "Se os dados estiverem cadastrados, enviaremos as instruções em instantes.";

function getRequestBaseUrl(req: { protocol: string; headers: Record<string, string | string[] | undefined> }): string {
  const rawProto = req.headers["x-forwarded-proto"];
  const proto = (Array.isArray(rawProto) ? rawProto[0] : rawProto)?.split(",")[0]?.trim() || req.protocol || "https";
  const rawHost = req.headers["x-forwarded-host"] || req.headers["host"] || "localhost:3000";
  const host = (Array.isArray(rawHost) ? rawHost[0] : rawHost)?.split(",")[0]?.trim() || "localhost:3000";
  return `${proto}://${host}`;
}

function getClientIp(req: { ip?: string; headers: Record<string, string | string[] | undefined> }): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim();
  return first || req.ip || "unknown";
}

const forgotPasswordSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    email: z.string().trim().email("Digite um e-mail válido.").transform((v) => v.toLowerCase()),
  }),
  z.object({
    channel: z.literal("phone"),
    phone: z
      .string()
      .trim()
      .transform(normalizePhoneBR)
      .refine((v) => v.length >= 10 && v.length <= 11, "Digite um telefone válido com DDD."),
  }),
]);

const verifyCodeSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform(normalizePhoneBR)
    .refine((v) => v.length >= 10 && v.length <= 11, "Telefone inválido."),
  code: z.string().trim().regex(/^\d{6}$/, "Digite o código de 6 dígitos."),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().regex(/^[a-f0-9]{64}$/i, "Link ou sessão de redefinição inválido."),
  newPassword: z.string().min(8, "A nova senha deve ter ao menos 8 caracteres."),
});

async function findUserByEmail(
  email: string,
): Promise<{ id: string; name: string; email: string | null } | null> {
  if (!hasDatabase) {
    const u = memoryStore.users.find((x) => x.email?.toLowerCase() === email);
    return u ? { id: u.id, name: u.name, email: u.email } : null;
  }
  const [u] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);
  return u ?? null;
}

async function findUserByPhone(
  normalizedPhone: string,
): Promise<{ id: string; name: string; email: string | null } | null> {
  if (!hasDatabase) {
    const direct = memoryStore.users.find(
      (u) => u.phone && normalizePhoneBR(u.phone) === normalizedPhone,
    );
    if (direct) return { id: direct.id, name: direct.name, email: direct.email };

    const profile = memoryStore.userProfiles.find(
      (p) => p.phone && normalizePhoneBR(p.phone) === normalizedPhone,
    );
    if (!profile) return null;
    const u = memoryStore.users.find((x) => x.id === profile.userId);
    return u ? { id: u.id, name: u.name, email: u.email } : null;
  }

  const [direct] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.phone, normalizedPhone))
    .limit(1);
  if (direct) return direct;

  const rows = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: userProfilesTable.phone,
    })
    .from(userProfilesTable)
    .innerJoin(usersTable, eq(usersTable.id, userProfilesTable.userId));

  const matched = rows.find((r) => r.phone && normalizePhoneBR(r.phone) === normalizedPhone);
  return matched ? { id: matched.id, name: matched.name, email: matched.email } : null;
}

async function invalidateOpenTokens(userId: string, channel?: "email" | "phone" | "session"): Promise<void> {
  const now = new Date();
  if (!hasDatabase) {
    for (const row of memoryStore.passwordResetTokens) {
      if (row.userId === userId && row.usedAt === null && (!channel || row.channel === channel)) {
        row.usedAt = now;
      }
    }
    return;
  }

  const condition = channel
    ? and(
        eq(passwordResetTokensTable.userId, userId),
        eq(passwordResetTokensTable.channel, channel),
        isNull(passwordResetTokensTable.usedAt),
      )
    : and(
        eq(passwordResetTokensTable.userId, userId),
        isNull(passwordResetTokensTable.usedAt),
      );

  await db
    .update(passwordResetTokensTable)
    .set({ usedAt: now })
    .where(condition);
}

async function createResetRecord(input: {
  userId: string;
  channel: "email" | "phone" | "session";
  targetHash: string;
  tokenHash: string;
  ttlMinutes: number;
  maxAttempts?: number;
}): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.ttlMinutes * 60 * 1000);
  const id = crypto.randomUUID();

  if (!hasDatabase) {
    memoryStore.passwordResetTokens.push({
      id,
      userId: input.userId,
      channel: input.channel,
      targetHash: input.targetHash,
      tokenHash: input.tokenHash,
      attempts: 0,
      maxAttempts: input.maxAttempts ?? SMS_MAX_ATTEMPTS,
      expiresAt,
      usedAt: null,
      createdAt: now,
    });
    return;
  }

  await db.insert(passwordResetTokensTable).values({
    id,
    userId: input.userId,
    channel: input.channel,
    targetHash: input.targetHash,
    tokenHash: input.tokenHash,
    attempts: 0,
    maxAttempts: input.maxAttempts ?? SMS_MAX_ATTEMPTS,
    expiresAt,
    usedAt: null,
    createdAt: now,
  });
}

// POST /api/auth/forgot-password
router.post("/forgot-password", async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`forgot:ip:${ip}`, 5, RATE_WINDOW_MS);
  if (!ipLimit.allowed) {
    res.status(429).json({
      error: "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.",
      retryAfterSeconds: ipLimit.retryAfterSeconds,
    });
    return;
  }

  const targetValue = parsed.data.channel === "email" ? parsed.data.email : parsed.data.phone;
  const targetHash = hashSecret(targetValue);
  const targetLimit = checkRateLimit(`forgot:target:${parsed.data.channel}:${targetHash}`, 3, RATE_WINDOW_MS);
  if (!targetLimit.allowed) {
    res.status(429).json({
      error: "Aguarde alguns minutos antes de solicitar um novo envio.",
      retryAfterSeconds: targetLimit.retryAfterSeconds,
    });
    return;
  }

  if (parsed.data.channel === "email") {
    const user = await findUserByEmail(parsed.data.email);
    if (user && user.email) {
      await invalidateOpenTokens(user.id, "email");
      const rawToken = generateResetToken();
      await createResetRecord({
        userId: user.id,
        channel: "email",
        targetHash,
        tokenHash: hashSecret(rawToken),
        ttlMinutes: EMAIL_RESET_TTL_MINUTES,
      });

      const { resetUrl, appDeepLink } = buildPasswordResetLinks(rawToken, getRequestBaseUrl(req));
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        appDeepLink,
        expiresInMinutes: EMAIL_RESET_TTL_MINUTES,
      });
    }

    res.json({
      ok: true,
      channel: "email",
      expiresInMinutes: EMAIL_RESET_TTL_MINUTES,
      message: GENERIC_RECOVERY_MESSAGE,
    });
    return;
  }

  // channel === "phone"
  const user = await findUserByPhone(parsed.data.phone);
  if (user) {
    await invalidateOpenTokens(user.id, "phone");
    const otpCode = generateSmsOtpCode();
    await createResetRecord({
      userId: user.id,
      channel: "phone",
      targetHash,
      tokenHash: hashSecret(otpCode),
      ttlMinutes: SMS_OTP_TTL_MINUTES,
      maxAttempts: SMS_MAX_ATTEMPTS,
    });

    await sendPasswordResetSms({
      to: parsed.data.phone,
      code: otpCode,
      expiresInMinutes: SMS_OTP_TTL_MINUTES,
    });
  }

  res.json({
    ok: true,
    channel: "phone",
    expiresInMinutes: SMS_OTP_TTL_MINUTES,
    message: GENERIC_RECOVERY_MESSAGE,
  });
});

// GET /api/auth/reset-password/verify?token=...
router.get("/reset-password/verify", async (req, res) => {
  const rawToken = typeof req.query.token === "string" ? req.query.token.trim() : "";
  if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
    res.json({ valid: false, reason: "invalid" });
    return;
  }

  const tokenHash = hashSecret(rawToken);
  const now = new Date();

  if (!hasDatabase) {
    const row = memoryStore.passwordResetTokens.find((t) => t.tokenHash === tokenHash);
    if (!row || row.channel === "phone") {
      res.json({ valid: false, reason: "invalid" });
      return;
    }
    if (row.usedAt) {
      res.json({ valid: false, reason: "used" });
      return;
    }
    if (row.expiresAt <= now) {
      res.json({ valid: false, reason: "expired" });
      return;
    }
    res.json({ valid: true });
    return;
  }

  const [row] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(eq(passwordResetTokensTable.tokenHash, tokenHash))
    .limit(1);

  if (!row || row.channel === "phone") {
    res.json({ valid: false, reason: "invalid" });
    return;
  }
  if (row.usedAt) {
    res.json({ valid: false, reason: "used" });
    return;
  }
  if (row.expiresAt <= now) {
    res.json({ valid: false, reason: "expired" });
    return;
  }

  res.json({ valid: true });
});

// POST /api/auth/reset-password/verify-code
router.post("/reset-password/verify-code", async (req, res) => {
  const parsed = verifyCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`verify-code:ip:${ip}`, 10, RATE_WINDOW_MS);
  if (!ipLimit.allowed) {
    res.status(429).json({
      error: "Muitas tentativas. Aguarde alguns minutos.",
      retryAfterSeconds: ipLimit.retryAfterSeconds,
    });
    return;
  }

  const { phone, code } = parsed.data;
  const targetHash = hashSecret(phone);
  const candidateHash = hashSecret(code);
  const now = new Date();

  const record = !hasDatabase
    ? [...memoryStore.passwordResetTokens]
        .filter((t) => t.channel === "phone" && t.targetHash === targetHash && t.usedAt === null && t.expiresAt > now)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
    : (
        await db
          .select()
          .from(passwordResetTokensTable)
          .where(
            and(
              eq(passwordResetTokensTable.channel, "phone"),
              eq(passwordResetTokensTable.targetHash, targetHash),
              isNull(passwordResetTokensTable.usedAt),
              gt(passwordResetTokensTable.expiresAt, now),
            ),
          )
          .orderBy(desc(passwordResetTokensTable.createdAt))
          .limit(1)
      )[0];

  if (!record) {
    res.status(400).json({ error: "Código inválido ou expirado." });
    return;
  }

  if (record.attempts >= record.maxAttempts) {
    res.status(429).json({ error: "Limite de tentativas excedido. Solicite um novo código." });
    return;
  }

  if (!safeEqualHash(record.tokenHash, candidateHash)) {
    const nextAttempts = record.attempts + 1;
    const locked = nextAttempts >= record.maxAttempts;
    if (!hasDatabase) {
      record.attempts = nextAttempts;
      if (locked) record.usedAt = now;
    } else {
      await db
        .update(passwordResetTokensTable)
        .set({ attempts: nextAttempts, ...(locked ? { usedAt: now } : {}) })
        .where(eq(passwordResetTokensTable.id, record.id));
    }
    res.status(locked ? 429 : 400).json({
      error: locked
        ? "Limite de tentativas excedido. Solicite um novo código."
        : "Código incorreto. Verifique e tente novamente.",
    });
    return;
  }

  // Consome o código SMS e emite um token único temporário para a troca da senha
  if (!hasDatabase) {
    record.usedAt = now;
  } else {
    await db
      .update(passwordResetTokensTable)
      .set({ usedAt: now })
      .where(eq(passwordResetTokensTable.id, record.id));
  }

  await invalidateOpenTokens(record.userId, "session");
  const sessionToken = generateResetToken();
  await createResetRecord({
    userId: record.userId,
    channel: "session",
    targetHash,
    tokenHash: hashSecret(sessionToken),
    ttlMinutes: RESET_SESSION_TTL_MINUTES,
  });

  res.json({ ok: true, resetToken: sessionToken });
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." });
    return;
  }

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`reset:ip:${ip}`, 10, RATE_WINDOW_MS);
  if (!ipLimit.allowed) {
    res.status(429).json({
      error: "Muitas tentativas. Aguarde alguns minutos.",
      retryAfterSeconds: ipLimit.retryAfterSeconds,
    });
    return;
  }

  const { token, newPassword } = parsed.data;
  const tokenHash = hashSecret(token);
  const now = new Date();

  const record = !hasDatabase
    ? memoryStore.passwordResetTokens.find(
        (t) => t.tokenHash === tokenHash && t.channel !== "phone",
      )
    : (
        await db
          .select()
          .from(passwordResetTokensTable)
          .where(eq(passwordResetTokensTable.tokenHash, tokenHash))
          .limit(1)
      )[0];

  if (!record || record.channel === "phone" || record.usedAt || record.expiresAt <= now) {
    res.status(400).json({ error: "Este link ou código expirou ou já foi utilizado." });
    return;
  }

  // Consome o token de forma atômica antes de alterar a senha (evita reuso concorrente)
  if (!hasDatabase) {
    if (record.usedAt) {
      res.status(400).json({ error: "Este link ou código expirou ou já foi utilizado." });
      return;
    }
    record.usedAt = now;
  } else {
    const [consumed] = await db
      .update(passwordResetTokensTable)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokensTable.id, record.id),
          isNull(passwordResetTokensTable.usedAt),
          gt(passwordResetTokensTable.expiresAt, now),
        ),
      )
      .returning({ id: passwordResetTokensTable.id });

    if (!consumed) {
      res.status(400).json({ error: "Este link ou código expirou ou já foi utilizado." });
      return;
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  if (!hasDatabase) {
    const user = memoryStore.users.find((u) => u.id === record.userId);
    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado." });
      return;
    }
    user.passwordHash = passwordHash;
    user.updatedAt = now;
  } else {
    const [updated] = await db
      .update(usersTable)
      .set({ passwordHash, updatedAt: now })
      .where(eq(usersTable.id, record.userId))
      .returning({ id: usersTable.id });

    if (!updated) {
      res.status(404).json({ error: "Usuário não encontrado." });
      return;
    }
  }

  await invalidateOpenTokens(record.userId);

  await createNotification({
    userId: record.userId,
    kind: "conta",
    title: "Senha redefinida",
    description: "A senha da sua conta foi alterada com sucesso. Se não foi você, entre em contato com o suporte.",
    route: "/seguranca",
  });

  res.json({ ok: true });
});

export default router;
