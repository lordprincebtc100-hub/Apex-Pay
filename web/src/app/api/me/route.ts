import { requireAccount } from "@/lib/auth";
import { SANDBOX_BANNER } from "@/lib/config";
import { handleApi, clientBucket } from "@/lib/http";
import { listWallets } from "@/lib/ledger";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "me"), 120, async () => {
    const auth = await requireAccount(request);
    const wallets = await listWallets(auth.account.id);
    return Response.json({
      banner: SANDBOX_BANNER,
      mode: "sandbox",
      viewer: {
        name: auth.displayName,
        email: auth.email,
        via: auth.via,
      },
      account: {
        handle: auth.account.handle,
        displayName: auth.account.display_name,
        onboarded: Boolean(auth.account.onboarded_at),
      },
      wallets,
    });
  });
}
