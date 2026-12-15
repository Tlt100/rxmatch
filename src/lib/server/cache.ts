import "server-only";
import { createHash } from "node:crypto";

const DAY = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 1000;
const store = new Map<string, { expires: number; value: Promise<unknown> }>();

/**
 * 24 hour memory cache. It lives only in the running server process: nothing is written to disk or a
 * database, and keys are hashed so household details are never held in readable form as a key.
 */
export function cached<T>(parts: unknown, load: () => Promise<T>): Promise<T> {
  const key = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;
  const value = load();
  store.delete(key);
  store.set(key, { expires: Date.now() + DAY, value });
  // Failures are not cached.
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key);
  });
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value!);
  return value;
}
