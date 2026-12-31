import { APEX_MODE, SANDBOX_BANNER } from "@/lib/config";

export async function GET() {
  return Response.json(
    {
      status: "ok",
      mode: APEX_MODE === "sandbox" ? "sandbox" : "blocked",
      banner: SANDBOX_BANNER,
      liveMoney: false,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
