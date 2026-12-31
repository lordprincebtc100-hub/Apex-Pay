/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { assertCsrf, error, json, readJson, requireUser } from "@/server/http";
import { reverseTransaction } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  try {
    const body = await readJson(request);
    const tx = await reverseTransaction(
      user.id,
      id,
      String(body.idempotency_key ?? request.headers.get("idempotency-key") ?? ""),
    );
    return json({ transaction: tx });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Reversal failed", 400);
  }
}
