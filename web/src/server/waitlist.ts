/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { randomUUID } from "node:crypto";
import { sql } from "./db";

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function publicWaitlistEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  // Local development keeps the form. Published hosts stay closed unless the flag is on.
  if ((env.CURSOR_APP_ID ?? "").trim() === "") return true;
  const flag = (env.ALLOW_PUBLIC_WAITLIST ?? "").trim().toLowerCase();
  return flag === "true" || flag === "1" || flag === "on";
}

export function normalizeEmail(value: unknown): string {
  if (typeof value !== "string") throw new Error("Email is required");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) throw new Error("Enter a valid email address");
  return email;
}

export async function addWaitlistEmail(emailRaw: unknown): Promise<{ stored: boolean }> {
  const email = normalizeEmail(emailRaw);
  await sql(
    `insert into waitlist_signups (id, email)
     values ($1, $2)
     on conflict (email) do nothing`,
    [randomUUID(), email],
  );
  return { stored: true };
}
