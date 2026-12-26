import { Router } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, hasDatabase, usersTable, revokedTokensTable } from "@workspace/db";
import { signToken, setAuthCookie, extractRawToken, verifyToken, COOKIE_NAME } from "../lib/auth.js";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { ensureWallet } from "../lib/wallet.js";
import { createNotification } from "../lib/notifications.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

const SALT_ROUNDS = 10;

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nome deve ter ao menos 2 caracteres"),
  email: z
    .string()
    .trim()
    .email("E-mail inválido")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8, "Senha deve ter ao menos 8 caracteres"),
});

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("E-mail inválido")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Senha obrigatória"),
});

const checkEmailSchema = z.object({
  email: z.string().trim().email("E-mail inválido"),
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
    const exists = memoryStore.users.some((u) => u.email.toLowerCase() === email);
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

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos", details: parsed.error.issues });
    return;
  }

  const { name, email, password } = parsed.data;

  if (!hasDatabase) {
    const existing = memoryStore.users.find((u) => u.email === email);
    if (existing) {
      res.status(409).json({ error: "E-mail já cadastrado" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date();
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.users.push(user);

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

    const token = signToken({ userId: user.id, email: user.email });
    setAuthCookie(res, token);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email }, token });
    return;
  }

  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (existing.length > 0) {
    res.status(409).json({ error: "E-mail já cadastrado" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [user] = await db
    .insert(usersTable)
    .values({ name, email, passwordHash })
    .returning({ id: usersTable.id, name: usersTable.name, email: usersTable.email });

  await ensureWallet(user.id);
  await createNotification({
    userId: user.id,
    kind: "conta",
    title: "Bem-vindo à Notha",
    description: "Sua conta foi criada. Confira seu limite de crédito ou ative seu perfil de investidor.",
    route: "/(tabs)",
  });

  const token = signToken({ userId: user.id, email: user.email });
  setAuthCookie(res, token);

  res.status(201).json({ user: { id: user.id, name: user.name, email: user.email }, token });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }

  const { email, password } = parsed.data;

  if (!hasDatabase) {
    const user = memoryStore.users.find((u) => u.email === email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: "E-mail ou senha incorretos" });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email });
    setAuthCookie(res, token);
    res.json({ user: { id: user.id, name: user.name, email: user.email }, token });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "E-mail ou senha incorretos" });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email });
  setAuthCookie(res, token);

  res.json({ user: { id: user.id, name: user.name, email: user.email }, token });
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
    res.json({ id: user.id, name: user.name, email: user.email });
    return;
  }

  const [user] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }

  res.json(user);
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

export default router;
