import { DISABLED_FEATURES, SANDBOX_BANNER } from "@/lib/config";

export async function GET() {
  return Response.json({
    banner: SANDBOX_BANNER,
    disabled: DISABLED_FEATURES.map((feature) => ({
      ...feature,
      status: "not available",
    })),
  });
}
