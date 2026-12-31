import { requireUser } from "@/server/http";
import { statementCsv } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const csv = await statementCsv(user.id);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=apex-pay-sandbox-statement.csv",
      "cache-control": "private, no-store",
    },
  });
}
