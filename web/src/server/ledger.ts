/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { randomUUID } from "node:crypto";
import { adapters } from "./adapters";
import { DAILY_SEND_LIMIT_MINOR, TRANSFER_FEE_MINOR, type Currency } from "./config";
import { sql, withTransaction } from "./db";
import { assertCurrency, assertPositiveMinor } from "./money";
import { ensureSystemAccounts, ensureUserWallets, getUserByHandle } from "./users";

export type JournalLine = {
  accountId: string;
  amountMinor: number;
  currency: string;
};

export type PostedTx = {
  id: string;
  kind: string;
  memo: string;
  created_at: string;
};

type AccountRow = {
  id: string;
  owner_user_id: string | null;
  code: string;
  currency: string;
  kind: string;
};

export async function accountBalance(userId: string, currency: string): Promise<number> {
  const rows = await sql<{ balance: string }>(
    `select coalesce(sum(e.amount_minor), 0)::text as balance
     from ledger_accounts a
     left join journal_entries e on e.account_id = a.id
     where a.owner_user_id = $1 and a.currency = $2 and a.kind = 'user_wallet'`,
    [userId, currency],
  );
  return Number(rows[0]?.balance ?? "0");
}

export async function listWallets(userId: string) {
  await ensureUserWallets(userId);
  const rows = await sql<{ currency: string; balance: string }>(
    `select a.currency, coalesce(sum(e.amount_minor), 0)::text as balance
     from ledger_accounts a
     left join journal_entries e on e.account_id = a.id
     where a.owner_user_id = $1 and a.kind = 'user_wallet'
     group by a.currency
     order by a.currency`,
    [userId],
  );
  return rows.map((row) => ({
    currency: row.currency,
    balance_minor: Number(row.balance),
  }));
}

export async function rebuildBalances() {
  const rows = await sql<{
    account_id: string;
    owner_user_id: string | null;
    currency: string;
    code: string;
    balance_minor: string;
  }>(
    `select a.id as account_id, a.owner_user_id, a.currency, a.code,
            coalesce(sum(e.amount_minor), 0)::text as balance_minor
     from ledger_accounts a
     left join journal_entries e on e.account_id = a.id
     group by a.id
     order by a.code`,
  );
  return rows.map((row) => ({ ...row, balance_minor: Number(row.balance_minor) }));
}

export async function postJournal(input: {
  actorUserId: string | null;
  kind: string;
  memo: string;
  idempotencyScope: string;
  idempotencyKey: string;
  reversesId?: string | null;
  lines: JournalLine[];
  afterLock?: (tx: { query: <T>(text: string, params?: unknown[]) => Promise<{ rows: T[] }> }) => Promise<void>;
}): Promise<PostedTx> {
  if (!input.idempotencyKey || input.idempotencyKey.length < 4 || input.idempotencyKey.length > 96) {
    throw new Error("Idempotency key is required");
  }
  if (input.lines.length < 2) throw new Error("A journal transaction needs at least two entries");
  const totals = new Map<string, number>();
  for (const line of input.lines) {
    if (!Number.isInteger(line.amountMinor) || line.amountMinor === 0) {
      throw new Error("Each entry must be a non-zero integer");
    }
    totals.set(line.currency, (totals.get(line.currency) ?? 0) + line.amountMinor);
  }
  for (const [currency, total] of totals) {
    if (total !== 0) throw new Error(`Journal entries must sum to zero for ${currency}`);
  }

  return withTransaction(async (tx) => {
    const existing = await tx.query<PostedTx>(
      `select id, kind, memo, created_at::text as created_at
       from journal_transactions
       where idempotency_scope = $1 and idempotency_key = $2`,
      [input.idempotencyScope, input.idempotencyKey],
    );
    if (existing.rows[0]) {
      const posted = await tx.query<{ memo: string; kind: string }>(
        "select memo, kind from journal_transactions where id = $1",
        [existing.rows[0].id],
      );
      if (posted.rows[0]?.kind !== input.kind || posted.rows[0]?.memo !== input.memo) {
        throw new Error("Idempotency key reused with a different payload");
      }
      return existing.rows[0];
    }

    const accountIds = [...new Set(input.lines.map((line) => line.accountId))].sort();
    const locked = await tx.query<AccountRow>(
      `select id, owner_user_id, code, currency, kind
       from ledger_accounts
       where id = any($1::uuid[])
       order by id
       for update`,
      [accountIds],
    );
    if (locked.rows.length !== accountIds.length) throw new Error("Unknown ledger account");
    if (input.afterLock) await input.afterLock(tx);

    for (const account of locked.rows) {
      if (account.kind !== "user_wallet") continue;
      const sum = await tx.query<{ balance: string }>(
        "select coalesce(sum(amount_minor),0)::text as balance from journal_entries where account_id = $1",
        [account.id],
      );
      const delta = input.lines
        .filter((line) => line.accountId === account.id)
        .reduce((acc, line) => acc + line.amountMinor, 0);
      if (Number(sum.rows[0]?.balance ?? "0") + delta < 0) {
        throw new Error("Insufficient sandbox funds");
      }
    }

    const txId = randomUUID();
    let inserted: { rows: PostedTx[] };
    try {
      inserted = await tx.query<PostedTx>(
        `insert into journal_transactions
          (id, idempotency_scope, idempotency_key, kind, actor_user_id, memo, reverses_id)
         values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (idempotency_scope, idempotency_key) do nothing
         returning id, kind, memo, created_at::text as created_at`,
        [
          txId,
          input.idempotencyScope,
          input.idempotencyKey,
          input.kind,
          input.actorUserId,
          input.memo,
          input.reversesId ?? null,
        ],
      );
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      const constraint =
        typeof error === "object" && error && "constraint" in error ? String(error.constraint) : "";
      if (code === "23505" && constraint.includes("reverses_id")) {
        throw new Error("Transaction already reversed");
      }
      throw error;
    }
    if (!inserted.rows[0]) {
      const replay = await tx.query<PostedTx>(
        `select id, kind, memo, created_at::text as created_at
         from journal_transactions
         where idempotency_scope = $1 and idempotency_key = $2`,
        [input.idempotencyScope, input.idempotencyKey],
      );
      if (!replay.rows[0]) throw new Error("Idempotency replay failed");
      if (replay.rows[0].kind !== input.kind || replay.rows[0].memo !== input.memo) {
        throw new Error("Idempotency key reused with a different payload");
      }
      return replay.rows[0];
    }
    for (const line of input.lines) {
      await tx.query(
        `insert into journal_entries (id, transaction_id, account_id, amount_minor, currency)
         values ($1, $2, $3, $4, $5)`,
        [randomUUID(), txId, line.accountId, line.amountMinor, line.currency],
      );
    }
    await tx.query(
      `insert into audit_events (actor_user_id, action, target, detail)
       values ($1, $2, $3, $4::jsonb)`,
      [
        input.actorUserId,
        `ledger.${input.kind}`,
        txId,
        JSON.stringify({ memo: input.memo, idempotency_key: input.idempotencyKey }),
      ],
    );
    return {
      id: txId,
      kind: input.kind,
      memo: input.memo,
      created_at: new Date().toISOString(),
    };
  });
}

async function walletAccount(userId: string, currency: Currency): Promise<AccountRow> {
  await ensureUserWallets(userId);
  const rows = await sql<AccountRow>(
    "select id, owner_user_id, code, currency, kind from ledger_accounts where code = $1",
    [`user:${userId}:${currency}`],
  );
  if (!rows[0]) throw new Error("Wallet not found");
  return rows[0];
}

async function systemAccount(kind: "mint" | "fees" | "fx", currency: Currency): Promise<AccountRow> {
  await ensureSystemAccounts();
  const rows = await sql<AccountRow>(
    "select id, owner_user_id, code, currency, kind from ledger_accounts where code = $1",
    [`system:${kind}:${currency}`],
  );
  if (!rows[0]) throw new Error("System account missing");
  return rows[0];
}

export async function fundSandbox(
  userId: string,
  currencyRaw: string,
  amountRaw: number,
  idempotencyKey: string,
): Promise<PostedTx> {
  const currency = assertCurrency(currencyRaw);
  const amount = assertPositiveMinor(amountRaw);
  await adapters().payments.addTestFunds(amount);
  const wallet = await walletAccount(userId, currency);
  const mint = await systemAccount("mint", currency);
  return postJournal({
    actorUserId: userId,
    kind: "sandbox_fund",
    memo: `sandbox_fund:${currency}:${amount}`,
    idempotencyScope: userId,
    idempotencyKey,
    lines: [
      { accountId: mint.id, amountMinor: -amount, currency },
      { accountId: wallet.id, amountMinor: amount, currency },
    ],
  });
}

export async function transfer(
  fromUserId: string,
  toHandle: string,
  currencyRaw: string,
  amountRaw: number,
  idempotencyKey: string,
): Promise<PostedTx> {
  const currency = assertCurrency(currencyRaw);
  const amount = assertPositiveMinor(amountRaw);
  const recipient = await getUserByHandle(toHandle);
  if (!recipient) throw new Error("Recipient not found");
  if (recipient.id === fromUserId) throw new Error("Cannot send to yourself");
  const from = await walletAccount(fromUserId, currency);
  const to = await walletAccount(recipient.id, currency);
  const fee = TRANSFER_FEE_MINOR;
  const lines: JournalLine[] = [
    { accountId: from.id, amountMinor: -(amount + fee), currency },
    { accountId: to.id, amountMinor: amount, currency },
  ];
  if (fee > 0) {
    const fees = await systemAccount("fees", currency);
    lines.push({ accountId: fees.id, amountMinor: fee, currency });
  }
  return postJournal({
    actorUserId: fromUserId,
    kind: "transfer",
    memo: `transfer:${recipient.handle}:${currency}:${amount}`,
    idempotencyScope: fromUserId,
    idempotencyKey,
    lines,
    afterLock: async (tx) => {
      const sentToday = await tx.query<{ total: string }>(
        `select coalesce(sum(-e.amount_minor),0)::text as total
         from journal_transactions t
         join journal_entries e on e.transaction_id = t.id
         join ledger_accounts a on a.id = e.account_id
         where t.actor_user_id = $1 and t.kind = 'transfer' and a.owner_user_id = $1
           and a.currency = $2 and e.amount_minor < 0 and t.created_at > now() - interval '1 day'`,
        [fromUserId, currency],
      );
      if (Number(sentToday.rows[0]?.total ?? "0") + amount > DAILY_SEND_LIMIT_MINOR[currency]) {
        throw new Error("Daily sandbox send limit exceeded");
      }
    },
  });
}

export async function listTransactions(userId: string) {
  return sql<{
    id: string;
    kind: string;
    memo: string;
    created_at: string;
    amount_minor: string;
    currency: string;
  }>(
    `select t.id, t.kind, t.memo, t.created_at::text as created_at,
            e.amount_minor::text as amount_minor, e.currency
     from journal_transactions t
     join journal_entries e on e.transaction_id = t.id
     join ledger_accounts a on a.id = e.account_id
     where a.owner_user_id = $1
     order by t.created_at desc
     limit 200`,
    [userId],
  );
}

export async function getTransactionForUser(userId: string, txId: string) {
  const rows = await sql<{
    id: string;
    kind: string;
    memo: string;
    created_at: string;
    actor_user_id: string | null;
  }>(
    `select t.id, t.kind, t.memo, t.created_at::text as created_at, t.actor_user_id
     from journal_transactions t
     where t.id = $1
       and exists (
         select 1 from journal_entries e
         join ledger_accounts a on a.id = e.account_id
         where e.transaction_id = t.id and a.owner_user_id = $2
       )`,
    [txId, userId],
  );
  if (!rows[0]) throw new Error("Transaction not found");
  const entries = await sql<{ amount_minor: string; currency: string; handle: string | null }>(
    `select e.amount_minor::text as amount_minor, e.currency, u.handle
     from journal_entries e
     join ledger_accounts a on a.id = e.account_id
     left join users u on u.id = a.owner_user_id
     where e.transaction_id = $1`,
    [txId],
  );
  return { ...rows[0], entries };
}

const USER_REVERSIBLE_KINDS = new Set(["sandbox_fund", "fx_swap"]);

export async function reverseTransaction(
  userId: string,
  txId: string,
  idempotencyKey: string,
): Promise<PostedTx> {
  const original = await getTransactionForUser(userId, txId);
  if (original.actor_user_id !== userId) throw new Error("Transaction not found");
  if (original.kind === "reversal") throw new Error("A reversal cannot be reversed");
  if (!USER_REVERSIBLE_KINDS.has(original.kind)) {
    throw new Error("Only your own sandbox funding and FX swaps can be reversed");
  }
  const prior = await sql<{ id: string }>(
    "select id from journal_transactions where reverses_id = $1",
    [txId],
  );
  if (prior[0]) throw new Error("Transaction already reversed");
  const entries = await sql<{ account_id: string; amount_minor: string; currency: string }>(
    "select account_id, amount_minor::text as amount_minor, currency from journal_entries where transaction_id = $1",
    [txId],
  );
  return postJournal({
    actorUserId: userId,
    kind: "reversal",
    memo: `reversal:${txId}`,
    idempotencyScope: userId,
    idempotencyKey,
    reversesId: txId,
    lines: entries.map((entry) => ({
      accountId: entry.account_id,
      amountMinor: -Number(entry.amount_minor),
      currency: entry.currency,
    })),
  });
}

const INDICATIVE_RATES: Record<string, number> = {
  "GBP:NGN": 1800_00,
  "GBP:USD": 1_27,
  "GBP:EUR": 1_16,
  "USD:GBP": 79,
  "USD:NGN": 1417_00,
  "USD:EUR": 92,
  "EUR:GBP": 86,
  "EUR:USD": 1_09,
  "EUR:NGN": 1550_00,
  "NGN:GBP": 1,
  "NGN:USD": 1,
  "NGN:EUR": 1,
};

export function quoteFx(fromRaw: string, toRaw: string, amountRaw: number) {
  const from = assertCurrency(fromRaw);
  const to = assertCurrency(toRaw);
  const amount = assertPositiveMinor(amountRaw);
  if (from === to) {
    return {
      from,
      to,
      send_minor: amount,
      receive_minor: amount,
      rate_display: "1",
      indicative: true,
      sandbox: true,
    };
  }
  const receive = convertMinor(from, to, amount);
  return {
    from,
    to,
    send_minor: amount,
    receive_minor: receive,
    rate_display: `${receive}/${amount}`,
    indicative: true,
    sandbox: true,
    source: "sandbox_fixed_table",
  };
}

function convertMinor(from: Currency, to: Currency, amount: number): number {
  if (from === "GBP" && to === "NGN") return amount * 1800;
  if (from === "NGN" && to === "GBP") return Math.trunc(amount / 1800);
  if (from === "GBP" && to === "USD") return Math.trunc((amount * 127) / 100);
  if (from === "USD" && to === "GBP") return Math.trunc((amount * 100) / 127);
  if (from === "GBP" && to === "EUR") return Math.trunc((amount * 116) / 100);
  if (from === "EUR" && to === "GBP") return Math.trunc((amount * 100) / 116);
  if (from === "USD" && to === "EUR") return Math.trunc((amount * 92) / 100);
  if (from === "EUR" && to === "USD") return Math.trunc((amount * 100) / 92);
  if (from === "USD" && to === "NGN") return amount * 1417;
  if (from === "NGN" && to === "USD") return Math.trunc(amount / 1417);
  if (from === "EUR" && to === "NGN") return amount * 1550;
  if (from === "NGN" && to === "EUR") return Math.trunc(amount / 1550);
  return amount;
}

export async function swapFx(
  userId: string,
  fromRaw: string,
  toRaw: string,
  amountRaw: number,
  idempotencyKey: string,
): Promise<PostedTx> {
  const quote = quoteFx(fromRaw, toRaw, amountRaw);
  if (quote.from === quote.to) throw new Error("Choose two different currencies");
  if (quote.receive_minor <= 0) throw new Error("Amount too small to convert");
  const fromWallet = await walletAccount(userId, quote.from);
  const toWallet = await walletAccount(userId, quote.to);
  const fxFrom = await systemAccount("fx", quote.from);
  const fxTo = await systemAccount("fx", quote.to);
  return postJournal({
    actorUserId: userId,
    kind: "fx_swap",
    memo: `fx:${quote.from}:${quote.to}:${quote.send_minor}:${quote.receive_minor}`,
    idempotencyScope: userId,
    idempotencyKey,
    lines: [
      { accountId: fromWallet.id, amountMinor: -quote.send_minor, currency: quote.from },
      { accountId: fxFrom.id, amountMinor: quote.send_minor, currency: quote.from },
      { accountId: fxTo.id, amountMinor: -quote.receive_minor, currency: quote.to },
      { accountId: toWallet.id, amountMinor: quote.receive_minor, currency: quote.to },
    ],
  });
}

export async function statementCsv(userId: string): Promise<string> {
  const rows = await listTransactions(userId);
  const header = "id,kind,memo,amount_minor,currency,created_at";
  const body = rows
    .map((row) =>
      [row.id, row.kind, row.memo, String(row.amount_minor), row.currency, row.created_at]
        .map(csvCell)
        .join(","),
    )
    .join("\n");
  return `${header}\n${body}\n`;
}

export function csvCell(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(guarded)) return `"${guarded.replaceAll('"', '""')}"`;
  return guarded;
}
