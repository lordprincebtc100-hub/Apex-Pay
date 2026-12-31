import { adapters } from "@/server/adapters";
import { error, json, requireUser } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  return json(await adapters().kyc.status());
}

export async function POST() {
  try {
    await adapters().kyc.submitLiveDocuments({});
    return json({ ok: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "KYC unavailable", 403);
  }
}
