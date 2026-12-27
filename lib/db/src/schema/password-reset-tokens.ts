import { pgTable, text, integer, timestamp, index, foreignKey } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type PasswordResetChannel = "email" | "phone" | "session";

export const passwordResetTokensTable = pgTable(
  "password_reset_tokens",
  {
    id:          text("id").primaryKey(),
    userId:      text("user_id").notNull(),
    channel:     text("channel").$type<PasswordResetChannel>().notNull(),
    targetHash:  text("target_hash").notNull(),
    tokenHash:   text("token_hash").notNull(),
    attempts:    integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    expiresAt:   timestamp("expires_at").notNull(),
    usedAt:      timestamp("used_at"),
    createdAt:   timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
    index("password_reset_tokens_token_hash_idx").on(t.tokenHash),
    index("password_reset_tokens_user_channel_idx").on(t.userId, t.channel),
  ],
);

export type PasswordResetToken = typeof passwordResetTokensTable.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokensTable.$inferInsert;
