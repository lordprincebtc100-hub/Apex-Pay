/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SANDBOX_BANNER } from "@/server/config";
import { adapters } from "@/server/adapters";
import {
  ensureWebSession,
  error,
  json,
  requireUser,
  withCookies,
} from "@/server/http";
import { listWallets } from "@/server/ledger";
import { seedDemoUsers } from "@/server/users";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await seedDemoUsers();
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const session = await ensureWebSession(request, user);
  const wallets = await listWallets(user.id);
  const kyc = await adapters().kyc.status();
  const response = json({
    sandbox: true,
    banner: SANDBOX_BANNER,
    user: {
      id: user.id,
      handle: user.handle,
      display_name: user.display_name,
      onboarded: Boolean(user.onboarded_at),
    },
    kyc,
    wallets,
    csrf: session.csrf,
  });
  return withCookies(response, session.setCookies);
}
