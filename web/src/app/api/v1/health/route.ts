import { SANDBOX_BANNER, sandboxMode } from "@/server/config";
import { adapters } from "@/server/adapters";
import { json } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  adapters();
  return json({
    status: "ok",
    sandbox: sandboxMode(),
    banner: SANDBOX_BANNER,
    live_payments: false,
    live_kyc: false,
  });
}
