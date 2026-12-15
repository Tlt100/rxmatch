import type { ApiErrorBody, Exchange } from "./types";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly exchange?: Exchange,
  ) {
    super(message);
  }
}

export async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new RequestError("We couldn't connect. Check your internet connection and try again.", "offline");
  }
  const json = await res.json().catch(() => null);
  if (res.ok && json) return json as T;
  const error = (json as ApiErrorBody | null)?.error;
  throw new RequestError(error?.message ?? "Something went wrong. Please try again.", error?.code ?? "unexpected", error?.exchange);
}

export const messageOf = (e: unknown) => (e instanceof RequestError ? e.message : "Something went wrong. Please try again.");
