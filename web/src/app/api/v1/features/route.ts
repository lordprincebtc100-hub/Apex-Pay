import { json } from "@/server/http";
import { DISABLED_FEATURES } from "@/server/features";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ disabled: DISABLED_FEATURES });
}
