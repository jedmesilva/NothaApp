import { Router } from "express";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, hasDatabase, notificationsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { memoryStore } from "../lib/memory-store.js";

const router = Router();

// GET /api/notifications
router.get("/", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;

  if (!hasDatabase) {
    const userItems = memoryStore.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const unreadCount = userItems.filter((n) => n.readAt === null).length;
    res.json({ notifications: userItems.slice(0, 50), unreadCount });
    return;
  }

  const [notifications, unreadRows] = await Promise.all([
    db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, userId))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50),
    db
      .select({ id: notificationsTable.id })
      .from(notificationsTable)
      .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt))),
  ]);

  res.json({ notifications, unreadCount: unreadRows.length });
});

// PATCH /api/notifications/read-all
router.patch("/read-all", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const now = new Date();

  if (!hasDatabase) {
    let updatedCount = 0;
    for (const n of memoryStore.notifications) {
      if (n.userId === userId && n.readAt === null) {
        n.readAt = now;
        updatedCount += 1;
      }
    }
    res.json({ updatedCount });
    return;
  }

  const updated = await db
    .update(notificationsTable)
    .set({ readAt: now })
    .where(and(eq(notificationsTable.userId, userId), isNull(notificationsTable.readAt)))
    .returning({ id: notificationsTable.id });

  res.json({ updatedCount: updated.length });
});

// PATCH /api/notifications/:id/read
router.patch("/:id/read", requireAuth, async (req, res) => {
  const { userId } = (req as AuthRequest).user;
  const id = req.params["id"] as string;
  const now = new Date();

  if (!hasDatabase) {
    const item = memoryStore.notifications.find((n) => n.id === id && n.userId === userId);
    if (!item) {
      res.status(404).json({ error: "Notificação não encontrada" });
      return;
    }
    if (!item.readAt) {
      item.readAt = now;
    }
    res.json({ notification: item });
    return;
  }

  const [existing] = await db
    .select()
    .from(notificationsTable)
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, userId)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Notificação não encontrada" });
    return;
  }

  if (existing.readAt) {
    res.json({ notification: existing });
    return;
  }

  const [updated] = await db
    .update(notificationsTable)
    .set({ readAt: now })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, userId)))
    .returning();

  res.json({ notification: updated });
});

export default router;
