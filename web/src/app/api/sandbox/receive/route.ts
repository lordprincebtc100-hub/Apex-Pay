import { z } from "zod";
import { requireAccount, requireOnboarded } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { clientBucket, handleApi, idempotencyKey, readJson } from "@/lib/http";
import { receiveSandbox } from "@/lib/ledger";
import { isCurrency, parseMajorToMinor } from "@/lib/money";

const schema = z.object({
  fromHandle: z.string().min(3).max(32),
  currency: z.string(),
  amount: z.string(),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "receive"), 20, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    const body = await readJson(request, schema);
    if (!isCurrency(body.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
    const result = await receiveSandbox({
      account: auth.account,
      actorSub: auth.actorSub,
      fromHandle: body.fromHandle,
      currency: body.currency,
      amountMinor: parseMajorToMinor(body.amount, body.currency),
      idempotencyKey: idempotencyKey(request),
    });
    return Response.json(result, { status: result.replayed ? 200 : 201 });
  });
}
