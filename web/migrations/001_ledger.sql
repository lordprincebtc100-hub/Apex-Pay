create table accounts (
  id bigint generated always as identity primary key,
  owner_sub text unique,
  handle text not null unique,
  display_name text not null,
  kind text not null check (kind in ('person', 'sandbox_counterparty', 'system')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table ledger_accounts (
  id bigint generated always as identity primary key,
  account_id bigint not null references accounts(id),
  currency text not null,
  code text not null check (code in ('wallet', 'funding', 'fx_clearing')),
  allow_negative boolean not null default false,
  unique (account_id, currency, code)
);

create index ledger_accounts_account_id_idx on ledger_accounts (account_id);

create table balances (
  ledger_account_id bigint primary key references ledger_accounts(id),
  amount_minor bigint not null default 0
);

create table journal_entries (
  id bigint generated always as identity primary key,
  public_id text not null unique,
  idempotency_scope text not null,
  idempotency_key text not null,
  entry_type text not null,
  description text not null,
  actor_account_id bigint references accounts(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (idempotency_scope, idempotency_key)
);

create index journal_entries_actor_account_id_idx on journal_entries (actor_account_id);
create index journal_entries_created_at_idx on journal_entries (created_at desc);

create table postings (
  id bigint generated always as identity primary key,
  journal_entry_id bigint not null references journal_entries(id),
  ledger_account_id bigint not null references ledger_accounts(id),
  amount_minor bigint not null,
  currency text not null
);

create index postings_journal_entry_id_idx on postings (journal_entry_id);
create index postings_ledger_account_id_idx on postings (ledger_account_id);

create table audit_events (
  id bigint generated always as identity primary key,
  actor_sub text,
  account_id bigint references accounts(id),
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_events_account_id_idx on audit_events (account_id);
create index audit_events_created_at_idx on audit_events (created_at desc);

create table device_pairings (
  id bigint generated always as identity primary key,
  account_id bigint not null references accounts(id),
  code_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index device_pairings_account_id_idx on device_pairings (account_id);

create table device_sessions (
  id bigint generated always as identity primary key,
  account_id bigint not null references accounts(id),
  token_hash text not null unique,
  label text not null default 'android',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index device_sessions_account_id_idx on device_sessions (account_id);

create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hit_count integer not null,
  primary key (bucket, window_start)
);

create table quotes_cache (
  id integer primary key check (id = 1),
  payload jsonb not null,
  fetched_at timestamptz not null,
  retry_at timestamptz
);

insert into accounts (owner_sub, handle, display_name, kind, onboarded_at)
values
  (null, 'sandbox.funding', 'Sandbox funding source', 'system', now()),
  (null, 'sandbox.ada', 'Ada Okonkwo (sandbox)', 'sandbox_counterparty', now()),
  (null, 'sandbox.chidi', 'Chidi Bello (sandbox)', 'sandbox_counterparty', now());
