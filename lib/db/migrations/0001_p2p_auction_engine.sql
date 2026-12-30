-- ============================================================================
-- Migration 0001: Motor de Precificação e Leilão P2P Fracionado
-- Alinhada aos tipos do schema Drizzle (PK/FK `text`, valores em centavos,
-- taxas em basis points inteiros).
-- ============================================================================

-- 1. Colunas novas em tabelas existentes
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS registered_address_geo jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE investor_profiles
  ADD COLUMN IF NOT EXISTS is_qualified_investor boolean NOT NULL DEFAULT false;

ALTER TABLE loans
  ADD COLUMN IF NOT EXISTS auction_status text NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS remaining_amount_cents integer,
  ADD COLUMN IF NOT EXISTS borrower_fixed_rate_bps integer,
  ADD COLUMN IF NOT EXISTS min_platform_spread_bps integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS min_starting_lender_rate_bps integer,
  ADD COLUMN IF NOT EXISTS current_offered_rate_bps integer,
  ADD COLUMN IF NOT EXISTS rejection_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS auction_round integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS current_cap_loan_bps integer NOT NULL DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS min_chunk_size_cents integer NOT NULL DEFAULT 10000,
  ADD COLUMN IF NOT EXISTS funding_expires_at timestamp;

UPDATE loans
SET remaining_amount_cents = amount_cents
WHERE remaining_amount_cents IS NULL;

UPDATE loans
SET borrower_fixed_rate_bps = interest_rate_pct
WHERE borrower_fixed_rate_bps IS NULL;

ALTER TABLE loans
  DROP CONSTRAINT IF EXISTS loans_auction_status_chk,
  ADD CONSTRAINT loans_auction_status_chk
    CHECK (auction_status IN ('DRAFT', 'OPEN', 'FUNDING', 'FUNDED', 'EXPIRED', 'CANCELLED'));

ALTER TABLE loans
  DROP CONSTRAINT IF EXISTS loans_remaining_amount_non_negative_chk,
  ADD CONSTRAINT loans_remaining_amount_non_negative_chk
    CHECK (remaining_amount_cents IS NULL OR remaining_amount_cents >= 0);

ALTER TABLE loans
  DROP CONSTRAINT IF EXISTS loans_min_spread_non_negative_chk,
  ADD CONSTRAINT loans_min_spread_non_negative_chk
    CHECK (min_platform_spread_bps >= 0);

ALTER TABLE funding_order_offers
  ADD COLUMN IF NOT EXISTS fraction_id text,
  ADD COLUMN IF NOT EXISTS offered_amount_cents integer,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS action_lat numeric(10,7),
  ADD COLUMN IF NOT EXISTS action_lng numeric(10,7),
  ADD COLUMN IF NOT EXISTS action_city text,
  ADD COLUMN IF NOT EXISTS action_neighborhood text,
  ADD COLUMN IF NOT EXISTS action_cep text,
  ADD COLUMN IF NOT EXISTS location_accuracy_m numeric(10,2),
  ADD COLUMN IF NOT EXISTS geohash_h3 text;

-- 2. Frações contábeis unificadas (`fractions`)
CREATE TABLE IF NOT EXISTS fractions (
  id text PRIMARY KEY,
  loan_id text NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  offer_id text REFERENCES funding_order_offers(id) ON DELETE SET NULL,
  lender_id text NOT NULL REFERENCES investor_profiles(id) ON DELETE RESTRICT,
  position_id text REFERENCES positions(id) ON DELETE SET NULL,
  wallet_transaction_id text REFERENCES wallet_transactions(id) ON DELETE SET NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  accepted_rate_bps integer NOT NULL CHECK (accepted_rate_bps >= 0),
  borrower_fixed_rate_bps integer NOT NULL CHECK (borrower_fixed_rate_bps >= 0),
  platform_spread_bps integer NOT NULL CHECK (platform_spread_bps >= 0),
  round integer NOT NULL DEFAULT 1 CHECK (round >= 1),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FUNDED', 'CANCELLED', 'SETTLED')),
  created_at timestamp NOT NULL DEFAULT NOW(),
  funded_at timestamp,
  settled_at timestamp
);

CREATE INDEX IF NOT EXISTS fractions_loan_id_idx ON fractions (loan_id);
CREATE INDEX IF NOT EXISTS fractions_lender_loan_idx ON fractions (lender_id, loan_id);
CREATE INDEX IF NOT EXISTS fractions_offer_id_idx ON fractions (offer_id);

-- 3. Log append-only de eventos de oferta (`offer_events`)
CREATE TABLE IF NOT EXISTS offer_events (
  id text PRIMARY KEY,
  offer_id text NOT NULL REFERENCES funding_order_offers(id) ON DELETE CASCADE,
  fraction_id text REFERENCES fractions(id) ON DELETE SET NULL,
  loan_id text NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  lender_id text NOT NULL REFERENCES investor_profiles(id) ON DELETE CASCADE,
  offer_amount_cents integer NOT NULL CHECK (offer_amount_cents > 0),
  offered_rate_bps integer NOT NULL CHECK (offered_rate_bps >= 0),
  round integer NOT NULL DEFAULT 1 CHECK (round >= 1),
  status text NOT NULL DEFAULT 'SENT'
    CHECK (status IN ('SENT', 'ACCEPTED', 'REJECTED', 'INACTIVE_EXPIRED', 'CANCELLED_OVERFUND')),
  dispatched_at timestamp NOT NULL DEFAULT NOW(),
  expires_at timestamp NOT NULL,
  responded_at timestamp,
  idempotency_key text,
  action_lat numeric(10,7),
  action_lng numeric(10,7),
  action_city text,
  action_neighborhood text,
  action_cep text,
  location_accuracy_m numeric(10,2),
  geohash_h3 text,
  created_at timestamp NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS offer_events_lender_loan_status_idx ON offer_events (lender_id, loan_id, status);
CREATE INDEX IF NOT EXISTS offer_events_offer_id_idx ON offer_events (offer_id);
CREATE INDEX IF NOT EXISTS offer_events_loan_status_idx ON offer_events (loan_id, status);
CREATE INDEX IF NOT EXISTS offer_events_geohash_idx ON offer_events (geohash_h3);
CREATE UNIQUE INDEX IF NOT EXISTS offer_events_idempotency_unique_idx
  ON offer_events (idempotency_key, status)
  WHERE idempotency_key IS NOT NULL;

-- 4. Cotações e intenções (`loan_quotes`)
CREATE TABLE IF NOT EXISTS loan_quotes (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  loan_id text REFERENCES loans(id) ON DELETE SET NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  term_days integer NOT NULL CHECK (term_days > 0),
  cycle text NOT NULL,
  installments_total integer NOT NULL CHECK (installments_total > 0),
  offered_rate_bps integer NOT NULL CHECK (offered_rate_bps >= 0),
  min_starting_lender_rate_bps integer NOT NULL CHECK (min_starting_lender_rate_bps >= 0),
  min_platform_spread_bps integer NOT NULL DEFAULT 30 CHECK (min_platform_spread_bps >= 0),
  status text NOT NULL DEFAULT 'ABANDONED' CHECK (status IN ('ABANDONED', 'CANCELLED', 'SUBMITTED')),
  calendar_context_date date,
  region_code text NOT NULL DEFAULT 'BR',
  city_code text NOT NULL DEFAULT '*',
  request_lat numeric(10,7),
  request_lng numeric(10,7),
  request_city text,
  request_neighborhood text,
  request_cep text,
  location_accuracy_m numeric(10,2),
  geohash_h3 text,
  expires_at timestamp NOT NULL,
  submitted_at timestamp,
  created_at timestamp NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS loan_quotes_user_status_idx ON loan_quotes (user_id, status);
CREATE INDEX IF NOT EXISTS loan_quotes_calendar_region_idx ON loan_quotes (calendar_context_date, region_code, city_code);
CREATE INDEX IF NOT EXISTS loan_quotes_geohash_idx ON loan_quotes (geohash_h3);

-- 5. Contexto externo de calendário regional (`calendar_context`)
CREATE TABLE IF NOT EXISTS calendar_context (
  date date NOT NULL,
  region_code text NOT NULL DEFAULT 'BR',
  city_code text NOT NULL DEFAULT '*',
  is_holiday boolean NOT NULL DEFAULT false,
  holiday_scope text,
  holiday_name text,
  is_payday_window boolean NOT NULL DEFAULT false,
  seasonality_tag text,
  selic_bps integer,
  cdi_bps integer,
  external_event_tag text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp NOT NULL DEFAULT NOW(),
  PRIMARY KEY (date, region_code, city_code)
);

-- 6. Feature Store (Blocos A, B, C, D) e Idempotência
CREATE TABLE IF NOT EXISTS user_metrics (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role_type text NOT NULL DEFAULT 'BORROWER_ONLY'
    CHECK (role_type IN ('BORROWER_ONLY', 'LENDER_ONLY', 'HYBRID')),
  wallet_balance_available_cents integer NOT NULL DEFAULT 0 CHECK (wallet_balance_available_cents >= 0),
  is_qualified_investor boolean NOT NULL DEFAULT false,
  registered_address_geo jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at_borrower timestamp,
  created_at_lender timestamp,
  created_at timestamp NOT NULL DEFAULT NOW(),
  updated_at timestamp NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS borrower_features (
  borrower_id text PRIMARY KEY REFERENCES borrower_profiles(id) ON DELETE CASCADE,
  credit_limit_total_cents integer NOT NULL DEFAULT 0,
  limit_utilization_pct_avg numeric(6,4) NOT NULL DEFAULT 0,
  req_amount_min_cents integer NOT NULL DEFAULT 0,
  req_amount_avg_cents integer NOT NULL DEFAULT 0,
  req_amount_max_cents integer NOT NULL DEFAULT 0,
  funded_amount_min_cents integer NOT NULL DEFAULT 0,
  funded_amount_avg_cents integer NOT NULL DEFAULT 0,
  funded_amount_max_cents integer NOT NULL DEFAULT 0,
  term_days_min integer NOT NULL DEFAULT 0,
  term_days_avg integer NOT NULL DEFAULT 0,
  term_days_max integer NOT NULL DEFAULT 0,
  total_requested_cents integer NOT NULL DEFAULT 0,
  total_funded_cents integer NOT NULL DEFAULT 0,
  funding_ratio numeric(6,4) NOT NULL DEFAULT 0,
  draft_abandoned_count integer NOT NULL DEFAULT 0,
  avg_rate_on_abandoned_bps integer NOT NULL DEFAULT 0,
  cancel_rate numeric(6,4) NOT NULL DEFAULT 0,
  interest_rate_paid_min_bps integer NOT NULL DEFAULT 0,
  interest_rate_paid_avg_bps integer NOT NULL DEFAULT 0,
  interest_rate_paid_max_bps integer NOT NULL DEFAULT 0,
  current_risk_score integer NOT NULL DEFAULT 500,
  loan_request_freq_days numeric(8,2) NOT NULL DEFAULT 0,
  preferred_hour_bucket integer,
  preferred_weekday integer,
  installment_on_time_rate numeric(6,4) NOT NULL DEFAULT 1,
  loan_paid_off_rate numeric(6,4) NOT NULL DEFAULT 0,
  installment_late_rate numeric(6,4) NOT NULL DEFAULT 0,
  loan_late_rate numeric(6,4) NOT NULL DEFAULT 0,
  default_rate numeric(6,4) NOT NULL DEFAULT 0,
  avg_days_to_cure numeric(8,2) NOT NULL DEFAULT 0,
  updated_at timestamp NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lender_features (
  lender_id text PRIMARY KEY REFERENCES investor_profiles(id) ON DELETE CASCADE,
  accept_rate numeric(6,4) NOT NULL DEFAULT 0.5,
  reject_rate numeric(6,4) NOT NULL DEFAULT 0,
  inaction_rate numeric(6,4) NOT NULL DEFAULT 0,
  accepted_amount_min_cents integer NOT NULL DEFAULT 10000,
  accepted_amount_avg_cents integer NOT NULL DEFAULT 0,
  accepted_amount_max_cents integer NOT NULL DEFAULT 1500000,
  rejected_amount_min_cents integer NOT NULL DEFAULT 0,
  rejected_amount_avg_cents integer NOT NULL DEFAULT 0,
  rejected_amount_max_cents integer NOT NULL DEFAULT 0,
  accepted_rate_min_bps integer NOT NULL DEFAULT 0,
  accepted_rate_avg_bps integer NOT NULL DEFAULT 0,
  accepted_rate_max_bps integer NOT NULL DEFAULT 0,
  rejected_rate_avg_bps integer NOT NULL DEFAULT 0,
  total_invested_cents integer NOT NULL DEFAULT 0,
  total_rejected_cents integer NOT NULL DEFAULT 0,
  total_inaction_cents integer NOT NULL DEFAULT 0,
  total_offers_sent integer NOT NULL DEFAULT 0,
  total_accepted integer NOT NULL DEFAULT 0,
  total_rejected integer NOT NULL DEFAULT 0,
  total_inaction integer NOT NULL DEFAULT 0,
  updated_at timestamp NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pair_metrics (
  lender_id text NOT NULL REFERENCES investor_profiles(id) ON DELETE CASCADE,
  borrower_id text NOT NULL REFERENCES borrower_profiles(id) ON DELETE CASCADE,
  active_open_balance_cents integer NOT NULL DEFAULT 0 CHECK (active_open_balance_cents >= 0),
  total_volume_transacted_cents integer NOT NULL DEFAULT 0 CHECK (total_volume_transacted_cents >= 0),
  loans_count integer NOT NULL DEFAULT 0,
  orders_count integer NOT NULL DEFAULT 0,
  on_time_ratio numeric(6,4) NOT NULL DEFAULT 1,
  delay_or_reject_penalty numeric(6,4) NOT NULL DEFAULT 0,
  pair_relationship_score numeric(5,4) NOT NULL DEFAULT 0.5000,
  updated_at timestamp NOT NULL DEFAULT NOW(),
  PRIMARY KEY (lender_id, borrower_id)
);

CREATE INDEX IF NOT EXISTS pair_metrics_borrower_idx ON pair_metrics (borrower_id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key text PRIMARY KEY,
  scope text NOT NULL,
  user_id text NOT NULL,
  offer_id text,
  request_hash text NOT NULL,
  status_code integer NOT NULL,
  response_body jsonb NOT NULL,
  created_at timestamp NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idempotency_keys_user_scope_idx ON idempotency_keys (user_id, scope);

-- 7. Função PL/pgSQL atômica de aceite P2P com lock explícito (`FOR UPDATE`),
--    validação SEP (R$ 15.000,00 = 1500000 cents), rollback limpo via RAISE EXCEPTION
--    e cancelamento em lote (`CANCELLED_OVERFUND`) ao atingir 100% de captação.
CREATE OR REPLACE FUNCTION accept_p2p_offer(
  p_offer_id text,
  p_lender_id text,
  p_accepted_amount_cents integer,
  p_grace_period_seconds integer DEFAULT 3,
  p_idempotency_key text DEFAULT NULL,
  p_sep_limit_cents integer DEFAULT 1500000
)
RETURNS TABLE (
  fraction_id text,
  loan_remaining_cents integer,
  loan_auction_status text,
  platform_spread_bps integer,
  cancelled_overfund_count integer
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_offer funding_order_offers%ROWTYPE;
  v_loan loans%ROWTYPE;
  v_investor investor_profiles%ROWTYPE;
  v_wallet wallets%ROWTYPE;
  v_pair_balance integer := 0;
  v_fraction_id text := gen_random_uuid()::text;
  v_event_id text := gen_random_uuid()::text;
  v_spread_bps integer;
  v_new_remaining integer;
  v_new_auction_status text;
  v_cancelled_count integer := 0;
  v_now timestamp := NOW();
BEGIN
  IF p_accepted_amount_cents IS NULL OR p_accepted_amount_cents <= 0 THEN
    RAISE EXCEPTION 'invalid_amount' USING ERRCODE = '22023';
  END IF;

  -- Lock explícito na oferta
  SELECT * INTO v_offer
  FROM funding_order_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'offer_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_offer.investor_id <> p_lender_id THEN
    RAISE EXCEPTION 'offer_forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_offer.status <> 'pending' THEN
    RAISE EXCEPTION 'offer_already_resolved' USING ERRCODE = 'P0001';
  END IF;

  IF v_now > v_offer.expires_at + make_interval(secs => p_grace_period_seconds) THEN
    RAISE EXCEPTION 'offer_expired' USING ERRCODE = 'P0001';
  END IF;

  -- Advisory lock + FOR UPDATE por loan_id (previne corrida/overfunding)
  PERFORM pg_advisory_xact_lock(hashtext(v_offer.loan_id));

  SELECT * INTO v_loan
  FROM loans
  WHERE id = v_offer.loan_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'loan_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_loan.auction_status = 'FUNDED' OR COALESCE(v_loan.remaining_amount_cents, v_loan.amount_cents) <= 0 THEN
    RAISE EXCEPTION 'loan_already_funded' USING ERRCODE = 'P0001';
  END IF;

  IF p_accepted_amount_cents > COALESCE(v_loan.remaining_amount_cents, v_loan.amount_cents) THEN
    RAISE EXCEPTION 'insufficient_remaining_amount' USING ERRCODE = 'P0001';
  END IF;

  -- Lock no perfil do investidor e verificação regulatória SEP (R$ 15.000,00)
  SELECT * INTO v_investor
  FROM investor_profiles
  WHERE id = p_lender_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'investor_not_found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO pair_metrics (lender_id, borrower_id, active_open_balance_cents, total_volume_transacted_cents, loans_count, orders_count, on_time_ratio, delay_or_reject_penalty, pair_relationship_score)
  VALUES (p_lender_id, v_loan.borrower_id, 0, 0, 0, 0, 1, 0, 0.5000)
  ON CONFLICT (lender_id, borrower_id) DO NOTHING;

  SELECT active_open_balance_cents INTO v_pair_balance
  FROM pair_metrics
  WHERE lender_id = p_lender_id AND borrower_id = v_loan.borrower_id
  FOR UPDATE;

  IF NOT v_investor.is_qualified_investor AND (v_pair_balance + p_accepted_amount_cents) > p_sep_limit_cents THEN
    RAISE EXCEPTION 'regulatory_limit_exceeded' USING ERRCODE = '22023';
  END IF;

  -- Lock na carteira e validação de saldo (previne double-spend)
  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = v_investor.user_id
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.balance_cents < p_accepted_amount_cents THEN
    RAISE EXCEPTION 'insufficient_wallet_balance' USING ERRCODE = '22023';
  END IF;

  v_spread_bps := COALESCE(v_loan.borrower_fixed_rate_bps, v_loan.interest_rate_pct) - v_offer.rate_pct;
  IF v_spread_bps < v_loan.min_platform_spread_bps THEN
    RAISE EXCEPTION 'min_platform_spread_violated' USING ERRCODE = '22023';
  END IF;

  -- Débito atômico na carteira
  UPDATE wallets
  SET balance_cents = balance_cents - p_accepted_amount_cents,
      updated_at = v_now
  WHERE id = v_wallet.id;

  -- Atualização síncrona da exposição do par SEP
  UPDATE pair_metrics
  SET active_open_balance_cents = active_open_balance_cents + p_accepted_amount_cents,
      total_volume_transacted_cents = total_volume_transacted_cents + p_accepted_amount_cents,
      orders_count = orders_count + 1,
      updated_at = v_now
  WHERE lender_id = p_lender_id AND borrower_id = v_loan.borrower_id;

  -- Atualiza user_metrics (síncrono)
  UPDATE user_metrics
  SET wallet_balance_available_cents = GREATEST(0, v_wallet.balance_cents - p_accepted_amount_cents),
      updated_at = v_now
  WHERE user_id = v_investor.user_id;

  -- Cria fração contábil canônica
  INSERT INTO fractions (
    id, loan_id, offer_id, lender_id, amount_cents,
    accepted_rate_bps, borrower_fixed_rate_bps, platform_spread_bps,
    round, status, created_at, funded_at
  ) VALUES (
    v_fraction_id, v_loan.id, v_offer.id, p_lender_id, p_accepted_amount_cents,
    v_offer.rate_pct, COALESCE(v_loan.borrower_fixed_rate_bps, v_loan.interest_rate_pct), v_spread_bps,
    v_offer.escalation_round, 'FUNDED', v_now, v_now
  );

  -- Atualiza oferta
  UPDATE funding_order_offers
  SET status = 'accepted',
      fraction_id = v_fraction_id,
      accepted_amount_cents = p_accepted_amount_cents,
      responded_at = v_now,
      idempotency_key = COALESCE(p_idempotency_key, idempotency_key)
  WHERE id = v_offer.id;

  -- Log imutável de aceite
  INSERT INTO offer_events (
    id, offer_id, fraction_id, loan_id, lender_id,
    offer_amount_cents, offered_rate_bps, round, status,
    dispatched_at, expires_at, responded_at, idempotency_key
  ) VALUES (
    v_event_id, v_offer.id, v_fraction_id, v_loan.id, p_lender_id,
    p_accepted_amount_cents, v_offer.rate_pct, v_offer.escalation_round, 'ACCEPTED',
    v_offer.sent_at, v_offer.expires_at, v_now, p_idempotency_key
  );

  -- Decrementa remaining_amount e checa conclusão
  v_new_remaining := COALESCE(v_loan.remaining_amount_cents, v_loan.amount_cents) - p_accepted_amount_cents;
  IF v_new_remaining = 0 THEN
    v_new_auction_status := 'FUNDED';
  ELSE
    v_new_auction_status := 'FUNDING';
  END IF;

  UPDATE loans
  SET remaining_amount_cents = v_new_remaining,
      auction_status = v_new_auction_status,
      updated_at = v_now
  WHERE id = v_loan.id;

  -- Cancelamento em lote ao atingir 100% de captação (`CANCELLED_OVERFUND`)
  IF v_new_remaining = 0 THEN
    WITH cancelled AS (
      UPDATE funding_order_offers
      SET status = 'cancelled_overfund',
          responded_at = v_now
      WHERE loan_id = v_loan.id
        AND status = 'pending'
        AND id <> v_offer.id
      RETURNING id, investor_id, COALESCE(offered_amount_cents, max_amount_cents) AS amount_cents, rate_pct, escalation_round, sent_at, expires_at
    ),
    logged AS (
      INSERT INTO offer_events (
        id, offer_id, loan_id, lender_id, offer_amount_cents, offered_rate_bps,
        round, status, dispatched_at, expires_at, responded_at
      )
      SELECT
        gen_random_uuid()::text, id, v_loan.id, investor_id, amount_cents, rate_pct,
        escalation_round, 'CANCELLED_OVERFUND', sent_at, expires_at, v_now
      FROM cancelled
      RETURNING 1
    )
    SELECT COUNT(*)::integer INTO v_cancelled_count FROM logged;
  END IF;

  RETURN QUERY SELECT v_fraction_id, v_new_remaining, v_new_auction_status, v_spread_bps, v_cancelled_count;
END;
$$;
