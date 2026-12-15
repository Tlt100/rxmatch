import type { PlanFacts } from "./types";

type SbcFacts = Pick<
  PlanFacts,
  | "name" | "monthlyPremium" | "deductible" | "oopMax" | "specialistCopay"
  | "rxGeneric" | "rxPreferred" | "rxNonPreferred" | "rxSpecialty" | "exclusions"
>;

/** Text between two headings of the federal SBC template, or "" when the first heading is missing. */
function between(text: string, start: RegExp, end: RegExp, max = 700): string {
  const s = start.exec(text);
  if (!s) return "";
  const rest = text.slice(s.index + s[0].length, s.index + s[0].length + max);
  const e = end.exec(rest);
  return e ? rest.slice(0, e.index) : rest;
}

const firstDollar = (s: string): number | null => {
  const m = /\$\s?([\d,]+(?:\.\d{2})?)/.exec(s);
  return m ? Number(m[1].replace(/,/g, "")) : null;
};

const COST = /\$\s?[\d,]+(?:\.\d{2})?(?:\s*copay(?:ment)?)?(?:\s*(?:\/|per)\s*[a-z-]+)?|\d{1,3}%(?:\s*coinsurance)?|no charge|not covered/i;
/** The first cost in a template row is the in-network one. */
const firstCost = (s: string) => COST.exec(s)?.[0].replace(/\s+/g, " ").trim() ?? "";

/**
 * Reads the standard Summary of Benefits and Coverage form. Every SBC uses the same federal headings, so
 * values are located by heading. Anything not found is left blank for the user to fill in; nothing is guessed.
 */
export function parseSbc(flow: string): SbcFacts {
  const t = flow.replace(/[‐‑]/g, "-").replace(/\s+/g, " ");
  const drugs = between(t, /if you need drugs/i, /if you have outpatient/i, 4000);
  const nextDrug = /(?:non-?\s?)?preferred brand|generic drugs|specialty drugs/i;
  const name = between(t, /coverage period:/i, /coverage for:/i, 250)
    .replace(/^[\s\d/.–-]*(?:(?:through|to|on or after|beginning)[\s\d/.–-]*)*/i, "")
    .trim();
  const exclusions = between(t, /services your plan generally does not cover/i, /other covered services/i, 1800)
    .replace(/^\s*\([^)]*\)/, "")
    .split(/[•●▪]/)
    .map((x) => x.trim().replace(/[.;]$/, ""))
    .filter(Boolean)
    .join("; ");
  return {
    name: name.length > 2 && name.length <= 120 ? name : "",
    monthlyPremium: firstDollar(/(?:monthly premium|premium per month|employee contribution)[^$.]{0,40}\$\s?[\d,]+(?:\.\d{2})?/i.exec(t)?.[0] ?? ""),
    deductible: firstDollar(between(t, /what is the overall deductible\s?\?/i, /are there services/i)),
    oopMax: firstDollar(between(t, /what is the out-of-pocket limit for this plan\s?\?/i, /what is not included/i)),
    specialistCopay: firstCost(between(t, /specialist visit/i, /preventive care/i, 300)),
    rxGeneric: firstCost(between(drugs, /generic drugs/i, nextDrug, 300)),
    rxPreferred: firstCost(between(drugs, /(?<!non-?\s?)preferred brand(?: drugs)?/i, nextDrug, 300)),
    rxNonPreferred: firstCost(between(drugs, /non-?\s?preferred brand(?: drugs)?/i, nextDrug, 300)),
    rxSpecialty: firstCost(between(drugs, /specialty drugs/i, /if you have/i, 300)),
    exclusions,
  };
}

export const looksLikeSbc = (f: SbcFacts) => f.deductible !== null || f.oopMax !== null || f.specialistCopay !== "";
