import { z } from "zod";
import { requireAccount } from "@/lib/auth";
import { clientBucket, handleApi, readJson } from "@/lib/http";
import { completeOnboarding } from "@/lib/ledger";

const schema = z.object({
  displayName: z.string().min(2).max(80),
  handle: z.string().min(3).max(32),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "onboarding"), 20, async () => {
    const auth = await requireAccount(request);
    const body = await readJson(request, schema);
    const account = await completeOnboarding(auth.account, body.displayName, body.handle);
    return Response.json({
      account: {
        handle: account.handle,
        displayName: account.display_name,
        onboarded: Boolean(account.onboarded_at),
      },
    });
  });
}
