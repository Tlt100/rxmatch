import type { YesNo } from "./types";

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const money = (n: number | null) => (n === null ? "Unknown" : whole.format(n));
export const yesNo = (v: YesNo) => ({ yes: "Yes", no: "No", unknown: "Unknown" })[v];

/** Reads "$1,250" or "1250" as a number. Blank or unreadable input is null, never zero. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Number(clean);
}
