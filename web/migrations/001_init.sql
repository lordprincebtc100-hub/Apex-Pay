-- Apex Pay sandbox ledger. Additive only. Balances are never stored.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  handle text NOT NULL UNIQUE,
  display_name text NOT NULL,
  cursor_sub text UNIQUE,
  password_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  onboarded_at timestamptz
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL UNIQUE,
  refresh_hash text UNIQUE,
  kind text NOT NULL CHECK (kind IN ('web', 'android')),
  expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id uuid PRIMARY KEY,
  owner_user_id uuid REFERENCES users(id),
  code text NOT NULL UNIQUE,
  currency text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('user_wallet', 'system_mint', 'system_fees', 'system_fx')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journal_transactions (
  id uuid PRIMARY KEY,
  idempotency_scope text NOT NULL,
  idempotency_key text NOT NULL,
  kind text NOT NULL,
  actor_user_id uuid REFERENCES users(id),
  memo text NOT NULL,
  reverses_id uuid REFERENCES journal_transactions(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (idempotency_scope, idempotency_key)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id uuid PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES journal_transactions(id),
  account_id uuid NOT NULL REFERENCES ledger_accounts(id),
  amount_minor bigint NOT NULL,
  currency text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (amount_minor <> 0)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id bigserial PRIMARY KEY,
  actor_user_id uuid,
  action text NOT NULL,
  target text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text PRIMARY KEY,
  count integer NOT NULL,
  reset_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS journal_entries_account_idx ON journal_entries (account_id);
CREATE INDEX IF NOT EXISTS journal_entries_tx_idx ON journal_entries (transaction_id);
CREATE INDEX IF NOT EXISTS journal_tx_actor_idx ON journal_transactions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS ledger_accounts_owner_idx ON ledger_accounts (owner_user_id);

CREATE OR REPLACE FUNCTION forbid_journal_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'journal is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS journal_entries_no_update ON journal_entries;
CREATE TRIGGER journal_entries_no_update
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE PROCEDURE forbid_journal_mutation();

DROP TRIGGER IF EXISTS journal_transactions_no_update ON journal_transactions;
CREATE TRIGGER journal_transactions_no_update
  BEFORE UPDATE OR DELETE ON journal_transactions
  FOR EACH ROW EXECUTE PROCEDURE forbid_journal_mutation();
