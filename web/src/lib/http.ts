import { ZodError, type ZodType } from "zod";
import { assertSafeMutation } from "./csrf";
import { AppError, jsonError } from "./errors";
import { rateLimit } from "./rate-limit";

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError(400, "invalid_json", "Send a JSON body.");
  }
  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError(422, "invalid_input", error.issues[0]?.message ?? "Invalid input.");
    }
    throw error;
  }
}

export function idempotencyKey(request: Request): string {
  return request.headers.get("idempotency-key")?.trim() ?? "";
}

export async function handleApi(
  request: Request,
  bucket: string,
  limit: number,
  fn: () => Promise<Response>,
  options?: { csrf?: boolean },
): Promise<Response> {
  try {
    if (options?.csrf !== false) assertSafeMutation(request);
    await rateLimit(bucket, limit, 60_000);
    const response = await fn();
    response.headers.set("cache-control", "private, no-store");
    return response;
  } catch (error) {
    return jsonError(error);
  }
}

export function clientBucket(request: Request, suffix: string): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return `${suffix}:${forwarded || "local"}`;
}
