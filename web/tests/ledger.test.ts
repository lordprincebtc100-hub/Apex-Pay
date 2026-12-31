import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "../src/lib/db";
import {
  bootstrapLedger,
  completeOnboarding,
  ensurePersonAccount,
  fundSandbox,
  journalIsBalanced,
  listWallets,
  transferFunds,
} from "../src/lib/ledger";

const hasDb = Boolean(process.env.DATABASE_URL);

async function reset() {
  await sql("drop schema public cascade");
  await sql("create schema public");
  await sql(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const { readdir, readFile } = await import("node:fs/promises");
  const files = (await readdir("migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    await sql(await readFile(`migrations/${file}`, "utf8"));
    await sql("insert into schema_migrations (name) values ($1)", [file]);
  }
}

describe.skipIf(!hasDb)("ledger", () => {
  beforeAll(async () => {
    process.env.APEX_MODE = "sandbox";
  });

  beforeEach(async () => {
    await reset();
    await bootstrapLedger();
  });

  afterAll(async () => {
    await reset();
  });

  it("funds, transfers, and keeps the journal balanced", async () => {
    const alice = await ensurePersonAccount("user:alice", "Alice");
    const bob = await ensurePersonAccount("user:bob", "Bob");
    await completeOnboarding(alice, "Alice", "alice.sandbox");
    await completeOnboarding(bob, "Bob", "bob.sandbox");
    await fundSandbox({
      account: alice,
      actorSub: "user:alice",
      currency: "NGN",
      amountMinor: 10_000n,
      idempotencyKey: "fund-alice-1",
    });
    await transferFunds({
      from: { ...alice, handle: "alice.sandbox" },
      actorSub: "user:alice",
      toHandle: "bob.sandbox",
      currency: "NGN",
      amountMinor: 2500n,
        idempotencyKey: "send-key-1",
    });
    const aliceWallets = await listWallets(alice.id);
    const bobWallets = await listWallets(bob.id);
    expect(aliceWallets.find((w) => w.currency === "NGN")?.amountMinor).toBe("7500");
    expect(bobWallets.find((w) => w.currency === "NGN")?.amountMinor).toBe("2500");
    expect(await journalIsBalanced()).toBe(true);
  });

  it("replays the same idempotency key without double spending", async () => {
    const alice = await ensurePersonAccount("user:alice", "Alice");
    await completeOnboarding(alice, "Alice", "alice.sandbox");
    const first = await fundSandbox({
      account: alice,
      actorSub: "user:alice",
      currency: "NGN",
      amountMinor: 5000n,
      idempotencyKey: "same-key-1",
    });
    const second = await fundSandbox({
      account: alice,
      actorSub: "user:alice",
      currency: "NGN",
      amountMinor: 5000n,
      idempotencyKey: "same-key-1",
    });
    expect(second.replayed).toBe(true);
    expect(second.publicId).toBe(first.publicId);
    const wallets = await listWallets(alice.id);
    expect(wallets.find((w) => w.currency === "NGN")?.amountMinor).toBe("5000");
  });

  it("rejects transfers that would go negative", async () => {
    const alice = await ensurePersonAccount("user:alice", "Alice");
    const bob = await ensurePersonAccount("user:bob", "Bob");
    await completeOnboarding(alice, "Alice", "alice.sandbox");
    await completeOnboarding(bob, "Bob", "bob.sandbox");
    await expect(
      transferFunds({
        from: { ...alice, handle: "alice.sandbox" },
        actorSub: "user:alice",
        toHandle: "bob.sandbox",
        currency: "NGN",
        amountMinor: 100n,
        idempotencyKey: "overdraft-1",
      }),
    ).rejects.toThrow(/enough test funds/);
  });

  it("creates one account when the same viewer arrives twice at once", async () => {
    const [first, second] = await Promise.all([
      ensurePersonAccount("user:dev", "Dev Viewer"),
      ensurePersonAccount("user:dev", "Dev Viewer"),
    ]);
    expect(first.id).toBe(second.id);
    const wallets = await listWallets(first.id);
    expect(wallets).toHaveLength(7);
  });

  it("serialises concurrent spends so the wallet cannot go negative", async () => {
    const alice = await ensurePersonAccount("user:alice", "Alice");
    const bob = await ensurePersonAccount("user:bob", "Bob");
    await completeOnboarding(alice, "Alice", "alice.sandbox");
    await completeOnboarding(bob, "Bob", "bob.sandbox");
    await fundSandbox({
      account: alice,
      actorSub: "user:alice",
      currency: "NGN",
      amountMinor: 1000n,
      idempotencyKey: "fund-concurrent",
    });
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) =>
        transferFunds({
          from: { ...alice, handle: "alice.sandbox" },
          actorSub: "user:alice",
          toHandle: "bob.sandbox",
          currency: "NGN",
          amountMinor: 200n,
          idempotencyKey: `concurrent-${i}`,
        }),
      ),
    );
    const fulfilled = results.filter((r) => r.status === "fulfilled").length;
    expect(fulfilled).toBe(5);
    const wallets = await listWallets(alice.id);
    expect(wallets.find((w) => w.currency === "NGN")?.amountMinor).toBe("0");
    expect(await journalIsBalanced()).toBe(true);
  });
});
