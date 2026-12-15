import "server-only";
import type { z } from "zod";
import type { ApiErrorBody } from "../types";
import { AppError } from "./errors";

const hits = new Map<string, { count: number; resets: number }>();

/** Best effort, per server process. Protects the CMS quota and Anthropic spend from a runaway client. */
function limit(request: Request, name: string, perMinute: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const key = `${name}:${ip}`;
  const entry = hits.get(key);
  if (!entry || entry.resets < now) hits.set(key, { count: 1, resets: now + 60_000 });
  else if (++entry.count > perMinute)
    throw new AppError(429, "rate_limited", "That's a lot of requests at once. Wait a minute, then try again.");
}

/**
 * Wraps a POST handler: validates input, returns friendly errors, and never logs request contents.
 * Everything is POST so ZIPs, drug names and conditions stay out of URLs, which hosts do log.
 */
export function route<S extends z.ZodType>(
  name: string,
  schema: S,
  handler: (input: z.infer<S>) => Promise<unknown>,
  perMinute = 90,
) {
  return async function POST(request: Request): Promise<Response> {
    const headers = { "Cache-Control": "no-store" };
    try {
      limit(request, name, perMinute);
      const parsed = schema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) throw new AppError(400, "invalid_input", "Please check your answers and try again.");
      return Response.json(await handler(parsed.data), { headers });
    } catch (e) {
      const err = e instanceof AppError ? e : new AppError(500, "unexpected", "Something went wrong. Please try again.");
      // Only the route name and a fixed code: messages and inputs could contain health details.
      if (err.status >= 500) console.error(`[api/${name}] ${err.code}`);
      const body: ApiErrorBody = { error: { code: err.code, message: err.message, exchange: err.exchange } };
      return Response.json(body, { status: err.status, headers });
    }
  };
}
