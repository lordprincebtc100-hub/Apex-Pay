import { requireIdentity } from "../../cursor/identity";
import { sha256 } from "./crypto";
import { sql } from "./db";
import { AppError } from "./errors";
import { ensurePersonAccount, getAccountById, type AccountRow } from "./ledger";

export type AuthContext = {
  account: AccountRow;
  actorSub: string;
  displayName: string;
  email: string;
  via: "grok" | "device";
};

export async function requireAccount(request: Request): Promise<AuthContext> {
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    const token = authorization.slice(7).trim();
    if (!token) throw new AppError(401, "unauthorized", "Sign in to continue.");
    const rows = await sql<{ account_id: string; id: string }>(
      `select id::text, account_id::text
       from device_sessions
       where token_hash = $1 and revoked_at is null`,
      [sha256(token)],
    );
    if (!rows[0]) throw new AppError(401, "unauthorized", "This device session is not valid.");
    await sql(`update device_sessions set last_seen_at = now() where id = $1`, [rows[0].id]);
    const account = await getAccountById(rows[0].account_id);
    if (!account) throw new AppError(401, "unauthorized", "This device session is not valid.");
    return {
      account,
      actorSub: account.owner_sub ?? `device:${account.id}`,
      displayName: account.display_name,
      email: "",
      via: "device",
    };
  }

  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    throw new AppError(401, "unauthorized", "Sign in to continue.");
  }
  if (identity.kind !== "person") {
    throw new AppError(403, "person_required", "A signed-in person is required.");
  }
  const account = await ensurePersonAccount(identity.sub, identity.name || "Apex Pay user");
  return {
    account,
    actorSub: identity.sub,
    displayName: identity.name || account.display_name,
    email: identity.email,
    via: "grok",
  };
}

export function requireOnboarded(account: AccountRow): void {
  if (!account.onboarded_at) {
    throw new AppError(409, "onboarding_required", "Finish sandbox onboarding first.");
  }
}
