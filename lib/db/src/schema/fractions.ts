import { pgTable, text, integer, timestamp, foreignKey, index } from "drizzle-orm/pg-core";
import { loansTable } from "./loans";
import { investorProfilesTable } from "./investor-profiles";
import { fundingOrderOffersTable } from "./funding-order-offers";
import { positionsTable } from "./positions";
import { walletTransactionsTable } from "./wallet-transactions";

export const fractionStatusEnum = [
  "OPEN",
  "FUNDED",
  "CANCELLED",
  "SETTLED",
] as const;
export type FractionStatus = (typeof fractionStatusEnum)[number];

/**
 * Fração contábil canônica do empréstimo (unificada com `offer_events` via `fraction_id`).
 *
 * Cada fração aceita registra exatamente:
 *   - taxa fixa do tomador (`borrower_fixed_rate_bps`)
 *   - taxa aceita pelo credor (`accepted_rate_bps`)
 *   - spread da plataforma (`platform_spread_bps = borrower - accepted`)
 *
 * O split contábil das parcelas e a auditoria usam `fraction_id` como chave inequívoca.
 */
export const fractionsTable = pgTable(
  "fractions",
  {
    id:                   text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    loanId:               text("loan_id").notNull(),
    offerId:              text("offer_id"),
    lenderId:             text("lender_id").notNull(),
    positionId:           text("position_id"),
    walletTransactionId:  text("wallet_transaction_id"),

    amountCents:          integer("amount_cents").notNull(),
    acceptedRateBps:      integer("accepted_rate_bps").notNull(),
    borrowerFixedRateBps: integer("borrower_fixed_rate_bps").notNull(),
    platformSpreadBps:    integer("platform_spread_bps").notNull(),

    round:                integer("round").notNull().default(1),
    status:               text("status").$type<FractionStatus>().notNull().default("OPEN"),

    createdAt:            timestamp("created_at").notNull().defaultNow(),
    fundedAt:             timestamp("funded_at"),
    settledAt:            timestamp("settled_at"),
  },
  (t) => [
    foreignKey({ columns: [t.loanId], foreignColumns: [loansTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.offerId], foreignColumns: [fundingOrderOffersTable.id] }).onDelete("set null"),
    foreignKey({ columns: [t.lenderId], foreignColumns: [investorProfilesTable.id] }).onDelete("restrict"),
    foreignKey({ columns: [t.positionId], foreignColumns: [positionsTable.id] }).onDelete("set null"),
    foreignKey({ columns: [t.walletTransactionId], foreignColumns: [walletTransactionsTable.id] }).onDelete("set null"),
    index("fractions_loan_id_idx").on(t.loanId),
    index("fractions_lender_loan_idx").on(t.lenderId, t.loanId),
    index("fractions_offer_id_idx").on(t.offerId),
  ],
);

export type InsertFraction = typeof fractionsTable.$inferInsert;
export type Fraction = typeof fractionsTable.$inferSelect;
