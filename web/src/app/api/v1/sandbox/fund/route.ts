/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import {
  assertCsrf,
  clientIp,
  error,
  json,
  readJson,
  requireRateLimit,
  requireUser,
} from "@/server/http";
import { fundSandbox } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const limited = await requireRateLimit(`fund:${user.id}:${clientIp(request)}`, 20, 15 * 60_000);
  if (limited) return limited;
  try {
    const body = await readJson(request);
    const tx = await fundSandbox(
      user.id,
      String(body.currency ?? ""),
      Number(body.amount_minor),
      String(body.idempotency_key ?? request.headers.get("idempotency-key") ?? ""),
    );
    return json({ transaction: tx });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Funding failed");
  }
}
