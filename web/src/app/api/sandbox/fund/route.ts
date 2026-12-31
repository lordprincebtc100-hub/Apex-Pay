import { z } from "zod";
import { requireAccount, requireOnboarded } from "@/lib/auth";
import { clientBucket, handleApi, idempotencyKey, readJson } from "@/lib/http";
import { fundSandbox } from "@/lib/ledger";
import { parseMajorToMinor, isCurrency } from "@/lib/money";
import { AppError } from "@/lib/errors";

const schema = z.object({
  currency: z.string(),
  amount: z.string(),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "fund"), 20, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    const body = await readJson(request, schema);
    if (!isCurrency(body.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
    const result = await fundSandbox({
      account: auth.account,
      actorSub: auth.actorSub,
      currency: body.currency,
      amountMinor: parseMajorToMinor(body.amount, body.currency),
      idempotencyKey: idempotencyKey(request),
    });
    return Response.json(result, { status: result.replayed ? 200 : 201 });
  });
}
