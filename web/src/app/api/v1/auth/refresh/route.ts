/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { error, json, readJson } from "@/server/http";
import { refreshSession } from "@/server/users";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const session = await refreshSession(String(body.refresh_token ?? ""));
    return json({
      token: session.token,
      refresh_token: session.refreshToken,
      expires_at: session.expiresAt.toISOString(),
    });
  } catch {
    return error("Invalid refresh token", 401);
  }
}
