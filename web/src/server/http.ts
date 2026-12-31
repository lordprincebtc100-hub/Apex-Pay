/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { cookies } from "next/headers";
import { SANDBOX_BANNER } from "./config";
import { adapters } from "./adapters";
import { consumeRateLimit } from "./rate-limit";
import {
  issueSession,
  upsertCursorUser,
  userFromAccessToken,
  type UserRow,
} from "./users";

export const SESSION_COOKIE = "apex_session";
export const CSRF_COOKIE = "apex_csrf";

type IdentityModule = {
  getIdentity: (request: Request) => Promise<
    | { verified: true; sub: string; name: string; email: string; kind: string }
    | { verified: false; reason: string }
  >;
};

async function identityFromRequest(request: Request) {
  const mod = (await import("../../cursor/identity.js")) as IdentityModule;
  return mod.getIdentity(request);
}

export function json(data: unknown, status = 200, extra?: HeadersInit): Response {
  return Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-sandbox-banner": SANDBOX_BANNER,
      ...extra,
    },
  });
}

export function error(message: string, status = 400): Response {
  return json({ error: message, sandbox: true, banner: SANDBOX_BANNER }, status);
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function requireRateLimit(
  bucket: string,
  limit: number,
  windowMs: number,
): Promise<Response | null> {
  const ok = await consumeRateLimit(bucket, limit, windowMs);
  if (!ok) return error("Too many requests", 429);
  return null;
}

function cookieSecure(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  return proto === "https" || new URL(request.url).protocol === "https:";
}

export function sessionCookie(token: string, request: Request, maxAgeSec: number): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`,
  ];
  if (cookieSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function csrfCookie(token: string, request: Request, maxAgeSec: number): string {
  const parts = [
    `${CSRF_COOKIE}=${token}`,
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`,
  ];
  if (cookieSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function clearCookie(name: string, request: Request, httpOnly: boolean): string {
  const parts = [`${name}=`, "Path=/", "SameSite=Lax", "Max-Age=0"];
  if (httpOnly) parts.push("HttpOnly");
  if (cookieSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export function assertCsrf(request: Request): Response | null {
  if (request.method === "GET" || request.method === "HEAD") return null;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return null;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return error("CSRF check failed", 403);
  }
  if (!site) {
    const origin = request.headers.get("origin");
    if (!origin) return error("CSRF check failed", 403);
  }
  const cookie = readCookie(request, CSRF_COOKIE);
  const header = request.headers.get("x-csrf-token");
  if (!cookie || !header || cookie !== header) return error("CSRF check failed", 403);
  return null;
}

export async function resolveUser(request: Request): Promise<UserRow | null> {
  adapters();
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return userFromAccessToken(auth.slice(7).trim());
  }
  const cookieToken = readCookie(request, SESSION_COOKIE);
  if (cookieToken) {
    const user = await userFromAccessToken(cookieToken);
    if (user) return user;
  }
  const identity = await identityFromRequest(request);
  if (!identity.verified) return null;
  if (identity.kind === "key") return null;
  return upsertCursorUser({
    sub: identity.sub,
    name: identity.name,
    email: identity.email,
  });
}

export async function requireUser(request: Request): Promise<UserRow | Response> {
  const user = await resolveUser(request);
  if (!user) return error("Sign in required", 401);
  return user;
}

export async function ensureWebSession(request: Request, user: UserRow) {
  const existing = readCookie(request, SESSION_COOKIE);
  if (existing && (await userFromAccessToken(existing))) {
    return {
      user,
      setCookies: [] as string[],
      csrf: readCookie(request, CSRF_COOKIE),
    };
  }
  const session = await issueSession(user, "web");
  return {
    user,
    csrf: session.csrfToken,
    setCookies: [
      sessionCookie(session.token, request, 15 * 60),
      csrfCookie(session.csrfToken, request, 15 * 60),
    ],
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("JSON object required");
  }
  return body as Record<string, unknown>;
}

export function withCookies(response: Response, cookiesToSet: string[]): Response {
  const headers = new Headers(response.headers);
  for (const cookie of cookiesToSet) headers.append("set-cookie", cookie);
  return new Response(response.body, { status: response.status, headers });
}

export { cookies };
