import { pgTable, text, integer, numeric, timestamp, foreignKey, index } from "drizzle-orm/pg-core";
import { loansTable } from "./loans";
import { investorProfilesTable } from "./investor-profiles";
import { fundingOrderOffersTable } from "./funding-order-offers";
import { fractionsTable } from "./fractions";

export const offerEventStatusEnum = [
  "SENT",
  "ACCEPTED",
  "REJECTED",
  "INACTIVE_EXPIRED",
  "CANCELLED_OVERFUND",
] as const;
export type OfferEventStatus = (typeof offerEventStatusEnum)[number];

/**
 * Log imutável (append-only) de eventos de oferta P2P.
 * Alinhado com `fractions` (`fraction_id`) e `funding_order_offers` (`offer_id`).
 * Nunca sobrescreve histórico — cada transição gera uma nova linha auditável.
 */
export const offerEventsTable = pgTable(
  "offer_events",
  {
    id:                 text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    offerId:            text("offer_id").notNull(),
    fractionId:         text("fraction_id"),
    loanId:             text("loan_id").notNull(),
    lenderId:           text("lender_id").notNull(),

    offerAmountCents:   integer("offer_amount_cents").notNull(),
    offeredRateBps:     integer("offered_rate_bps").notNull(),
    round:              integer("round").notNull().default(1),

    status:             text("status").$type<OfferEventStatus>().notNull().default("SENT"),
    dispatchedAt:       timestamp("dispatched_at").notNull().defaultNow(),
    expiresAt:          timestamp("expires_at").notNull(),
    respondedAt:        timestamp("responded_at"),

    idempotencyKey:     text("idempotency_key"),

    // Micro-localização instantânea no momento da ação do credor (LGPD: usar geohash/H3 para analytics)
    actionLat:          numeric("action_lat", { precision: 10, scale: 7 }),
    actionLng:          numeric("action_lng", { precision: 10, scale: 7 }),
    actionCity:         text("action_city"),
    actionNeighborhood: text("action_neighborhood"),
    actionCep:          text("action_cep"),
    locationAccuracyM:  numeric("location_accuracy_m", { precision: 10, scale: 2 }),
    geohashH3:          text("geohash_h3"),

    createdAt:          timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.offerId], foreignColumns: [fundingOrderOffersTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.fractionId], foreignColumns: [fractionsTable.id] }).onDelete("set null"),
    foreignKey({ columns: [t.loanId], foreignColumns: [loansTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.lenderId], foreignColumns: [investorProfilesTable.id] }).onDelete("cascade"),
    index("offer_events_lender_loan_status_idx").on(t.lenderId, t.loanId, t.status),
    index("offer_events_offer_id_idx").on(t.offerId),
    index("offer_events_loan_status_idx").on(t.loanId, t.status),
    index("offer_events_geohash_idx").on(t.geohashH3),
  ],
);

export type InsertOfferEvent = typeof offerEventsTable.$inferInsert;
export type OfferEvent = typeof offerEventsTable.$inferSelect;
