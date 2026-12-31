import { beforeAll, describe, expect, it } from "vitest";
import { migrateForTests, sql } from "../src/server/db";
import { addWaitlistEmail, normalizeEmail } from "../src/server/waitlist";

const hasDb = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);

describe("waitlist validation", () => {
  it("rejects invalid emails", () => {
    expect(() => normalizeEmail("not-an-email")).toThrow(/valid email/i);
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
