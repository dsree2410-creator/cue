// Consistent error shape across every function: { error: { code, message } }.
// Never leak internals (stack traces, SQL text, R2 error bodies) to the
// client — those are logged server-side with console.error instead.

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonResponse(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function errorResponse(err: unknown, headers: HeadersInit = {}): Response {
  if (err instanceof HttpError) {
    return jsonResponse({ error: { code: err.code, message: err.message } }, err.status, headers);
  }

  // Map common Postgres error codes (surfaced via PostgREST/postgres-js as
  // `.code`) to sensible HTTP statuses without leaking the raw DB message.
  const pgCode = (err as { code?: string } | null)?.code;
  if (pgCode === "42501") {
    return jsonResponse({ error: { code: "forbidden", message: "You do not have permission to do that." } }, 403, headers);
  }
  if (pgCode === "23514" || pgCode === "22023" || pgCode === "23505") {
    return jsonResponse({ error: { code: "invalid_input", message: "The request was invalid." } }, 400, headers);
  }
  if (pgCode === "P0002") {
    return jsonResponse({ error: { code: "not_found", message: "The requested item was not found or is not in the expected state." } }, 404, headers);
  }

  console.error(err);
  return jsonResponse({ error: { code: "internal_error", message: "Something went wrong." } }, 500, headers);
}
