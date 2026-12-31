import { requireAccount, requireOnboarded } from "@/lib/auth";
import { clientBucket, handleApi } from "@/lib/http";
import { directory } from "@/lib/ledger";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "directory"), 60, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    return Response.json({ people: await directory() });
  });
}
