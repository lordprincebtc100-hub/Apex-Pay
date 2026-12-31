/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SANDBOX_BANNER, sandboxMode } from "@/server/config";
import { adapters } from "@/server/adapters";
import { json } from "@/server/http";
import { payoutStatus } from "@/server/payouts";

export const dynamic = "force-dynamic";

export async function GET() {
  adapters();
  return json({
    status: "ok",
    sandbox: sandboxMode(),
    banner: SANDBOX_BANNER,
    live_payments: false,
    live_kyc: false,
    ...payoutStatus(),
  });
}
