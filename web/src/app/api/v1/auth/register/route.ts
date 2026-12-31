/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { clientIp, error, json, readJson, requireRateLimit } from "@/server/http";
import { createPasswordUser, loginWithPassword, publicRegisterEnabled, seedDemoUsers } from "@/server/users";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!publicRegisterEnabled()) return error("Registration is disabled", 403);
  await seedDemoUsers();
  const limited = await requireRateLimit(`register:${clientIp(request)}`, 8, 15 * 60_000);
  if (limited) return limited;
  try {
    const body = await readJson(request);
    await createPasswordUser(
      String(body.handle ?? ""),
      String(body.password ?? ""),
      String(body.display_name ?? body.handle ?? ""),
    );
    const session = await loginWithPassword(
      String(body.handle ?? ""),
      String(body.password ?? ""),
      "android",
    );
    return json({
      token: session.token,
      refresh_token: session.refreshToken,
      expires_at: session.expiresAt.toISOString(),
      user: {
        id: session.user.id,
        handle: session.user.handle,
        display_name: session.user.display_name,
      },
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Registration failed");
  }
}
