/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { beforeAll, describe, expect, it } from "vitest";
import { migrateForTests, sql } from "../src/server/db";
import { addWaitlistEmail, normalizeEmail, publicWaitlistEnabled } from "../src/server/waitlist";

const hasDb = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (process.env.REQUIRE_POSTGRES === "true" && !hasDb) {
  throw new Error("Postgres is required for the backend suite");
}

describe("waitlist validation", () => {
  it("rejects invalid emails", () => {
    expect(() => normalizeEmail("not-an-email")).toThrow(/valid email/i);
  });

  it("stays off unless ALLOW_PUBLIC_WAITLIST is set explicitly", () => {
    expect(publicWaitlistEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(publicWaitlistEnabled({ NODE_ENV: "test", CURSOR_APP_ID: "app_123" })).toBe(false);
    expect(publicWaitlistEnabled({ NODE_ENV: "test", ALLOW_PUBLIC_WAITLIST: "true" })).toBe(true);
    expect(
      publicWaitlistEnabled({
        NODE_ENV: "test",
        CURSOR_APP_ID: "app_123",
        ALLOW_PUBLIC_WAITLIST: "true",
      }),
    ).toBe(true);
  });
});

describe.skipIf(!hasDb)("waitlist storage", () => {
  beforeAll(async () => {
    await migrateForTests();
  });

  it("stores a normalised email once", async () => {
    const email = `Person-${Date.now()}@Example.com`;
    await addWaitlistEmail(email);
    await addWaitlistEmail(email.toLowerCase());
    const rows = await sql<{ email: string }>("select email from waitlist_signups where email = $1", [
      email.toLowerCase(),
    ]);
    expect(rows).toHaveLength(1);
  });
});
