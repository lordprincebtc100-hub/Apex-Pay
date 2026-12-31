/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { assertCsrf, error, json, readJson, requireUser } from "@/server/http";
import { completeOnboarding } from "@/server/users";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  try {
    const body = await readJson(request);
    const updated = await completeOnboarding(
      user.id,
      String(body.handle ?? ""),
      String(body.display_name ?? ""),
    );
    return json({
      user: {
        id: updated.id,
        handle: updated.handle,
        display_name: updated.display_name,
        onboarded: true,
      },
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Onboarding failed");
  }
}
