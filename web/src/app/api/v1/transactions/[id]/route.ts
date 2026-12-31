import { error, json, requireUser } from "@/server/http";
import { getTransactionForUser } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  try {
    return json({ transaction: await getTransactionForUser(user.id, id) });
  } catch {
    return error("Transaction not found", 404);
  }
}
