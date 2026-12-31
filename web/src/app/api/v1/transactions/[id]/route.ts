/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { error, json, requireUser } from "@/server/http";
import { getTransactionForUser } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  try {
    return json({ transaction: await getTransactionForUser(user.id, id) });
  } catch {
    return error("Transaction not found", 404);
  }
}
