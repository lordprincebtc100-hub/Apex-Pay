import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const spec = await readFile(path.join(process.cwd(), "..", "docs", "openapi.yaml"), "utf8").catch(
    async () => readFile(path.join(process.cwd(), "openapi.yaml"), "utf8"),
  );
  return new Response(spec, {
    headers: { "content-type": "application/yaml; charset=utf-8", "cache-control": "no-store" },
  });
}
