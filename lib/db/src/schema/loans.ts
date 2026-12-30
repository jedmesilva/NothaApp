import { pgTable, text, integer, timestamp, foreignKey } from "drizzle-orm/pg-core";
import { borrowerProfilesTable } from "./borrower-profiles";

export const loanStatusEnum = [
  "pending_review",
  "funding",
  "active",
  "overdue",
  "settled",
  "cancelled",
] as const;
export type LoanStatus = typeof loanStatusEnum[number];

export const loanAuctionStatusEnum = [
  "DRAFT",
  "OPEN",
  "FUNDING",
  "FUNDED",
  "EXPIRED",
  "CANCELLED",
] as const;
export type LoanAuctionStatus = typeof loanAuctionStatusEnum[number];

export const loanCycleEnum = ["diario", "semanal", "mensal"] as const;
export type LoanCycle = typeof loanCycleEnum[number];

export const loansTable = pgTable(
  "loans",
  {
    id:                      text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    borrowerId:              text("borrower_id").notNull(),
    amountCents:             integer("amount_cents").notNull(),
    // Taxa de juros total × 100 para evitar ponto flutuante (ex: 20% = 2000)
    interestRatePct:         integer("interest_rate_pct").notNull(),
    termDays:                integer("term_days").notNull(),
    cycle:                   text("cycle").$type<LoanCycle>().notNull(),
    installmentsTotal:       integer("installments_total").notNull(),
    status:                  text("status").$type<LoanStatus>().notNull().default("pending_review"),
    contractId:              text("contract_id").notNull().unique(),
    grantedAt:               timestamp("granted_at"),

    // ── Motor de Precificação e Leilão P2P Fracionado ───────────────────────
    auctionStatus:           text("auction_status").$type<LoanAuctionStatus>().notNull().default("DRAFT"),
    remainingAmountCents:    integer("remaining_amount_cents"),
    borrowerFixedRateBps:    integer("borrower_fixed_rate_bps"),
    minPlatformSpreadBps:    integer("min_platform_spread_bps").notNull().default(30),
    minStartingLenderRateBps: integer("min_starting_lender_rate_bps"),
    currentOfferedRateBps:   integer("current_offered_rate_bps"),
    rejectionCount:          integer("rejection_count").notNull().default(0),
    auctionRound:            integer("auction_round").notNull().default(1),
    currentCapLoanBps:       integer("current_cap_loan_bps").notNull().default(1000),
    minChunkSizeCents:       integer("min_chunk_size_cents").notNull().default(10000),
    fundingExpiresAt:        timestamp("funding_expires_at"),

    createdAt:               timestamp("created_at").notNull().defaultNow(),
    updatedAt:               timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.borrowerId], foreignColumns: [borrowerProfilesTable.id] }).onDelete("cascade"),
  ],
);

export type InsertLoan = typeof loansTable.$inferInsert;
export type Loan = typeof loansTable.$inferSelect;
