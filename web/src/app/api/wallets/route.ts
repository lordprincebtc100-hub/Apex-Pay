import { requireAccount, requireOnboarded } from "@/lib/auth";
import { clientBucket, handleApi } from "@/lib/http";
import { listWallets } from "@/lib/ledger";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "wallets"), 120, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    return Response.json({ wallets: await listWallets(auth.account.id) });
  });
}
