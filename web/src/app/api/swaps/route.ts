import { z } from "zod";
import { requireAccount, requireOnboarded } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { clientBucket, handleApi, idempotencyKey, readJson } from "@/lib/http";
import { swapFunds } from "@/lib/ledger";
import { isCurrency, parseMajorToMinor } from "@/lib/money";
import { convertMinor, getQuotes } from "@/lib/quotes";

const schema = z.object({
  fromCurrency: z.string(),
  toCurrency: z.string(),
  amount: z.string(),
});

export async function POST(request: Request) {
  return handleApi(request, clientBucket(request, "swap"), 20, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    const body = await readJson(request, schema);
    if (!isCurrency(body.fromCurrency) || !isCurrency(body.toCurrency)) {
      throw new AppError(422, "invalid_currency", "Unknown currency.");
    }
    const amountMinor = parseMajorToMinor(body.amount, body.fromCurrency);
    const quotes = await getQuotes();
    const quotedToMinor = convertMinor(amountMinor, body.fromCurrency, body.toCurrency, quotes.ratesToNgn);
    const result = await swapFunds({
      account: auth.account,
      actorSub: auth.actorSub,
      fromCurrency: body.fromCurrency,
      toCurrency: body.toCurrency,
      amountMinor,
      quotedToMinor,
      idempotencyKey: idempotencyKey(request),
    });
    return Response.json({ ...result, quotedToMinor: quotedToMinor.toString(), indicative: true });
  });
}
