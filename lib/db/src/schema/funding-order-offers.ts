import { pgTable, text, integer, numeric, timestamp, foreignKey } from "drizzle-orm/pg-core";
import { loansTable } from "./loans";
import { investorProfilesTable } from "./investor-profiles";

export const fundingOrderOfferStatusEnum = [
  "pending",
  "accepted",
  "rejected",
  "expired",
  "cancelled_overfund",
] as const;
export type FundingOrderOfferStatus = typeof fundingOrderOfferStatusEnum[number];

export const fundingOrderOffersTable = pgTable(
  "funding_order_offers",
  {
    id:         text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    // Referência direta ao empréstimo — não mais a um slot pré-definido
    loanId:     text("loan_id").notNull(),
    investorId: text("investor_id").notNull(),
    // Chave unificada com `fractions` e `offer_events` após aceite
    fractionId: text("fraction_id"),

    // Range de valor decidido pelo engine para este credor especificamente
    minAmountCents:      integer("min_amount_cents").notNull(),  // mínimo aceitável
    maxAmountCents:      integer("max_amount_cents").notNull(),  // máximo oferecido pelo engine
    // Valor calculado pelo greedy chunking no momento do despacho 1-a-1
    offeredAmountCents:  integer("offered_amount_cents"),
    // Preenchido no aceite com o valor escolhido pelo credor dentro de [min, max]
    acceptedAmountCents: integer("accepted_amount_cents"),

    // Taxa oferecida a este credor especificamente
    ratePct: integer("rate_pct").notNull(),

    status: text("status").$type<FundingOrderOfferStatus>().notNull().default("pending"),

    // ── Timing ───────────────────────────────────────────────────────────────
    sentAt:           timestamp("sent_at").notNull().defaultNow(),
    expiresAt:        timestamp("expires_at").notNull(),
    respondedAt:      timestamp("responded_at"),
    // Preenchido quando o usuário fecha/ignora o push card sem rejeitar
    // a oferta de forma definitiva. Oferta permanece pending e visível
    // na lista; apenas o overlay não é re-exibido.
    pushDismissedAt:  timestamp("push_dismissed_at"),

    // ── Escalonamento ────────────────────────────────────────────────────────
    // 1 = primeira oferta, 2+ = reoferta com taxa maior ou relaxamento de cap
    escalationRound: integer("escalation_round").notNull().default(1),

    // ── Idempotência e Micro-Localização ─────────────────────────────────────
    idempotencyKey:     text("idempotency_key"),
    actionLat:          numeric("action_lat", { precision: 10, scale: 7 }),
    actionLng:          numeric("action_lng", { precision: 10, scale: 7 }),
    actionCity:         text("action_city"),
    actionNeighborhood: text("action_neighborhood"),
    actionCep:          text("action_cep"),
    locationAccuracyM:  numeric("location_accuracy_m", { precision: 10, scale: 2 }),
    geohashH3:          text("geohash_h3"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.loanId],     foreignColumns: [loansTable.id] }).onDelete("cascade"),
    foreignKey({ columns: [t.investorId], foreignColumns: [investorProfilesTable.id] }).onDelete("cascade"),
  ],
);

export type InsertFundingOrderOffer = typeof fundingOrderOffersTable.$inferInsert;
export type FundingOrderOffer = typeof fundingOrderOffersTable.$inferSelect;
