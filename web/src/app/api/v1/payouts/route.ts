/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { error, json } from "@/server/http";
import { payoutStatus, refusePayout } from "@/server/payouts";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(payoutStatus());
}

export async function POST() {
  try {
    refusePayout();
  } catch (err) {
    return error(err instanceof Error ? err.message : "Payouts are not available", 403);
  }
}
