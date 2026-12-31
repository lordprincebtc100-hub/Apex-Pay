import { z } from "zod";
import { requireAccount, requireOnboarded } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { clientBucket, handleApi, idempotencyKey, readJson } from "@/lib/http";
import { transferFunds } from "@/lib/ledger";
import { isCurrency, parseMajorToMinor } from "@/lib/money";

const schema = z.object({
  toHandle: z.string().min(3).max(32),
  currency: z.string(),
  amount: z.string(),
  note: z.string().max(140).optional(),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "transfer"), 30, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    const body = await readJson(request, schema);
    if (!isCurrency(body.currency)) throw new AppError(422, "invalid_currency", "Unknown currency.");
    const result = await transferFunds({
      from: auth.account,
      actorSub: auth.actorSub,
      toHandle: body.toHandle,
      currency: body.currency,
      amountMinor: parseMajorToMinor(body.amount, body.currency),
      idempotencyKey: idempotencyKey(request),
      note: body.note,
    });
    return Response.json(result, { status: result.replayed ? 200 : 201 });
  });
}
