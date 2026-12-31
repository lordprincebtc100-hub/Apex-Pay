import { requireAccount, requireOnboarded } from "@/lib/auth";
import { clientBucket, handleApi } from "@/lib/http";
import { statementCsv } from "@/lib/ledger";

export async function GET(request: Request) {
  return handleApi(request, clientBucket(request, "statements"), 30, async () => {
    const auth = await requireAccount(request);
    requireOnboarded(auth.account);
    const csv = await statementCsv(auth.account.id);
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="apex-pay-sandbox-statement.csv"',
        "cache-control": "private, no-store",
      },
    });
  });
}
