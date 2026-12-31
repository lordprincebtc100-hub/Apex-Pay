import { sql } from "./db";
import { AppError } from "./errors";

export async function rateLimit(bucket: string, limit: number, windowMs: number): Promise<void> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs).toISOString();
  const rows = await sql<{ hit_count: number }>(
    `insert into rate_limits (bucket, window_start, hit_count)
     values ($1, $2::timestamptz, 1)
     on conflict (bucket, window_start)
     do update set hit_count = rate_limits.hit_count + 1
     returning hit_count`,
    [bucket, windowStart],
  );
  if ((rows[0]?.hit_count ?? 0) > limit) {
    throw new AppError(429, "rate_limited", "Too many requests. Wait a moment and try again.");
  }
}
