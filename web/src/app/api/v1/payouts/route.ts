/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { error, json, requireUser } from "@/server/http";
import { payoutStatus, refusePayout } from "@/server/payouts";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  return json(payoutStatus());
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  try {
    refusePayout();
  } catch (err) {
    return error(err instanceof Error ? err.message : "Payouts are not available", 403);
  }
}
