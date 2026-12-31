import { requireAccount, requireOnboarded } from "@/lib/auth";
import { randomPairingCode, sha256 } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { clientBucket, handleApi } from "@/lib/http";

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "pair"), 10, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    if (auth.via !== "grok") {
      return Response.json({ error: "web_only", message: "Create a pairing code from the signed-in web app." }, { status: 403 });
    }
    const code = randomPairingCode();
    await sql(
      `insert into device_pairings (account_id, code_hash, expires_at)
       values ($1, $2, now() + interval '10 minutes')`,
      [auth.account.id, sha256(code)],
    );
    return Response.json({
      code,
      expiresInSeconds: 600,
      note: "Enter this code in the Android app. It works once.",
    });
  });
}
