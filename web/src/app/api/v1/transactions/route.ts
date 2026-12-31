import { json, requireUser } from "@/server/http";
import { listTransactions } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  return json({ transactions: await listTransactions(user.id) });
}
