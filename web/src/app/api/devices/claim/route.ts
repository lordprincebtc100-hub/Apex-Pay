import { z } from "zod";
import { randomToken, sha256 } from "@/lib/crypto";
import { sql, withTransaction } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { clientBucket, handleApi, readJson } from "@/lib/http";

const schema = z.object({
  code: z.string().min(8).max(16),
  label: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "claim"), 10, async () => {
    const body = await readJson(request, schema);
    const code = body.code.trim().toUpperCase();
    const token = randomToken();
    const accountId = await withTransaction(async (client) => {
      const rows = await client.query<{ id: string; account_id: string }>(
        `select id::text, account_id::text
         from device_pairings
         where code_hash = $1 and consumed_at is null and expires_at > now()
         for update`,
        [sha256(code)],
      );
      if (!rows.rows[0]) throw new AppError(401, "invalid_code", "That pairing code is invalid or expired.");
      await client.query(`update device_pairings set consumed_at = now() where id = $1`, [rows.rows[0].id]);
      await client.query(
        `insert into device_sessions (account_id, token_hash, label)
         values ($1, $2, $3)`,
        [rows.rows[0].account_id, sha256(token), body.label?.trim() || "android"],
      );
      return rows.rows[0].account_id;
    });
    return Response.json({
      token,
      accountId,
      tokenType: "Bearer",
      note: "Store this token in the Android keystore. The server checks it on every request.",
    });
  }, { csrf: false });
}
