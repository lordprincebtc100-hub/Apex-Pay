import { requireAccount } from "@/lib/auth";
import { clientBucket, handleApi } from "@/lib/http";
import { getQuotes } from "@/lib/quotes";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "quotes"), 60, async () => {
    await requireAccount(request);
    return Response.json(await getQuotes());
  });
}
