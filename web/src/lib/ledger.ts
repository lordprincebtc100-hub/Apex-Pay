import { CURRENCIES, CURRENCY_CODES, MAX_SANDBOX_FUND_MINOR, assertSandboxMode, type CurrencyCode } from "./config";
import { publicId } from "./crypto";
import { sql, withTransaction, type SqlClient } from "./db";
import { AppError } from "./errors";
import { formatMinor, isCurrency, minorToJson } from "./money";

export type AccountRow = {
  id: string;
  owner_sub: string | null;
  handle: string;
  display_name: string;
  kind: string;
  onboarded_at: string | null;
};

type LedgerAccountRow = {
  id: string;
  account_id: string;
  currency: string;
  code: string;
  allow_negative: boolean;
};

type BalanceRow = { ledger_account_id: string; amount_minor: string };

const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

function asBigint(value: string | number | bigint): bigint {
  return BigInt(value);
}

async function audit(
  client: SqlClient,
  actorSub: string | null,
  accountId: string | null,
  action: string,
  detail: Record<string, unknown>,
): Promise<void> {
  await client.query(
    `insert into audit_events (actor_sub, account_id, action, detail)
     values ($1, $2, $3, $4::jsonb)`,
    [actorSub, accountId, action, JSON.stringify(detail)],
  );
}

async function ensureSystemWallets(client: SqlClient): Promise<void> {
  const systems = await client.query<AccountRow>(
    `select id::text, owner_sub, handle, display_name, kind, onboarded_at
     from accounts where kind in ('system', 'sandbox_counterparty')`,
  );
  for (const account of systems.rows) {
    for (const currency of CURRENCY_CODES) {
      const code = account.kind === "system" ? "funding" : "wallet";
      const allowNegative = account.kind === "system";
      const inserted = await client.query<LedgerAccountRow>(
        `insert into ledger_accounts (account_id, currency, code, allow_negative)
         values ($1, $2, $3, $4)
         on conflict (account_id, currency, code) do update set currency = excluded.currency
         returning id::text, account_id::text, currency, code, allow_negative`,
        [account.id, currency, code, allowNegative],
      );
      await client.query(
        `insert into balances (ledger_account_id, amount_minor)
         values ($1, 0) on conflict do nothing`,
        [inserted.rows[0].id],
      );
      if (account.kind === "system") {
        const clearing = await client.query<LedgerAccountRow>(
          `insert into ledger_accounts (account_id, currency, code, allow_negative)
           values ($1, $2, 'fx_clearing', true)
           on conflict (account_id, currency, code) do update set currency = excluded.currency
           returning id::text, account_id::text, currency, code, allow_negative`,
          [account.id, currency],
        );
        await client.query(
          `insert into balances (ledger_account_id, amount_minor)
           values ($1, 0) on conflict do nothing`,
          [clearing.rows[0].id],
        );
      }
    }
  }
}

export async function bootstrapLedger(): Promise<void> {
  await withTransaction(async (client) => {
    await ensureSystemWallets(client);
  });
}

export async function getAccountBySub(ownerSub: string): Promise<AccountRow | null> {
  const rows = await sql<AccountRow>(
    `select id::text, owner_sub, handle, display_name, kind, onboarded_at
     from accounts where owner_sub = $1`,
    [ownerSub],
  );
  return rows[0] ?? null;
}

export async function getAccountById(id: string): Promise<AccountRow | null> {
  const rows = await sql<AccountRow>(
    `select id::text, owner_sub, handle, display_name, kind, onboarded_at
     from accounts where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getAccountByHandle(handle: string): Promise<AccountRow | null> {
  const rows = await sql<AccountRow>(
    `select id::text, owner_sub, handle, display_name, kind, onboarded_at
     from accounts where handle = $1`,
    [handle],
  );
  return rows[0] ?? null;
}

export async function ensurePersonAccount(ownerSub: string, displayName: string): Promise<AccountRow> {
  const existing = await getAccountBySub(ownerSub);
  if (existing) {
    await withTransaction(async (client) => {
      await openWallets(client, existing.id);
    });
    return existing;
  }
  const suffix = ownerSub.replace(/[^a-zA-Z0-9]/g, "").slice(-10).toLowerCase() || "user";
  const handle = `user.${suffix}`.slice(0, 32);
  await sql(
    `insert into accounts (owner_sub, handle, display_name, kind)
     values ($1, $2, $3, 'person')
     on conflict (owner_sub) do nothing`,
    [ownerSub, handle, displayName || "Apex Pay user"],
  );
  const account = await getAccountBySub(ownerSub);
  if (!account) {
    throw new AppError(500, "account_create_failed", "Could not create the sandbox account.");
  }
  await bootstrapLedger();
  await withTransaction(async (client) => {
    await openWallets(client, account.id);
    await audit(client, ownerSub, account.id, "account.created", { handle: account.handle });
  });
  return account;
}

async function openWallets(client: SqlClient, accountId: string): Promise<void> {
  for (const currency of CURRENCY_CODES) {
    const inserted = await client.query<LedgerAccountRow>(
      `insert into ledger_accounts (account_id, currency, code, allow_negative)
       values ($1, $2, 'wallet', false)
       on conflict (account_id, currency, code) do update set currency = excluded.currency
       returning id::text, account_id::text, currency, code, allow_negative`,
      [accountId, currency],
    );
    await client.query(
      `insert into balances (ledger_account_id, amount_minor)
       values ($1, 0) on conflict do nothing`,
      [inserted.rows[0].id],
    );
  }
}

export async function completeOnboarding(
  account: AccountRow,
  displayName: string,
  handle: string,
): Promise<AccountRow> {
  const cleanName = displayName.trim();
  const cleanHandle = handle.trim().toLowerCase();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new AppError(422, "invalid_name", "Enter a display name between 2 and 80 characters.");
  }
  if (!HANDLE_RE.test(cleanHandle) || cleanHandle.startsWith("sandbox.") || cleanHandle.startsWith("user.")) {
    throw new AppError(422, "invalid_handle", "Choose a handle of 3–32 letters, numbers, dots, underscores or hyphens.");
  }
  try {
    const rows = await sql<AccountRow>(
      `update accounts
       set display_name = $2, handle = $3, onboarded_at = coalesce(onboarded_at, now())
       where id = $1
       returning id::text, owner_sub, handle, display_name, kind, onboarded_at`,
      [account.id, cleanName, cleanHandle],
    );
    await sql(
      `insert into audit_events (actor_sub, account_id, action, detail)
       values ($1, $2, 'account.onboarded', $3::jsonb)`,
      [account.owner_sub, account.id, JSON.stringify({ handle: cleanHandle })],
    );
    return rows[0];
  } catch {
    throw new AppError(409, "handle_taken", "That handle is already in use.");
  }
}

async function walletFor(
  client: SqlClient,
  accountId: string,
  currency: CurrencyCode,
): Promise<LedgerAccountRow> {
  const rows = await client.query<LedgerAccountRow>(
    `select id::text, account_id::text, currency, code, allow_negative
     from ledger_accounts
     where account_id = $1 and currency = $2 and code = 'wallet'`,
    [accountId, currency],
  );
  if (!rows.rows[0]) throw new AppError(404, "wallet_missing", "Wallet not found.");
  return rows.rows[0];
}

async function fundingFor(client: SqlClient, currency: CurrencyCode): Promise<LedgerAccountRow> {
  const rows = await client.query<LedgerAccountRow>(
    `select la.id::text, la.account_id::text, la.currency, la.code, la.allow_negative
     from ledger_accounts la
     join accounts a on a.id = la.account_id
     where a.handle = 'sandbox.funding' and la.currency = $1 and la.code = 'funding'`,
    [currency],
  );
  if (!rows.rows[0]) throw new AppError(500, "funding_missing", "Sandbox funding is not ready.");
  return rows.rows[0];
}

async function clearingFor(client: SqlClient, currency: CurrencyCode): Promise<LedgerAccountRow> {
  const rows = await client.query<LedgerAccountRow>(
    `select la.id::text, la.account_id::text, la.currency, la.code, la.allow_negative
     from ledger_accounts la
     join accounts a on a.id = la.account_id
     where a.handle = 'sandbox.funding' and la.currency = $1 and la.code = 'fx_clearing'`,
    [currency],
  );
  if (!rows.rows[0]) throw new AppError(500, "clearing_missing", "FX clearing is not ready.");
  return rows.rows[0];
}

async function lockBalances(client: SqlClient, ledgerIds: string[]): Promise<Map<string, bigint>> {
  const unique = [...new Set(ledgerIds)].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1));
  const rows = await client.query<BalanceRow>(
    `select ledger_account_id::text, amount_minor::text
     from balances
     where ledger_account_id = any($1::bigint[])
     order by ledger_account_id
     for update`,
    [unique],
  );
  const map = new Map<string, bigint>();
  for (const row of rows.rows) map.set(row.ledger_account_id, asBigint(row.amount_minor));
  return map;
}

async function applyPosting(
  client: SqlClient,
  journalId: string,
  ledger: LedgerAccountRow,
  signedAmount: bigint,
  balances: Map<string, bigint>,
): Promise<void> {
  const next = (balances.get(ledger.id) ?? 0n) + signedAmount;
  if (!ledger.allow_negative && next < 0n) {
    throw new AppError(409, "insufficient_funds", "That wallet does not have enough test funds.");
  }
  await client.query(
    `insert into postings (journal_entry_id, ledger_account_id, amount_minor, currency)
     values ($1, $2, $3, $4)`,
    [journalId, ledger.id, signedAmount.toString(), ledger.currency],
  );
  await client.query(`update balances set amount_minor = $2 where ledger_account_id = $1`, [
    ledger.id,
    next.toString(),
  ]);
  balances.set(ledger.id, next);
}

async function existingEntry(
  client: SqlClient,
  scope: string,
  key: string,
): Promise<{ public_id: string; entry_type: string } | null> {
  const rows = await client.query<{ public_id: string; entry_type: string }>(
    `select public_id, entry_type from journal_entries
     where idempotency_scope = $1 and idempotency_key = $2`,
    [scope, key],
  );
  return rows.rows[0] ?? null;
}

function requireIdempotencyKey(key: string): string {
  if (!/^[A-Za-z0-9._:-]{8,96}$/.test(key)) {
    throw new AppError(400, "invalid_idempotency_key", "Send a valid Idempotency-Key header.");
  }
  return key;
}

export async function listWallets(accountId: string) {
  await bootstrapLedger();
  const rows = await sql<{
    currency: string;
    amount_minor: string;
  }>(
    `select la.currency, b.amount_minor::text
     from ledger_accounts la
     join balances b on b.ledger_account_id = la.id
     where la.account_id = $1 and la.code = 'wallet'
     order by la.currency`,
    [accountId],
  );
  return rows.map((row) => {
    const currency = row.currency as CurrencyCode;
    const amount = asBigint(row.amount_minor);
    return {
      currency,
      name: CURRENCIES[currency].name,
      symbol: CURRENCIES[currency].symbol,
      amountMinor: minorToJson(amount),
      display: formatMinor(amount, currency),
    };
  });
}

export async function fundSandbox(opts: {
  account: AccountRow;
  actorSub: string;
  currency: string;
  amountMinor: bigint;
  idempotencyKey: string;
}) {
  assertSandboxMode();
  if (!isCurrency(opts.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
  const currency = opts.currency;
  const key = requireIdempotencyKey(opts.idempotencyKey);
  if (opts.amountMinor > MAX_SANDBOX_FUND_MINOR[currency]) {
    throw new AppError(422, "amount_too_large", "That sandbox top-up is above the test limit.");
  }
  await bootstrapLedger();
  return withTransaction(async (client) => {
    const replay = await existingEntry(client, opts.account.id, key);
    if (replay) return { publicId: replay.public_id, replayed: true };
    const wallet = await walletFor(client, opts.account.id, currency);
    const funding = await fundingFor(client, currency);
    const balances = await lockBalances(client, [wallet.id, funding.id]);
    const id = publicId();
    const journal = await client.query<{ id: string }>(
      `insert into journal_entries
        (public_id, idempotency_scope, idempotency_key, entry_type, description, actor_account_id, metadata)
       values ($1, $2, $3, 'sandbox_fund', $4, $5, $6::jsonb)
       returning id::text`,
      [
        id,
        opts.account.id,
        key,
        `Sandbox top-up ${formatMinor(opts.amountMinor, currency)} ${currency}`,
        opts.account.id,
        JSON.stringify({ currency, amountMinor: opts.amountMinor.toString() }),
      ],
    );
    await applyPosting(client, journal.rows[0].id, funding, -opts.amountMinor, balances);
    await applyPosting(client, journal.rows[0].id, wallet, opts.amountMinor, balances);
    await audit(client, opts.actorSub, opts.account.id, "sandbox.fund", {
      publicId: id,
      currency,
      amountMinor: opts.amountMinor.toString(),
    });
    return { publicId: id, replayed: false };
  });
}

export async function transferFunds(opts: {
  from: AccountRow;
  actorSub: string;
  toHandle: string;
  currency: string;
  amountMinor: bigint;
  idempotencyKey: string;
  note?: string;
}) {
  assertSandboxMode();
  if (!isCurrency(opts.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
  const currency = opts.currency;
  const key = requireIdempotencyKey(opts.idempotencyKey);
  const toHandle = opts.toHandle.trim().toLowerCase();
  await bootstrapLedger();
  const recipient = await getAccountByHandle(toHandle);
  if (!recipient) throw new AppError(404, "recipient_missing", "No Apex Pay account uses that handle.");
  if (recipient.id === opts.from.id) {
    throw new AppError(422, "self_transfer", "You cannot send to your own handle.");
  }
  return withTransaction(async (client) => {
    const replay = await existingEntry(client, opts.from.id, key);
    if (replay) return { publicId: replay.public_id, replayed: true };
    const source = await walletFor(client, opts.from.id, currency);
    const dest = await walletFor(client, recipient.id, currency);
    const balances = await lockBalances(client, [source.id, dest.id]);
    const id = publicId();
    const note = (opts.note ?? "").trim().slice(0, 140);
    const journal = await client.query<{ id: string }>(
      `insert into journal_entries
        (public_id, idempotency_scope, idempotency_key, entry_type, description, actor_account_id, metadata)
       values ($1, $2, $3, 'transfer', $4, $5, $6::jsonb)
       returning id::text`,
      [
        id,
        opts.from.id,
        key,
        note || `Transfer to @${recipient.handle}`,
        opts.from.id,
        JSON.stringify({
          currency,
          amountMinor: opts.amountMinor.toString(),
          toHandle: recipient.handle,
          fromHandle: opts.from.handle,
        }),
      ],
    );
    await applyPosting(client, journal.rows[0].id, source, -opts.amountMinor, balances);
    await applyPosting(client, journal.rows[0].id, dest, opts.amountMinor, balances);
    await audit(client, opts.actorSub, opts.from.id, "transfer.sent", {
      publicId: id,
      toHandle: recipient.handle,
      currency,
      amountMinor: opts.amountMinor.toString(),
    });
    return { publicId: id, replayed: false };
  });
}

export async function receiveSandbox(opts: {
  account: AccountRow;
  actorSub: string;
  fromHandle: string;
  currency: string;
  amountMinor: bigint;
  idempotencyKey: string;
}) {
  assertSandboxMode();
  if (!isCurrency(opts.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
  const fromHandle = opts.fromHandle.trim().toLowerCase();
  const sender = await getAccountByHandle(fromHandle);
  if (!sender || sender.kind !== "sandbox_counterparty") {
    throw new AppError(422, "invalid_sender", "Sandbox receives must come from a sandbox counterparty.");
  }
  await bootstrapLedger();
  // Ensure counterparties have a balance to send from by topping them up inside the same sandbox rail.
  await fundSandbox({
    account: sender,
    actorSub: "system",
    currency: opts.currency,
    amountMinor: opts.amountMinor,
    idempotencyKey: `recvfund:${opts.idempotencyKey}`,
  });
  return transferFunds({
    from: sender,
    actorSub: opts.actorSub,
    toHandle: opts.account.handle,
    currency: opts.currency,
    amountMinor: opts.amountMinor,
    idempotencyKey: opts.idempotencyKey,
    note: `Sandbox receive from @${sender.handle}`,
  });
}

export async function swapFunds(opts: {
  account: AccountRow;
  actorSub: string;
  fromCurrency: string;
  toCurrency: string;
  amountMinor: bigint;
  quotedToMinor: bigint;
  idempotencyKey: string;
}) {
  assertSandboxMode();
  if (!isCurrency(opts.fromCurrency) || !isCurrency(opts.toCurrency)) {
    throw new AppError(422, "invalid_currency", "Unknown currency.");
  }
  const fromCurrency = opts.fromCurrency;
  const toCurrency = opts.toCurrency;
  if (fromCurrency === toCurrency) {
    throw new AppError(422, "same_currency", "Choose two different currencies.");
  }
  const key = requireIdempotencyKey(opts.idempotencyKey);
  await bootstrapLedger();
  return withTransaction(async (client) => {
    const replay = await existingEntry(client, opts.account.id, key);
    if (replay) return { publicId: replay.public_id, replayed: true };
    const fromWallet = await walletFor(client, opts.account.id, fromCurrency);
    const toWallet = await walletFor(client, opts.account.id, toCurrency);
    const fromClearing = await clearingFor(client, fromCurrency);
    const toClearing = await clearingFor(client, toCurrency);
    const balances = await lockBalances(client, [
      fromWallet.id,
      toWallet.id,
      fromClearing.id,
      toClearing.id,
    ]);
    const id = publicId();
    const journal = await client.query<{ id: string }>(
      `insert into journal_entries
        (public_id, idempotency_scope, idempotency_key, entry_type, description, actor_account_id, metadata)
       values ($1, $2, $3, 'swap', $4, $5, $6::jsonb)
       returning id::text`,
      [
        id,
        opts.account.id,
        key,
        `Sandbox swap ${fromCurrency} to ${toCurrency}`,
        opts.account.id,
        JSON.stringify({
          fromCurrency,
          toCurrency,
          amountMinor: opts.amountMinor.toString(),
          quotedToMinor: opts.quotedToMinor.toString(),
        }),
      ],
    );
    await applyPosting(client, journal.rows[0].id, fromWallet, -opts.amountMinor, balances);
    await applyPosting(client, journal.rows[0].id, fromClearing, opts.amountMinor, balances);
    await applyPosting(client, journal.rows[0].id, toClearing, -opts.quotedToMinor, balances);
    await applyPosting(client, journal.rows[0].id, toWallet, opts.quotedToMinor, balances);
    await audit(client, opts.actorSub, opts.account.id, "swap.executed", {
      publicId: id,
      fromCurrency,
      toCurrency,
    });
    return { publicId: id, replayed: false };
  });
}

export async function listActivity(accountId: string, limit = 50) {
  const rows = await sql<{
    public_id: string;
    entry_type: string;
    description: string;
    created_at: string;
    metadata: Record<string, unknown>;
    amount_minor: string;
    currency: string;
  }>(
    `select j.public_id, j.entry_type, j.description, j.created_at, j.metadata,
            p.amount_minor::text, p.currency
     from journal_entries j
     join postings p on p.journal_entry_id = j.id
     join ledger_accounts la on la.id = p.ledger_account_id
     where la.account_id = $1 and la.code = 'wallet'
     order by j.created_at desc, j.id desc
     limit $2`,
    [accountId, limit],
  );
  return rows.map((row) => ({
    id: row.public_id,
    type: row.entry_type,
    description: row.description,
    createdAt: row.created_at,
    currency: row.currency,
    amountMinor: row.amount_minor,
    display: formatMinor(asBigint(row.amount_minor), row.currency as CurrencyCode),
    metadata: row.metadata,
  }));
}

export async function statementCsv(accountId: string): Promise<string> {
  const rows = await listActivity(accountId, 1000);
  const header = "id,created_at,type,currency,amount_minor,display,description";
  const lines = rows.map((row) =>
    [row.id, row.createdAt, row.type, row.currency, row.amountMinor, row.display, csv(row.description)].join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}

function csv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export async function directory() {
  const rows = await sql<AccountRow>(
    `select id::text, owner_sub, handle, display_name, kind, onboarded_at
     from accounts
     where kind in ('person', 'sandbox_counterparty') and onboarded_at is not null
     order by kind, handle`,
  );
  return rows.map((row) => ({
    handle: row.handle,
    displayName: row.display_name,
    kind: row.kind,
  }));
}

export async function journalIsBalanced(): Promise<boolean> {
  const rows = await sql<{ journal_entry_id: string; currency: string; total: string }>(
    `select journal_entry_id::text, currency, sum(amount_minor)::text as total
     from postings
     group by journal_entry_id, currency
     having sum(amount_minor) <> 0`,
  );
  return rows.length === 0;
}
