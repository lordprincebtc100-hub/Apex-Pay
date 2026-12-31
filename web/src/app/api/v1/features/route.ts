/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { json } from "@/server/http";
import { DISABLED_FEATURES } from "@/server/features";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ disabled: DISABLED_FEATURES });
}
