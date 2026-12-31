import { requireAccount, requireOnboarded } from "@/lib/auth";
import { clientBucket, handleApi } from "@/lib/http";
import { listActivity } from "@/lib/ledger";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "activity"), 120, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    return Response.json({ activity: await listActivity(auth.account.id) });
  });
}
