/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { error, json, requireUser } from "@/server/http";
import { quoteFx } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  try {
    const url = new URL(request.url);
    const quote = quoteFx(
      url.searchParams.get("from") ?? "",
      url.searchParams.get("to") ?? "",
      Number(url.searchParams.get("amount_minor") ?? "0"),
    );
    return json({ quote });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Quote failed");
  }
}
