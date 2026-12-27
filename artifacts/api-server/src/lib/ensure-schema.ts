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
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "user_profiles_cpf_unique" UNIQUE("cpf")
);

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
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "funding_order_offers" (
  "id" text PRIMARY KEY NOT NULL,
  "loan_id" text NOT NULL REFERENCES "loans"("id") ON DELETE cascade,
  "investor_id" text NOT NULL REFERENCES "investor_profiles"("id") ON DELETE cascade,
  "min_amount_cents" integer NOT NULL,
  "max_amount_cents" integer NOT NULL,
  "accepted_amount_cents" integer,
  "rate_pct" integer NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "sent_at" timestamp DEFAULT now() NOT NULL,
  "expires_at" timestamp NOT NULL,
  "responded_at" timestamp,
  "push_dismissed_at" timestamp,
  "escalation_round" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "funding_order_offers" ADD COLUMN IF NOT EXISTS "push_dismissed_at" timestamp;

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
