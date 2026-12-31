/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { migrateForTests, resetDbForTests, sql } from "../src/server/db";
import {
  accountBalance,
  fundSandbox,
  postJournal,
  getTransactionForUser,
  listTransactions,
  rebuildBalances,
  reverseTransaction,
  convertMinor,
  quoteFx,
  swapFx,
  transfer,
} from "../src/server/ledger";
import { createPasswordUser, ensureSystemAccounts } from "../src/server/users";

const hasDb = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (process.env.REQUIRE_POSTGRES === "true" && !hasDb) {
  throw new Error("Postgres is required for the backend suite");
}

describe.skipIf(!hasDb)("sandbox ledger", () => {
  beforeAll(async () => {
    await migrateForTests();
  });

  beforeEach(async () => {
    await resetDbForTests();
    await ensureSystemAccounts();
  });

  afterAll(async () => {
    await resetDbForTests();
  });

  it("posts a balanced double-entry journal and derives the wallet from entries", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await fundSandbox(alice.id, "GBP", 5_00, "fund-alice-1");
    const balance = await accountBalance(alice.id, "GBP");
    expect(balance).toBe(500);
    const sums = await sql<{ currency: string; total: string }>(
      "select currency, coalesce(sum(amount_minor),0)::text as total from journal_entries group by currency",
    );
    expect(sums.every((row) => row.total === "0")).toBe(true);
    const stored = await sql<{ exists: boolean }>(
      "select exists (select 1 from information_schema.columns where table_name = 'ledger_accounts' and column_name = 'balance') as exists",
    );
    expect(stored[0]?.exists).toBe(false);
  });

  it("rejects floats and non-integer minor units", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await expect(fundSandbox(alice.id, "GBP", 10.5 as unknown as number, "bad-float")).rejects.toThrow(
      /integer/i,
    );
  });

  it("replays the same idempotency key without moving money twice", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const bob = await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 1_000, "fund-alice-2");
    const first = await transfer(alice.id, "bob", "GBP", 250, "pay-1");
    const second = await transfer(alice.id, "bob", "GBP", 250, "pay-1");
    expect(second.id).toBe(first.id);
    expect(await accountBalance(alice.id, "GBP")).toBe(750);
    expect(await accountBalance(bob.id, "GBP")).toBe(250);
  });

  it("rejects a reused idempotency key with a different payload", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 1_000, "fund-alice-3");
    await transfer(alice.id, "bob", "GBP", 100, "pay-same");
    await expect(transfer(alice.id, "bob", "GBP", 200, "pay-same")).rejects.toThrow(/idempotency/i);
  });

  it("prevents concurrent transfers from overdrawing one account", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await createPasswordUser("cara", "correct-horse-battery", "Cara");
    await fundSandbox(alice.id, "GBP", 100, "fund-alice-4");
    const results = await Promise.allSettled([
      transfer(alice.id, "bob", "GBP", 80, "race-a"),
      transfer(alice.id, "cara", "GBP", 80, "race-b"),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(await accountBalance(alice.id, "GBP")).toBe(20);
    expect((await accountBalance(alice.id, "GBP")) >= 0).toBe(true);
  });

  it("corrects with a reversing entry and never updates posted rows", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const funded = await fundSandbox(alice.id, "GBP", 400, "fund-alice-5");
    await reverseTransaction(alice.id, funded.id, "rev-1");
    expect(await accountBalance(alice.id, "GBP")).toBe(0);
    await expect(
      sql("update journal_entries set amount_minor = 1 where transaction_id = $1", [funded.id]),
    ).rejects.toThrow(/append-only/i);
  });

  it("refuses a second reversal of the same sandbox funding", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const funded = await fundSandbox(alice.id, "GBP", 10_000, "fund-double-rev");
    await reverseTransaction(alice.id, funded.id, "rev-once");
    await expect(reverseTransaction(alice.id, funded.id, "rev-twice")).rejects.toThrow(/already reversed/i);
    expect(await accountBalance(alice.id, "GBP")).toBe(0);
  });

  it("lets only one concurrent reversal succeed", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const funded = await fundSandbox(alice.id, "GBP", 10_000, "fund-concurrent-rev");
    const results = await Promise.allSettled([
      reverseTransaction(alice.id, funded.id, "rev-race-a"),
      reverseTransaction(alice.id, funded.id, "rev-race-b"),
    ]);
    expect(results.filter((row) => row.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((row) => row.status === "rejected")).toHaveLength(1);
    expect(await accountBalance(alice.id, "GBP")).toBe(0);
  });

  it("refuses a sender reversing a completed transfer", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const bob = await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 10_000, "fund-transfer-rev");
    const tx = await transfer(alice.id, "bob", "GBP", 10_000, "pay-no-rev");
    await expect(reverseTransaction(alice.id, tx.id, "rev-transfer")).rejects.toThrow(/FX swaps/i);
    expect(await accountBalance(alice.id, "GBP")).toBe(0);
    expect(await accountBalance(bob.id, "GBP")).toBe(10_000);
  });

  it("allows at most two concurrent £200 sends against the £500 daily limit", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const bob = await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 200_000, "fund-daily-race");
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, (_, index) =>
        transfer(alice.id, "bob", "GBP", 20_000, `daily-race-${index}`),
      ),
    );
    const succeeded = results.filter((row) => row.status === "fulfilled").length;
    expect(succeeded).toBeLessThanOrEqual(2);
    expect(succeeded).toBeGreaterThan(0);
    expect(await accountBalance(bob.id, "GBP")).toBe(succeeded * 20_000);
  });

  it("rebuilds every balance from the journal", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await fundSandbox(alice.id, "NGN", 12_50, "fund-ngn");
    const rebuilt = await rebuildBalances();
    const wallet = rebuilt.find((row) => row.owner_user_id === alice.id && row.currency === "NGN");
    expect(wallet?.balance_minor).toBe(1250);
  });

  it("lists and rebuilds amounts above the 32-bit integer range", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await fundSandbox(alice.id, "USD", 100_000_000, "fund-cap");
    const swapped = await swapFx(alice.id, "USD", "NGN", 100_000_000, "swap-cap");
    const history = await listTransactions(alice.id);
    const ngn = history.find((row) => row.currency === "NGN" && Number(row.amount_minor) > 2_147_483_647);
    expect(ngn).toBeTruthy();
    const rebuilt = await rebuildBalances();
    const wallet = rebuilt.find((row) => row.owner_user_id === alice.id && row.currency === "NGN");
    expect(wallet?.balance_minor).toBeGreaterThan(2_147_483_647);
    const detail = await getTransactionForUser(alice.id, swapped.id);
    expect(detail.entries.some((entry) => Math.abs(Number(entry.amount_minor)) > 2_147_483_647)).toBe(true);
  });

  it("keeps a currency cycle from ending above its start", async () => {
    const start = 100_000_000;
    const eur = convertMinor("USD", "EUR", start);
    const ngn = convertMinor("EUR", "NGN", eur);
    const back = convertMinor("NGN", "USD", ngn);
    expect(back).toBeLessThanOrEqual(start);
  });

  it("keeps a round trip at or below the starting amount", async () => {
    const start = 10_000;
    const usd = convertMinor("GBP", "USD", start);
    const back = convertMinor("USD", "GBP", usd);
    expect(back).toBeLessThanOrEqual(start);
  });

  it("refuses a swap whose output is zero", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await fundSandbox(alice.id, "NGN", 1, "fund-dust");
    expect(() => quoteFx("NGN", "GBP", 1)).toThrow(/too small|zero/i);
    await expect(swapFx(alice.id, "NGN", "GBP", 1, "swap-dust")).rejects.toThrow(/too small|zero/i);
    expect(await accountBalance(alice.id, "NGN")).toBe(1);
  });

  it("keeps cap-sized conversions inside the safe integer range", () => {
    for (const from of ["GBP", "USD", "EUR", "NGN"] as const) {
      for (const to of ["GBP", "USD", "EUR", "NGN"] as const) {
        if (from === to) continue;
        const quote = quoteFx(from, to, 100_000_000);
        expect(Number.isSafeInteger(quote.receive_minor)).toBe(true);
        expect(quote.receive_minor).toBeGreaterThan(0);
        expect(quote.label).toBe("fixed fictional rates, not quotes");
      }
    }
  });

  it("replays four concurrent same-key sends after the daily limit is reached", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 50_000, "fund-limit-replay");
    await transfer(alice.id, "bob", "GBP", 40_000, "limit-prior");
    const results = await Promise.all(
      Array.from({ length: 4 }, () => transfer(alice.id, "bob", "GBP", 10_000, "same-limit-key")),
    );
    expect(new Set(results.map((row) => row.id)).size).toBe(1);
    const rows = await sql<{ n: string }>(
      "select count(*)::text as n from journal_transactions where idempotency_key = $1",
      ["same-limit-key"],
    );
    expect(rows[0]?.n).toBe("1");
    expect(await accountBalance(alice.id, "GBP")).toBe(0);
  });

  it("replays four concurrent same-key sends against an exact balance", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const bob = await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 10_000, "fund-balance-replay");
    const results = await Promise.all(
      Array.from({ length: 4 }, () => transfer(alice.id, "bob", "GBP", 10_000, "same-balance-key")),
    );
    expect(new Set(results.map((row) => row.id)).size).toBe(1);
    const rows = await sql<{ n: string }>(
      "select count(*)::text as n from journal_transactions where idempotency_key = $1",
      ["same-balance-key"],
    );
    expect(rows[0]?.n).toBe("1");
    expect(await accountBalance(bob.id, "GBP")).toBe(10_000);
  });

  it("returns the original transfer when the same idempotency key is retried concurrently", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    await createPasswordUser("bob", "correct-horse-battery", "Bob");
    await fundSandbox(alice.id, "GBP", 500, "fund-concurrent-idem");
    const [first, second] = await Promise.all([
      transfer(alice.id, "bob", "GBP", 100, "same-key"),
      transfer(alice.id, "bob", "GBP", 100, "same-key"),
    ]);
    expect(second.id).toBe(first.id);
    expect(await accountBalance(alice.id, "GBP")).toBe(400);
  });

  it("refuses an unbalanced journal post", async () => {
    await ensureSystemAccounts();
    const mint = await sql<{ id: string }>("select id from ledger_accounts where code = 'system:mint:GBP'");
    const fees = await sql<{ id: string }>("select id from ledger_accounts where code = 'system:fees:GBP'");
    await expect(
      postJournal({
        actorUserId: null,
        kind: "broken",
        memo: "unbalanced",
        idempotencyScope: "test",
        idempotencyKey: "unbalanced-1",
        lines: [
          { accountId: mint[0]!.id, amountMinor: 10, currency: "GBP" },
          { accountId: fees[0]!.id, amountMinor: -3, currency: "GBP" },
        ],
      }),
    ).rejects.toThrow(/sum to zero/i);
  });
});
