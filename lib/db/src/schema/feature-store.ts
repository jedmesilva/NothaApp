import {
  pgTable,
  text,
  integer,
  boolean,
  numeric,
  jsonb,
  timestamp,
  foreignKey,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { borrowerProfilesTable } from "./borrower-profiles";
import { investorProfilesTable } from "./investor-profiles";

export const userRoleTypeEnum = ["BORROWER_ONLY", "LENDER_ONLY", "HYBRID"] as const;
export type UserRoleType = (typeof userRoleTypeEnum)[number];

export interface RegisteredAddressGeo {
  cep?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  regiao_ibge?: string | null;
  home_lat?: number | null;
  home_lng?: number | null;
}

/**
 * Bloco A — Perfil Unificado do Usuário (`user_metrics`).
 * Atualizado de forma síncrona em `wallet_balance_available_cents` nas transações críticas.
 */
export const userMetricsTable = pgTable(
  "user_metrics",
  {
    userId:                      text("user_id").primaryKey(),
    roleType:                    text("role_type").$type<UserRoleType>().notNull().default("BORROWER_ONLY"),
    walletBalanceAvailableCents: integer("wallet_balance_available_cents").notNull().default(0),
    isQualifiedInvestor:         boolean("is_qualified_investor").notNull().default(false),
    registeredAddressGeo:        jsonb("registered_address_geo").$type<RegisteredAddressGeo>().notNull().default({}),
    createdAtBorrower:           timestamp("created_at_borrower"),
    createdAtLender:             timestamp("created_at_lender"),
    createdAt:                   timestamp("created_at").notNull().defaultNow(),
    updatedAt:                   timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
  ],
);

/**
 * Bloco B — Features do Tomador (`borrower_features`).
 * Atualização assíncrona / batch a partir de logs imutáveis.
 */
export const borrowerFeaturesTable = pgTable(
  "borrower_features",
  {
    borrowerId:             text("borrower_id").primaryKey(),
    creditLimitTotalCents:  integer("credit_limit_total_cents").notNull().default(0),
    limitUtilizationPctAvg: numeric("limit_utilization_pct_avg", { precision: 6, scale: 4 }).notNull().default("0"),
    reqAmountMinCents:      integer("req_amount_min_cents").notNull().default(0),
    reqAmountAvgCents:      integer("req_amount_avg_cents").notNull().default(0),
    reqAmountMaxCents:      integer("req_amount_max_cents").notNull().default(0),
    fundedAmountMinCents:   integer("funded_amount_min_cents").notNull().default(0),
    fundedAmountAvgCents:   integer("funded_amount_avg_cents").notNull().default(0),
    fundedAmountMaxCents:   integer("funded_amount_max_cents").notNull().default(0),
    termDaysMin:            integer("term_days_min").notNull().default(0),
    termDaysAvg:            integer("term_days_avg").notNull().default(0),
    termDaysMax:            integer("term_days_max").notNull().default(0),
    totalRequestedCents:    integer("total_requested_cents").notNull().default(0),
    totalFundedCents:       integer("total_funded_cents").notNull().default(0),
    fundingRatio:           numeric("funding_ratio", { precision: 6, scale: 4 }).notNull().default("0"),
    draftAbandonedCount:    integer("draft_abandoned_count").notNull().default(0),
    avgRateOnAbandonedBps:  integer("avg_rate_on_abandoned_bps").notNull().default(0),
    cancelRate:             numeric("cancel_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    interestRatePaidMinBps: integer("interest_rate_paid_min_bps").notNull().default(0),
    interestRatePaidAvgBps: integer("interest_rate_paid_avg_bps").notNull().default(0),
    interestRatePaidMaxBps: integer("interest_rate_paid_max_bps").notNull().default(0),
    currentRiskScore:       integer("current_risk_score").notNull().default(500),
    loanRequestFreqDays:    numeric("loan_request_freq_days", { precision: 8, scale: 2 }).notNull().default("0"),
    preferredHourBucket:    integer("preferred_hour_bucket"),
    preferredWeekday:       integer("preferred_weekday"),
    installmentOnTimeRate:  numeric("installment_on_time_rate", { precision: 6, scale: 4 }).notNull().default("1"),
    loanPaidOffRate:        numeric("loan_paid_off_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    installmentLateRate:    numeric("installment_late_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    loanLateRate:           numeric("loan_late_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    defaultRate:            numeric("default_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    avgDaysToCure:          numeric("avg_days_to_cure", { precision: 8, scale: 2 }).notNull().default("0"),
    updatedAt:              timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.borrowerId], foreignColumns: [borrowerProfilesTable.id] }).onDelete("cascade"),
  ],
);

/**
 * Bloco C — Features do Credor (`lender_features`).
 * Atualização assíncrona / batch a partir de `offer_events`.
 */
export const lenderFeaturesTable = pgTable(
  "lender_features",
  {
    lenderId:                text("lender_id").primaryKey(),
    acceptRate:              numeric("accept_rate", { precision: 6, scale: 4 }).notNull().default("0.5"),
    rejectRate:              numeric("reject_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    inactionRate:            numeric("inaction_rate", { precision: 6, scale: 4 }).notNull().default("0"),
    acceptedAmountMinCents:  integer("accepted_amount_min_cents").notNull().default(10000),
    acceptedAmountAvgCents:  integer("accepted_amount_avg_cents").notNull().default(0),
    acceptedAmountMaxCents:  integer("accepted_amount_max_cents").notNull().default(1500000),
    rejectedAmountMinCents:  integer("rejected_amount_min_cents").notNull().default(0),
    rejectedAmountAvgCents:  integer("rejected_amount_avg_cents").notNull().default(0),
    rejectedAmountMaxCents:  integer("rejected_amount_max_cents").notNull().default(0),
    acceptedRateMinBps:      integer("accepted_rate_min_bps").notNull().default(0),
    acceptedRateAvgBps:      integer("accepted_rate_avg_bps").notNull().default(0),
    acceptedRateMaxBps:      integer("accepted_rate_max_bps").notNull().default(0),
    rejectedRateAvgBps:      integer("rejected_rate_avg_bps").notNull().default(0),
    totalInvestedCents:      integer("total_invested_cents").notNull().default(0),
    totalRejectedCents:      integer("total_rejected_cents").notNull().default(0),
    totalInactionCents:      integer("total_inaction_cents").notNull().default(0),
    totalOffersSent:         integer("total_offers_sent").notNull().default(0),
    totalAccepted:           integer("total_accepted").notNull().default(0),
    totalRejected:           integer("total_rejected").notNull().default(0),
    totalInaction:           integer("total_inaction").notNull().default(0),
    updatedAt:               timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.lenderId], foreignColumns: [investorProfilesTable.id] }).onDelete("cascade"),
  ],
);

/**
 * Bloco D — Relacionamento Direto (`pair_metrics`).
 * Chave composta: (lender_id, borrower_id).
 * `active_open_balance_cents` atualizado atomicamente (síncrono) no aceite/quitação para
 * blindar o teto regulatório SEP (R$ 15.000,00 para não qualificados).
 * `pair_relationship_score` atualizado em batch/assíncrono.
 */
export const pairMetricsTable = pgTable(
  "pair_metrics",
  {
    lenderId:                   text("lender_id").notNull(),
    borrowerId:                 text("borrower_id").notNull(),
    activeOpenBalanceCents:     integer("active_open_balance_cents").notNull().default(0),
    totalVolumeTransactedCents: integer("total_volume_transacted_cents").notNull().default(0),
    loansCount:                 integer("loans_count").notNull().default(0),
    ordersCount:                integer("orders_count").notNull().default(0),
    onTimeRatio:                numeric("on_time_ratio", { precision: 6, scale: 4 }).notNull().default("1"),
    delayOrRejectPenalty:       numeric("delay_or_reject_penalty", { precision: 6, scale: 4 }).notNull().default("0"),
    pairRelationshipScore:      numeric("pair_relationship_score", { precision: 5, scale: 4 }).notNull().default("0.5000"),
    updatedAt:                  timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.lenderId, t.borrowerId] }),
    foreignKey({ columns: [t.lenderId], foreignColumns: [investorProfilesTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.borrowerId], foreignColumns: [borrowerProfilesTable.id] }).onDelete("cascade"),
    index("pair_metrics_borrower_idx").on(t.borrowerId),
  ],
);

/**
 * Chaves de idempotência para operações financeiras de oferta (`accept` / `reject`).
 */
export const idempotencyKeysTable = pgTable(
  "idempotency_keys",
  {
    key:          text("key").primaryKey(),
    scope:        text("scope").notNull(),
    userId:       text("user_id").notNull(),
    offerId:      text("offer_id"),
    requestHash:  text("request_hash").notNull(),
    statusCode:   integer("status_code").notNull(),
    responseBody: jsonb("response_body").$type<Record<string, unknown>>().notNull(),
    createdAt:    timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("idempotency_keys_user_scope_idx").on(t.userId, t.scope),
  ],
);

export type UserMetrics = typeof userMetricsTable.$inferSelect;
export type BorrowerFeatures = typeof borrowerFeaturesTable.$inferSelect;
export type LenderFeatures = typeof lenderFeaturesTable.$inferSelect;
export type PairMetrics = typeof pairMetricsTable.$inferSelect;
export type IdempotencyKeyRecord = typeof idempotencyKeysTable.$inferSelect;
