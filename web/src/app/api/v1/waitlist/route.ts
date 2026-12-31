/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { clientIp, error, json, readJson, requireRateLimit } from "@/server/http";
import { addWaitlistEmail, publicWaitlistEnabled } from "@/server/waitlist";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!publicWaitlistEnabled()) return error("Waitlist is closed", 403);
  const limited = await requireRateLimit(`waitlist:${clientIp(request)}`, 8, 15 * 60_000);
  if (limited) return limited;
  try {
    const body = await readJson(request);
    await addWaitlistEmail(body.email);
    return json({
      ok: true,
      message: "You are on the waitlist. We will only use this email to contact you about Apex Pay.",
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Waitlist signup failed");
  }
}
