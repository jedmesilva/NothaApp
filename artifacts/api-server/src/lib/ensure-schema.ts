import { hasDatabase, pool } from "@workspace/db";
import { logger } from "./logger.js";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "users" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "email" text,
  "phone" text,
  "email_verified_at" timestamp,
  "phone_verified_at" timestamp,
  "password_hash" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "users_email_unique" UNIQUE("email")
);
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified_at" timestamp;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_at" timestamp;
CREATE UNIQUE INDEX IF NOT EXISTS "users_phone_unique_idx" ON "users" ("phone") WHERE "phone" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "revoked_tokens" (
  "jti" text PRIMARY KEY NOT NULL,
  "expires_at" timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_profiles" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "cpf" text,
  "birth_date" date,
  "phone" text,
  "zip_code" text,
  "street" text,
  "street_number" text,
  "complement" text,
  "neighborhood" text,
  "city" text,
  "state" char(2),
  "registered_address_geo" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "user_profiles_cpf_unique" UNIQUE("cpf")
);
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "registered_address_geo" jsonb DEFAULT '{}'::jsonb NOT NULL;

CREATE TABLE IF NOT EXISTS "wallets" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "parent_wallet_id" text REFERENCES "wallets"("id") ON DELETE set null,
  "type" text DEFAULT 'main' NOT NULL,
  "balance_cents" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "wallets_user_id_idx" ON "wallets" ("user_id");

CREATE TABLE IF NOT EXISTS "wallet_transactions" (
  "id" text PRIMARY KEY NOT NULL,
  "wallet_id" text NOT NULL REFERENCES "wallets"("id") ON DELETE cascade,
  "type" text NOT NULL,
  "direction" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "pix_key" text,
  "description" text,
  "reference_id" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "borrower_profiles" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
  "status" text DEFAULT 'pending_review' NOT NULL,
  "document_status" text DEFAULT 'pending' NOT NULL,
  "document_rejection_reason" text,
  "credit_limit_cents" integer DEFAULT 0 NOT NULL,
  "used_credit_cents" integer DEFAULT 0 NOT NULL,
  "credit_score" integer,
  "risk_tier" text,
  "monthly_income_cents" integer,
  "occupation" text,
  "total_loans" integer DEFAULT 0 NOT NULL,
  "total_borrowed_cents" integer DEFAULT 0 NOT NULL,
  "total_defaulted" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "investor_profiles" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
  "status" text DEFAULT 'pending_review' NOT NULL,
  "investor_type" text DEFAULT 'retail' NOT NULL,
  "is_qualified_investor" boolean DEFAULT false NOT NULL,
  "document_status" text DEFAULT 'pending' NOT NULL,
  "document_rejection_reason" text,
  "max_exposure_cents" integer,
  "auto_invest_enabled" boolean DEFAULT false NOT NULL,
  "auto_invest_max_per_loan_cents" integer,
  "preferred_cycles" jsonb,
  "preferred_risk_tiers" jsonb,
  "total_invested_cents" integer DEFAULT 0 NOT NULL,
  "total_returns_cents" integer DEFAULT 0 NOT NULL,
  "total_defaulted_cents" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "investor_profiles" ADD COLUMN IF NOT EXISTS "is_qualified_investor" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "loans" (
  "id" text PRIMARY KEY NOT NULL,
  "borrower_id" text NOT NULL REFERENCES "borrower_profiles"("id") ON DELETE cascade,
  "amount_cents" integer NOT NULL,
  "interest_rate_pct" integer NOT NULL,
  "term_days" integer NOT NULL,
  "cycle" text NOT NULL,
  "installments_total" integer NOT NULL,
  "status" text DEFAULT 'pending_review' NOT NULL,
  "contract_id" text NOT NULL UNIQUE,
  "granted_at" timestamp,
  "auction_status" text DEFAULT 'DRAFT' NOT NULL,
  "remaining_amount_cents" integer,
  "borrower_fixed_rate_bps" integer,
  "min_platform_spread_bps" integer DEFAULT 30 NOT NULL,
  "min_starting_lender_rate_bps" integer,
  "current_offered_rate_bps" integer,
  "rejection_count" integer DEFAULT 0 NOT NULL,
  "auction_round" integer DEFAULT 1 NOT NULL,
  "current_cap_loan_bps" integer DEFAULT 1000 NOT NULL,
  "min_chunk_size_cents" integer DEFAULT 10000 NOT NULL,
  "funding_expires_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "auction_status" text DEFAULT 'DRAFT' NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "remaining_amount_cents" integer;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "borrower_fixed_rate_bps" integer;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "min_platform_spread_bps" integer DEFAULT 30 NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "min_starting_lender_rate_bps" integer;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "current_offered_rate_bps" integer;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "rejection_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "auction_round" integer DEFAULT 1 NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "current_cap_loan_bps" integer DEFAULT 1000 NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "min_chunk_size_cents" integer DEFAULT 10000 NOT NULL;
ALTER TABLE "loans" ADD COLUMN IF NOT EXISTS "funding_expires_at" timestamp;

CREATE TABLE IF NOT EXISTS "funding_order_offers" (
  "id" text PRIMARY KEY NOT NULL,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "investor_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "fraction_id" text,
  "min_amount_cents" integer NOT NULL,
  "max_amount_cents" integer NOT NULL,
  "offered_amount_cents" integer,
  "accepted_amount_cents" integer,
  "rate_pct" integer NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "sent_at" timestamp DEFAULT now() NOT NULL,
  "expires_at" timestamp NOT NULL,
  "responded_at" timestamp,
  "push_dismissed_at" timestamp,
  "escalation_round" integer DEFAULT 1 NOT NULL,
  "idempotency_key" text,
  "action_lat" numeric(10,7),
  "action_lng" numeric(10,7),
  "action_city" text,
  "action_neighborhood" text,
  "action_cep" text,
  "location_accuracy_m" numeric(10,2),
  "geohash_h3" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "push_dismissed_at" timestamp;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "fraction_id" text;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "offered_amount_cents" integer;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "idempotency_key" text;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "action_lat" numeric(10,7);
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "action_lng" numeric(10,7);
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "action_city" text;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "action_neighborhood" text;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "action_cep" text;
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "location_accuracy_m" numeric(10,2);
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "geohash_h3" text;

CREATE TABLE IF NOT EXISTS "loan_installments" (
  "id" text PRIMARY KEY NOT NULL,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "installment_number" integer NOT NULL,
  "due_date" date NOT NULL,
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "paid_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "installment_payments" (
  "id" text PRIMARY KEY NOT NULL,
  "installment_id" text NOT NULL REFERENCES "loan_installments"("id") ON DELETE cascade,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "amount_cents" integer NOT NULL,
  "paid_at" timestamp DEFAULT now() NOT NULL,
  "wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "positions" (
  "id" text PRIMARY KEY NOT NULL,
  "funding_order_offer_id" text REFERENCES "funding_order_offers"("id") ON DELETE restrict,
  "parent_position_id" text REFERENCES "positions"("id") ON DELETE set null,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE restrict,
  "investor_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE restrict,
  "principal_balance_cents" integer NOT NULL,
  "original_principal_cents" integer NOT NULL,
  "total_returned_cents" integer DEFAULT 0 NOT NULL,
  "rate_pct" integer NOT NULL,
  "wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "status" text DEFAULT 'reserved' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "positions_loan_investor_idx" ON "positions" ("loan_id", "investor_id");
CREATE INDEX IF NOT EXISTS "positions_investor_idx" ON "positions" ("investor_id");

CREATE TABLE IF NOT EXISTS "installment_payment_distributions" (
  "id" text PRIMARY KEY NOT NULL,
  "installment_payment_id" text NOT NULL REFERENCES "installment_payments"("id") ON DELETE cascade,
  "position_id" text NOT NULL REFERENCES "positions"("id") ON DELETE restrict,
  "investor_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE restrict,
  "amount_cents" integer NOT NULL,
  "interest_cents" integer NOT NULL,
  "principal_cents" integer NOT NULL,
  "wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "distributed_at" timestamp DEFAULT now() NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "loan_events" (
  "id" text PRIMARY KEY NOT NULL,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "event_type" text NOT NULL,
  "actor_id" text,
  "actor_type" text DEFAULT 'system' NOT NULL,
  "payload" jsonb,
  "occurred_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "loan_events_loan_id_occurred_at_idx" ON "loan_events" ("loan_id", "occurred_at");
CREATE INDEX IF NOT EXISTS "loan_events_event_type_idx" ON "loan_events" ("event_type");

CREATE TABLE IF NOT EXISTS "credit_limit_history" (
  "id" text PRIMARY KEY NOT NULL,
  "borrower_id" text NOT NULL REFERENCES "borrower_profiles"("id") ON DELETE cascade,
  "previous_limit_cents" integer NOT NULL,
  "new_limit_cents" integer NOT NULL,
  "reason" text NOT NULL,
  "note" text,
  "changed_by_user_id" text REFERENCES "users"("id") ON DELETE set null,
  "occurred_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "credit_limit_history_borrower_id_occurred_at_idx" ON "credit_limit_history" ("borrower_id", "occurred_at");

CREATE TABLE IF NOT EXISTS "position_transfer_orders" (
  "id" text PRIMARY KEY NOT NULL,
  "position_id" text NOT NULL REFERENCES "positions"("id") ON DELETE cascade,
  "offered_amount_cents" integer NOT NULL,
  "remaining_amount_cents" integer NOT NULL,
  "price_cents" integer NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "position_transfers" (
  "id" text PRIMARY KEY NOT NULL,
  "order_id" text NOT NULL REFERENCES "position_transfer_orders"("id") ON DELETE restrict,
  "source_position_id" text NOT NULL REFERENCES "positions"("id") ON DELETE restrict,
  "destination_position_id" text NOT NULL REFERENCES "positions"("id") ON DELETE restrict,
  "amount_cents" integer NOT NULL,
  "price_cents" integer NOT NULL,
  "debit_wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "credit_wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "executed_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "push_tokens" (
  "id" text PRIMARY KEY NOT NULL,
  "investor_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "token" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "push_tokens_token_idx" ON "push_tokens" ("token");
CREATE INDEX IF NOT EXISTS "push_tokens_investor_id_idx" ON "push_tokens" ("investor_id");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "description" text NOT NULL,
  "route" text,
  "read_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "notifications_user_id_created_at_idx" ON "notifications" ("user_id", "created_at");

CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "channel" text NOT NULL,
  "target_hash" text NOT NULL,
  "token_hash" text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 5 NOT NULL,
  "expires_at" timestamp NOT NULL,
  "used_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "password_reset_tokens_token_hash_idx" ON "password_reset_tokens" ("token_hash");
CREATE INDEX IF NOT EXISTS "password_reset_tokens_user_channel_idx" ON "password_reset_tokens" ("user_id", "channel");

CREATE TABLE IF NOT EXISTS "fractions" (
  "id" text PRIMARY KEY NOT NULL,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "offer_id" text REFERENCES "funding_order_offers"("id") ON DELETE set null,
  "lender_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE restrict,
  "position_id" text REFERENCES "positions"("id") ON DELETE set null,
  "wallet_transaction_id" text REFERENCES "wallet_transactions"("id") ON DELETE set null,
  "amount_cents" integer NOT NULL CHECK ("amount_cents" > 0),
  "accepted_rate_bps" integer NOT NULL CHECK ("accepted_rate_bps" >= 0),
  "borrower_fixed_rate_bps" integer NOT NULL CHECK ("borrower_fixed_rate_bps" >= 0),
  "platform_spread_bps" integer NOT NULL CHECK ("platform_spread_bps" >= 0),
  "round" integer DEFAULT 1 NOT NULL,
  "status" text DEFAULT 'OPEN' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "funded_at" timestamp,
  "settled_at" timestamp
);
CREATE INDEX IF NOT EXISTS "fractions_loan_id_idx" ON "fractions" ("loan_id");
CREATE INDEX IF NOT EXISTS "fractions_lender_loan_idx" ON "fractions" ("lender_id", "loan_id");
CREATE INDEX IF NOT EXISTS "fractions_offer_id_idx" ON "fractions" ("offer_id");

CREATE TABLE IF NOT EXISTS "offer_events" (
  "id" text PRIMARY KEY NOT NULL,
  "offer_id" text NOT NULL REFERENCES "funding_order_offers"("id") ON DELETE cascade,
  "fraction_id" text REFERENCES "fractions"("id") ON DELETE set null,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "lender_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "offer_amount_cents" integer NOT NULL CHECK ("offer_amount_cents" > 0),
  "offered_rate_bps" integer NOT NULL CHECK ("offered_rate_bps" >= 0),
  "round" integer DEFAULT 1 NOT NULL,
  "status" text DEFAULT 'SENT' NOT NULL,
  "dispatched_at" timestamp DEFAULT now() NOT NULL,
  "expires_at" timestamp NOT NULL,
  "responded_at" timestamp,
  "idempotency_key" text,
  "action_lat" numeric(10,7),
  "action_lng" numeric(10,7),
  "action_city" text,
  "action_neighborhood" text,
  "action_cep" text,
  "location_accuracy_m" numeric(10,2),
  "geohash_h3" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "offer_events_lender_loan_status_idx" ON "offer_events" ("lender_id", "loan_id", "status");
CREATE INDEX IF NOT EXISTS "offer_events_offer_id_idx" ON "offer_events" ("offer_id");
CREATE INDEX IF NOT EXISTS "offer_events_loan_status_idx" ON "offer_events" ("loan_id", "status");
CREATE INDEX IF NOT EXISTS "offer_events_geohash_idx" ON "offer_events" ("geohash_h3");
CREATE UNIQUE INDEX IF NOT EXISTS "offer_events_idempotency_unique_idx"
  ON "offer_events" ("idempotency_key", "status")
  WHERE "idempotency_key" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "loan_quotes" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "loan_id" text REFERENCES "loans"("id") ON DELETE set null,
  "amount_cents" integer NOT NULL,
  "term_days" integer NOT NULL,
  "cycle" text NOT NULL,
  "installments_total" integer NOT NULL,
  "offered_rate_bps" integer NOT NULL,
  "min_starting_lender_rate_bps" integer NOT NULL,
  "min_platform_spread_bps" integer DEFAULT 30 NOT NULL,
  "status" text DEFAULT 'ABANDONED' NOT NULL,
  "calendar_context_date" date,
  "region_code" text DEFAULT 'BR' NOT NULL,
  "city_code" text DEFAULT '*' NOT NULL,
  "request_lat" numeric(10,7),
  "request_lng" numeric(10,7),
  "request_city" text,
  "request_neighborhood" text,
  "request_cep" text,
  "location_accuracy_m" numeric(10,2),
  "geohash_h3" text,
  "expires_at" timestamp NOT NULL,
  "submitted_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "loan_quotes_user_status_idx" ON "loan_quotes" ("user_id", "status");
CREATE INDEX IF NOT EXISTS "loan_quotes_calendar_region_idx" ON "loan_quotes" ("calendar_context_date", "region_code", "city_code");
CREATE INDEX IF NOT EXISTS "loan_quotes_geohash_idx" ON "loan_quotes" ("geohash_h3");

CREATE TABLE IF NOT EXISTS "calendar_context" (
  "date" date NOT NULL,
  "region_code" text DEFAULT 'BR' NOT NULL,
  "city_code" text DEFAULT '*' NOT NULL,
  "is_holiday" boolean DEFAULT false NOT NULL,
  "holiday_scope" text,
  "holiday_name" text,
  "is_payday_window" boolean DEFAULT false NOT NULL,
  "seasonality_tag" text,
  "selic_bps" integer,
  "cdi_bps" integer,
  "external_event_tag" text,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("date", "region_code", "city_code")
);

CREATE TABLE IF NOT EXISTS "user_metrics" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "role_type" text DEFAULT 'BORROWER_ONLY' NOT NULL,
  "wallet_balance_available_cents" integer DEFAULT 0 NOT NULL CHECK ("wallet_balance_available_cents" >= 0),
  "is_qualified_investor" boolean DEFAULT false NOT NULL,
  "registered_address_geo" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at_borrower" timestamp,
  "created_at_lender" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "borrower_features" (
  "borrower_id" text PRIMARY KEY NOT NULL REFERENCES "borrower_profiles"("id") ON DELETE cascade,
  "credit_limit_total_cents" integer DEFAULT 0 NOT NULL,
  "limit_utilization_pct_avg" numeric(6,4) DEFAULT 0 NOT NULL,
  "req_amount_min_cents" integer DEFAULT 0 NOT NULL,
  "req_amount_avg_cents" integer DEFAULT 0 NOT NULL,
  "req_amount_max_cents" integer DEFAULT 0 NOT NULL,
  "funded_amount_min_cents" integer DEFAULT 0 NOT NULL,
  "funded_amount_avg_cents" integer DEFAULT 0 NOT NULL,
  "funded_amount_max_cents" integer DEFAULT 0 NOT NULL,
  "term_days_min" integer DEFAULT 0 NOT NULL,
  "term_days_avg" integer DEFAULT 0 NOT NULL,
  "term_days_max" integer DEFAULT 0 NOT NULL,
  "total_requested_cents" integer DEFAULT 0 NOT NULL,
  "total_funded_cents" integer DEFAULT 0 NOT NULL,
  "funding_ratio" numeric(6,4) DEFAULT 0 NOT NULL,
  "draft_abandoned_count" integer DEFAULT 0 NOT NULL,
  "avg_rate_on_abandoned_bps" integer DEFAULT 0 NOT NULL,
  "cancel_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "interest_rate_paid_min_bps" integer DEFAULT 0 NOT NULL,
  "interest_rate_paid_avg_bps" integer DEFAULT 0 NOT NULL,
  "interest_rate_paid_max_bps" integer DEFAULT 0 NOT NULL,
  "current_risk_score" integer DEFAULT 500 NOT NULL,
  "loan_request_freq_days" numeric(8,2) DEFAULT 0 NOT NULL,
  "preferred_hour_bucket" integer,
  "preferred_weekday" integer,
  "installment_on_time_rate" numeric(6,4) DEFAULT 1 NOT NULL,
  "loan_paid_off_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "installment_late_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "loan_late_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "default_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "avg_days_to_cure" numeric(8,2) DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "lender_features" (
  "lender_id" text PRIMARY KEY NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "accept_rate" numeric(6,4) DEFAULT 0.5 NOT NULL,
  "reject_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "inaction_rate" numeric(6,4) DEFAULT 0 NOT NULL,
  "accepted_amount_min_cents" integer DEFAULT 10000 NOT NULL,
  "accepted_amount_avg_cents" integer DEFAULT 0 NOT NULL,
  "accepted_amount_max_cents" integer DEFAULT 1500000 NOT NULL,
  "rejected_amount_min_cents" integer DEFAULT 0 NOT NULL,
  "rejected_amount_avg_cents" integer DEFAULT 0 NOT NULL,
  "rejected_amount_max_cents" integer DEFAULT 0 NOT NULL,
  "accepted_rate_min_bps" integer DEFAULT 0 NOT NULL,
  "accepted_rate_avg_bps" integer DEFAULT 0 NOT NULL,
  "accepted_rate_max_bps" integer DEFAULT 0 NOT NULL,
  "rejected_rate_avg_bps" integer DEFAULT 0 NOT NULL,
  "total_invested_cents" integer DEFAULT 0 NOT NULL,
  "total_rejected_cents" integer DEFAULT 0 NOT NULL,
  "total_inaction_cents" integer DEFAULT 0 NOT NULL,
  "total_offers_sent" integer DEFAULT 0 NOT NULL,
  "total_accepted" integer DEFAULT 0 NOT NULL,
  "total_rejected" integer DEFAULT 0 NOT NULL,
  "total_inaction" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "pair_metrics" (
  "lender_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "borrower_id" text NOT NULL REFERENCES "borrower_profiles"("id") ON DELETE cascade,
  "active_open_balance_cents" integer DEFAULT 0 NOT NULL CHECK ("active_open_balance_cents" >= 0),
  "total_volume_transacted_cents" integer DEFAULT 0 NOT NULL CHECK ("total_volume_transacted_cents" >= 0),
  "loans_count" integer DEFAULT 0 NOT NULL,
  "orders_count" integer DEFAULT 0 NOT NULL,
  "on_time_ratio" numeric(6,4) DEFAULT 1 NOT NULL,
  "delay_or_reject_penalty" numeric(6,4) DEFAULT 0 NOT NULL,
  "pair_relationship_score" numeric(5,4) DEFAULT 0.5000 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("lender_id", "borrower_id")
);
CREATE INDEX IF NOT EXISTS "pair_metrics_borrower_idx" ON "pair_metrics" ("borrower_id");

CREATE TABLE IF NOT EXISTS "idempotency_keys" (
  "key" text PRIMARY KEY NOT NULL,
  "scope" text NOT NULL,
  "user_id" text NOT NULL,
  "offer_id" text,
  "request_hash" text NOT NULL,
  "status_code" integer NOT NULL,
  "response_body" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "idempotency_keys_user_scope_idx" ON "idempotency_keys" ("user_id", "scope");
`;

export async function ensureSchema(): Promise<boolean> {
  if (!hasDatabase || !pool) return false;

  const client = await pool.connect();
  try {
    await client.query(SCHEMA_SQL);
    logger.info("PostgreSQL schema ensured (all tables ready)");
    return true;
  } finally {
    client.release();
  }
}
