import { pgTable, text, timestamp, foreignKey, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const notificationKindEnum = [
  "vencimento",
  "transferencia",
  "deposito",
  "oferta",
  "emprestimo",
  "conta",
] as const;

export type NotificationKind = typeof notificationKindEnum[number];

export const notificationsTable = pgTable(
  "notifications",
  {
    id:          text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId:      text("user_id").notNull(),
    kind:        text("kind").$type<NotificationKind>().notNull(),
    title:       text("title").notNull(),
    description: text("description").notNull(),
    route:       text("route"),
    readAt:      timestamp("read_at"),
    createdAt:   timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
    index("notifications_user_id_created_at_idx").on(t.userId, t.createdAt),
  ],
);

export type InsertNotification = typeof notificationsTable.$inferInsert;
export type Notification = typeof notificationsTable.$inferSelect;
