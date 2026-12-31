/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  assertCsrf,
  clearCookie,
  json,
  readCookie,
  withCookies,
} from "@/server/http";
import { revokeToken } from "@/server/users";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const bearer = request.headers.get("authorization");
  const token = bearer?.toLowerCase().startsWith("bearer ")
    ? bearer.slice(7).trim()
    : readCookie(request, SESSION_COOKIE);
  if (token) await revokeToken(token);
  return withCookies(json({ ok: true }), [
    clearCookie(SESSION_COOKIE, request, true),
    clearCookie(CSRF_COOKIE, request, false),
  ]);
}
