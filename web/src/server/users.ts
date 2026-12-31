/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { CURRENCIES, REFRESH_TTL_MS, SESSION_TTL_MS } from "./config";
import { sql, withTransaction } from "./db";
import { hashPassword, verifyPassword } from "./passwords";

export type UserRow = {
  id: string;
  handle: string;
  display_name: string;
  cursor_sub: string | null;
  password_hash: string | null;
  onboarded_at: string | null;
};

export type SessionIssue = {
  token: string;
  refreshToken: string;
  expiresAt: Date;
  user: UserRow;
  csrfToken: string;
};

const HANDLE_RE = /^[a-z][a-z0-9_]{2,23}$/;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function ensureSystemAccounts(): Promise<void> {
  for (const currency of CURRENCIES) {
    for (const kind of ["system_mint", "system_fees", "system_fx"] as const) {
      const code = `system:${kind.replace("system_", "")}:${currency}`;
      await sql(
        `insert into ledger_accounts (id, owner_user_id, code, currency, kind)
         values ($1, null, $2, $3, $4)
         on conflict (code) do nothing`,
        [randomUUID(), code, currency, kind],
      );
    }
  }
}

export async function ensureUserWallets(userId: string): Promise<void> {
  for (const currency of CURRENCIES) {
    await sql(
      `insert into ledger_accounts (id, owner_user_id, code, currency, kind)
       values ($1, $2, $3, $4, 'user_wallet')
       on conflict (code) do nothing`,
      [randomUUID(), userId, `user:${userId}:${currency}`, currency],
    );
  }
}

export async function createPasswordUser(
  handle: string,
  password: string,
  displayName: string,
): Promise<UserRow> {
  const normalized = handle.trim().toLowerCase();
  if (!HANDLE_RE.test(normalized)) throw new Error("Handle must be 3-24 letters, numbers or underscore");
  const name = displayName.trim();
  if (name.length < 1 || name.length > 80) throw new Error("Display name is required");
  const id = randomUUID();
  const passwordHash = await hashPassword(password);
  const inserted = await sql<{ id: string }>(
    `insert into users (id, handle, display_name, password_hash, onboarded_at)
     values ($1, $2, $3, $4, now())
     on conflict (handle) do nothing
     returning id`,
    [id, normalized, name, passwordHash],
  );
  if (!inserted[0]) {
    const existing = await getUserByHandle(normalized);
    if (!existing) throw new Error("Handle is already taken");
    if (existing.password_hash && (await verifyPassword(password, existing.password_hash))) {
      return existing;
    }
    throw new Error("Handle is already taken");
  }
  await ensureUserWallets(id);
  await sql(
    `insert into audit_events (actor_user_id, action, target, detail)
     values ($1, 'user.register', $2, '{}'::jsonb)`,
    [id, normalized],
  );
  return (await getUserById(id))!;
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const rows = await sql<UserRow>(
    "select id, handle, display_name, cursor_sub, password_hash, onboarded_at from users where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

export async function getUserByHandle(handle: string): Promise<UserRow | null> {
  const rows = await sql<UserRow>(
    "select id, handle, display_name, cursor_sub, password_hash, onboarded_at from users where handle = $1",
    [handle.trim().toLowerCase()],
  );
  return rows[0] ?? null;
}

export async function upsertCursorUser(input: {
  sub: string;
  name: string;
  email: string;
}): Promise<UserRow> {
  const existing = await sql<UserRow>(
    "select id, handle, display_name, cursor_sub, password_hash, onboarded_at from users where cursor_sub = $1",
    [input.sub],
  );
  if (existing[0]) {
    await ensureUserWallets(existing[0].id);
    return existing[0];
  }
  const id = randomUUID();
  const handle = `u${createHash("sha256").update(input.sub).digest("hex").slice(0, 12)}`;
  const display = (input.name || "Sandbox user").slice(0, 80);
  await sql(
    `insert into users (id, handle, display_name, cursor_sub)
     values ($1, $2, $3, $4)
     on conflict do nothing`,
    [id, handle, display, input.sub],
  );
  const created = await sql<UserRow>(
    "select id, handle, display_name, cursor_sub, password_hash, onboarded_at from users where cursor_sub = $1",
    [input.sub],
  );
  if (!created[0]) throw new Error("Unable to create sandbox user");
  await ensureUserWallets(created[0].id);
  return created[0];
}

export async function completeOnboarding(
  userId: string,
  handle: string,
  displayName: string,
): Promise<UserRow> {
  const normalized = handle.trim().toLowerCase();
  if (!HANDLE_RE.test(normalized)) throw new Error("Handle must be 3-24 letters, numbers or underscore");
  const name = displayName.trim();
  if (name.length < 1 || name.length > 80) throw new Error("Display name is required");
  await sql(
    `update users set handle = $2, display_name = $3, onboarded_at = now() where id = $1`,
    [userId, normalized, name],
  );
  return (await getUserById(userId))!;
}

export async function loginWithPassword(
  handle: string,
  password: string,
  kind: "web" | "android",
): Promise<SessionIssue> {
  const user = await getUserByHandle(handle);
  if (!user?.password_hash || !(await verifyPassword(password, user.password_hash))) {
    throw new Error("Invalid handle or password");
  }
  return issueSession(user, kind);
}

export async function issueSession(user: UserRow, kind: "web" | "android"): Promise<SessionIssue> {
  const token = newToken();
  const refreshToken = newToken();
  const csrfToken = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const refreshExpires = new Date(Date.now() + REFRESH_TTL_MS);
  await sql(
    `insert into sessions (id, user_id, token_hash, refresh_hash, kind, expires_at, refresh_expires_at)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      randomUUID(),
      user.id,
      hashToken(token),
      hashToken(refreshToken),
      kind,
      expiresAt.toISOString(),
      refreshExpires.toISOString(),
    ],
  );
  return { token, refreshToken, expiresAt, user, csrfToken };
}

export async function userFromAccessToken(token: string): Promise<UserRow | null> {
  const rows = await sql<UserRow & { session_id: string }>(
    `select u.id, u.handle, u.display_name, u.cursor_sub, u.password_hash, u.onboarded_at, s.id as session_id
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function refreshSession(refreshToken: string): Promise<SessionIssue> {
  const rows = await sql<{ id: string; user_id: string }>(
    `select id, user_id from sessions
     where refresh_hash = $1 and revoked_at is null and refresh_expires_at > now()`,
    [hashToken(refreshToken)],
  );
  if (!rows[0]) throw new Error("Invalid refresh token");
  await sql("update sessions set revoked_at = now() where id = $1", [rows[0].id]);
  const user = await getUserById(rows[0].user_id);
  if (!user) throw new Error("Invalid refresh token");
  return issueSession(user, "android");
}

export async function revokeToken(token: string): Promise<void> {
  await sql("update sessions set revoked_at = now() where token_hash = $1 and revoked_at is null", [
    hashToken(token),
  ]);
}

export function localDemoSeedEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  // Published hosts set CURSOR_APP_ID. Demo passwords must not be seeded there.
  return (env.CURSOR_APP_ID ?? "").trim() === "";
}

export function publicRegisterEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  // Sign-up stays closed unless ALLOW_PUBLIC_REGISTER is set explicitly.
  // Published hosts refuse it even when that flag is set.
  if ((env.CURSOR_APP_ID ?? "").trim() !== "") return false;
  const flag = (env.ALLOW_PUBLIC_REGISTER ?? "").trim().toLowerCase();
  return flag === "true" || flag === "1" || flag === "on";
}

export async function seedDemoUsers(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  await ensureSystemAccounts();
  if (!localDemoSeedEnabled(env)) return;
  const password = env.LOCAL_DEMO_PASSWORD?.trim() || "sandbox-demo";
  const alice = (await getUserByHandle("alice")) ?? (await createPasswordUser("alice", password, "Alice Demo"));
  const bob = (await getUserByHandle("bob")) ?? (await createPasswordUser("bob", password, "Bob Demo"));
  await ensureUserWallets(alice.id);
  await ensureUserWallets(bob.id);
}

export async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return withTransaction(async (tx) => {
    await tx.query("select id from users where id = $1 for update", [userId]);
    return fn();
  });
}
