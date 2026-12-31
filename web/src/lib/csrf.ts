import { AppError } from "./errors";

export function assertSafeMutation(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return;
  }
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization.toLowerCase().startsWith("bearer ")) {
    return;
  }
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") {
    return;
  }
  if (!site) {
    const origin = request.headers.get("origin");
    if (!origin || origin === "null") {
      throw new AppError(403, "csrf", "This request was blocked.");
    }
    return;
  }
  throw new AppError(403, "csrf", "This request was blocked.");
}
