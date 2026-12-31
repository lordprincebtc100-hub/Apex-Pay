export class AppError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonError(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json(
      { error: error.code, message: error.message },
      { status: error.status, headers: { "cache-control": "private, no-store" } },
    );
  }
  console.error("unhandled_error", error instanceof Error ? error.message : "unknown");
  return Response.json(
    { error: "internal_error", message: "Something went wrong." },
    { status: 500, headers: { "cache-control": "private, no-store" } },
  );
}
