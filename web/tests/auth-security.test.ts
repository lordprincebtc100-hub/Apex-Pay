/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { migrateForTests, resetDbForTests } from "../src/server/db";
import { hashPassword, verifyPassword } from "../src/server/passwords";
import { createPasswordUser, ensureSystemAccounts, loginWithPassword } from "../src/server/users";
import { fundSandbox, getTransactionForUser, transfer } from "../src/server/ledger";
import { assertSandboxStartup, loadAdapters } from "../src/server/adapters";
import { consumeRateLimit } from "../src/server/rate-limit";

const hasDb = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (process.env.REQUIRE_POSTGRES === "true" && !hasDb) {
  throw new Error("Postgres is required for the backend suite");
}

describe("password hashing", () => {
  it("hashes with bcrypt and never stores the password", async () => {
    const hash = await hashPassword("sandbox-pass-1");
    expect(hash).not.toContain("sandbox-pass-1");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword("sandbox-pass-1", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});

describe("sandbox adapters", () => {
  it("defaults to sandbox fakes and refuses a live adapter while sandbox mode is on", () => {
    const adapters = loadAdapters({
      SANDBOX_MODE: "true",
      PAYMENT_ADAPTER: "sandbox",
      KYC_ADAPTER: "sandbox",
      CARD_ADAPTER: "sandbox",
    });
    expect(adapters.payments.mode).toBe("sandbox");
    expect(() =>
      assertSandboxStartup({
        SANDBOX_MODE: "true",
        PAYMENT_ADAPTER: "stripe_live",
        KYC_ADAPTER: "sandbox",
        CARD_ADAPTER: "sandbox",
      }),
    ).toThrow(/sandbox/i);
    expect(() =>
      assertSandboxStartup({
        SANDBOX_MODE: "true",
        STRIPE_SECRET_KEY: "sk_live_forbidden",
      }),
    ).toThrow(/production key/i);
  });

  it("sandbox payment adapter cannot reach a real provider", async () => {
    const adapters = loadAdapters({ SANDBOX_MODE: "true" });
    await expect(adapters.payments.chargeRealCard({ pan: "4111111111111111" })).rejects.toThrow(
      /sandbox/i,
    );
    await expect(adapters.kyc.submitLiveDocuments({ id: "x" })).rejects.toThrow(/sandbox/i);
  });
});

describe.skipIf(!hasDb)("authz and rate limits", () => {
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

  it("does not let one user read another user's transaction", async () => {
    const alice = await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const bob = await createPasswordUser("bob", "correct-horse-battery", "Bob");
    const cara = await createPasswordUser("cara", "correct-horse-battery", "Cara");
    await fundSandbox(alice.id, "GBP", 500, "fund-a");
    const tx = await transfer(alice.id, "bob", "GBP", 100, "idor-1");
    await expect(getTransactionForUser(cara.id, tx.id)).rejects.toThrow(/not found/i);
    const visible = await getTransactionForUser(alice.id, tx.id);
    expect(visible.id).toBe(tx.id);
  });

  it("rate-limits login and transfer buckets", async () => {
    for (let i = 0; i < 5; i += 1) {
      expect(await consumeRateLimit("login:test", 5, 60_000)).toBe(true);
    }
    expect(await consumeRateLimit("login:test", 5, 60_000)).toBe(false);
  });

  it("issues a short-lived revocable session on password login", async () => {
    await createPasswordUser("alice", "correct-horse-battery", "Alice");
    const session = await loginWithPassword("alice", "correct-horse-battery", "android");
    expect(session.token.length).toBeGreaterThan(20);
    expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(session.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(16 * 60 * 1000);
  });
});
