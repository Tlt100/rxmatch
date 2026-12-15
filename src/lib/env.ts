import "server-only";

/** Demo data is used when it is switched on, or when there is no CMS key to call the real API with. */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true" || !process.env.CMS_API_KEY;
}
