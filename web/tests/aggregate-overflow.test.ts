/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { migrateForTests, resetDbForTests, sql } from "../src/server/db";
import { accountBalance, listWallets, rebuildBalances } from "../src/server/ledger";
import { createPasswordUser, ensureSystemAccounts } from "../src/server/users";

const UNSAFE_TOTAL = "9007199254740993";

describe("aggregate overflow", () => {
  beforeAll(async () => {
    await migrateForTests();
    await resetDbForTests();
    await ensureSystemAccounts();
  });

  it("refuses a seeded wallet balance above Number.MAX_SAFE_INTEGER without rounding", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const wallet = await sql<{ id: string }>(
      "select id from ledger_accounts where owner_user_id = $1 and currency = 'GBP'",
      [alice.id],
    );
    const mint = await sql<{ id: string }>(
      "select id from ledger_accounts where code = 'system:mint:GBP'",
    );
    const txId = randomUUID();
    await sql(
      `insert into journal_transactions
        (id, idempotency_scope, idempotency_key, kind, actor_user_id, memo)
       values ($1, 'overflow', 'overflow-seed', 'sandbox_fund', $2, 'overflow seed')`,
      [txId, alice.id],
    );
    await sql(
      `insert into journal_entries (id, transaction_id, account_id, amount_minor, currency)
       values ($1, $2, $3, $4::bigint, 'GBP'), ($5, $2, $6, $7::bigint, 'GBP')`,
      [randomUUID(), txId, wallet[0]!.id, UNSAFE_TOTAL, randomUUID(), mint[0]!.id, `-${UNSAFE_TOTAL}`],
    );

    const raw = await sql<{ balance: string }>(
      `select coalesce(sum(e.amount_minor), 0)::text as balance
       from journal_entries e
       where e.account_id = $1`,
      [wallet[0]!.id],
    );
    expect(raw[0]?.balance).toBe(UNSAFE_TOTAL);
    expect(String(Number(raw[0]?.balance))).not.toBe(UNSAFE_TOTAL);

    await expect(accountBalance(alice.id, "GBP")).rejects.toThrow(/safe integer/i);
    await expect(listWallets(alice.id)).rejects.toThrow(/safe integer/i);
    await expect(rebuildBalances()).rejects.toThrow(/safe integer/i);
  });
});
