import { pgTable, text, integer, numeric, date, timestamp, foreignKey, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { loansTable } from "./loans";
import { type LoanCycle } from "./loans";

export const loanQuoteStatusEnum = [
  "ABANDONED",
  "CANCELLED",
  "SUBMITTED",
] as const;
export type LoanQuoteStatus = (typeof loanQuoteStatusEnum)[number];

/**
 * Armazena toda simulação/cotação iniciada pelo tomador (inclusive abandonadas e canceladas),
 * vinculando contexto de calendário regional `(calendar_context_date, region_code)` e
 * micro-localização instantânea da solicitação.
 */
export const loanQuotesTable = pgTable(
  "loan_quotes",
  {
    id:                       text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId:                   text("user_id").notNull(),
    loanId:                   text("loan_id"),

    amountCents:              integer("amount_cents").notNull(),
    termDays:                 integer("term_days").notNull(),
    cycle:                    text("cycle").$type<LoanCycle>().notNull(),
    installmentsTotal:        integer("installments_total").notNull(),

    offeredRateBps:           integer("offered_rate_bps").notNull(),
    minStartingLenderRateBps: integer("min_starting_lender_rate_bps").notNull(),
    minPlatformSpreadBps:     integer("min_platform_spread_bps").notNull().default(30),

    status:                   text("status").$type<LoanQuoteStatus>().notNull().default("ABANDONED"),

    // Contexto externo (chave composta date + region_code / city_code)
    calendarContextDate:      date("calendar_context_date"),
    regionCode:               text("region_code").notNull().default("BR"),
    cityCode:                 text("city_code").notNull().default("*"),

    // Micro-localização instantânea no momento da solicitação
    requestLat:               numeric("request_lat", { precision: 10, scale: 7 }),
    requestLng:               numeric("request_lng", { precision: 10, scale: 7 }),
    requestCity:              text("request_city"),
    requestNeighborhood:      text("request_neighborhood"),
    requestCep:               text("request_cep"),
    locationAccuracyM:        numeric("location_accuracy_m", { precision: 10, scale: 2 }),
    geohashH3:                text("geohash_h3"),

    expiresAt:                timestamp("expires_at").notNull(),
    submittedAt:              timestamp("submitted_at"),
    createdAt:                timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.userId], foreignColumns: [usersTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.loanId], foreignColumns: [loansTable.id] }).onDelete("set null"),
    index("loan_quotes_user_status_idx").on(t.userId, t.status),
    index("loan_quotes_calendar_region_idx").on(t.calendarContextDate, t.regionCode, t.cityCode),
    index("loan_quotes_geohash_idx").on(t.geohashH3),
  ],
);

export type InsertLoanQuote = typeof loanQuotesTable.$inferInsert;
export type LoanQuote = typeof loanQuotesTable.$inferSelect;
