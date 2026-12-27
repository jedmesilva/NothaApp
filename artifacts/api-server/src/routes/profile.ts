import { Router } from "express";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, hasDatabase, usersTable, userProfilesTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { memoryStore } from "../lib/memory-store.js";
import { formatPhoneBR, isValidPhoneBR, normalizePhoneBR } from "../lib/messaging.js";

const router = Router();

const updateProfileSchema = z.object({
  name:         z.string().trim().min(2, "Nome deve ter ao menos 2 caracteres").optional(),
  email:        z.string().trim().email("E-mail inválido").transform((v) => v.toLowerCase()).optional(),
  cpf:          z.string().optional(),
  birthDate:    z.string().optional(),
  phone:        z.string().trim().nullable().optional(),
  zipCode:      z.string().optional(),
  street:       z.string().optional(),
  streetNumber: z.string().optional(),
  complement:   z.string().optional(),
  neighborhood: z.string().optional(),
  city:         z.string().optional(),
  state:        z.string().length(2, "Estado deve ter 2 letras").optional(),
});

function serializeProfileUser(u: {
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

// GET /api/profile
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const u = memoryStore.users.find((x) => x.id === userId);
    if (!u) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }
    const profile = memoryStore.userProfiles.find((p) => p.userId === userId) ?? null;
    res.json({ user: serializeProfileUser(u), profile });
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

  const [profile] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId))
    .limit(1);

  res.json({ user: serializeProfileUser(user), profile: profile ?? null });
});

// PUT /api/profile
router.put("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Dados inválidos",
      details: parsed.error.issues,
    });
    return;
  }

  const { name, email, phone, ...restProfileFields } = parsed.data;
  const phoneProvided = phone !== undefined;
  const normalizedPhone = phoneProvided && phone ? normalizePhoneBR(phone) : null;

  if (phoneProvided && phone && !isValidPhoneBR(phone)) {
    res.status(400).json({ error: "Digite um telefone válido com DDD." });
    return;
  }

  const formattedPhone = normalizedPhone ? formatPhoneBR(normalizedPhone) : null;
  const profileFields: Record<string, unknown> = {
    ...restProfileFields,
    ...(phoneProvided ? { phone: formattedPhone } : {}),
  };

  if (!hasDatabase) {
    const u = memoryStore.users.find((x) => x.id === userId);
    if (!u) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }

    if (phoneProvided && normalizedPhone === null && !email && !u.email) {
      res.status(400).json({ error: "Adicione um e-mail antes de remover seu telefone." });
      return;
    }

    if (email && email !== u.email) {
      const taken = memoryStore.users.some((x) => x.id !== userId && x.email?.toLowerCase() === email);
      if (taken) {
        res.status(409).json({ error: "E-mail já cadastrado por outra conta." });
        return;
      }
      u.email = email;
      u.emailVerifiedAt = null;
      u.updatedAt = new Date();
    }

    if (phoneProvided && normalizedPhone !== u.phone) {
      if (normalizedPhone) {
        const taken = memoryStore.users.some(
          (x) => x.id !== userId && x.phone && normalizePhoneBR(x.phone) === normalizedPhone,
        );
        if (taken) {
          res.status(409).json({ error: "Telefone já cadastrado por outra conta." });
          return;
        }
      }
      u.phone = normalizedPhone;
      u.phoneVerifiedAt = null;
      u.updatedAt = new Date();
    }

    if (name) {
      u.name = name;
      u.updatedAt = new Date();
    }
    let profile = memoryStore.userProfiles.find((p) => p.userId === userId) ?? null;
    if (Object.keys(profileFields).length > 0) {
      if (profile) {
        Object.assign(profile, profileFields, { updatedAt: new Date() });
      } else {
        profile = { userId, ...profileFields, updatedAt: new Date() };
        memoryStore.userProfiles.push(profile);
      }
    }
    res.json({ user: serializeProfileUser(u), profile });
    return;
  }

  const [currentUser] = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      phone: usersTable.phone,
    })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!currentUser) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }

  if (phoneProvided && normalizedPhone === null && !email && !currentUser.email) {
    res.status(400).json({ error: "Adicione um e-mail antes de remover seu telefone." });
    return;
  }

  const userUpdates: Partial<typeof usersTable.$inferInsert> = {};
  if (name) userUpdates.name = name;

  if (email && email !== currentUser.email) {
    const taken = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, email), ne(usersTable.id, userId)))
      .limit(1);
    if (taken.length > 0) {
      res.status(409).json({ error: "E-mail já cadastrado por outra conta." });
      return;
    }
    userUpdates.email = email;
    userUpdates.emailVerifiedAt = null;
  }

  if (phoneProvided && normalizedPhone !== currentUser.phone) {
    if (normalizedPhone) {
      const taken = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(and(eq(usersTable.phone, normalizedPhone), ne(usersTable.id, userId)))
        .limit(1);
      if (taken.length > 0) {
        res.status(409).json({ error: "Telefone já cadastrado por outra conta." });
        return;
      }
    }
    userUpdates.phone = normalizedPhone;
    userUpdates.phoneVerifiedAt = null;
  }

  if (Object.keys(userUpdates).length > 0) {
    await db
      .update(usersTable)
      .set({ ...userUpdates, updatedAt: new Date() })
      .where(eq(usersTable.id, userId));
  }

  if (Object.keys(profileFields).length > 0) {
    await db
      .insert(userProfilesTable)
      .values({ userId, ...profileFields, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: userProfilesTable.userId,
        set: { ...profileFields, updatedAt: new Date() },
      });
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

  const [profile] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId))
    .limit(1);

  res.json({ user: serializeProfileUser(user), profile: profile ?? null });
});

export default router;
