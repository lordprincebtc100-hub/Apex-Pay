import { error, json, requireUser } from "@/server/http";
import { listWallets } from "@/server/ledger";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  try {
    return json({ wallets: await listWallets(user.id) });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Wallet lookup failed");
  }
}
