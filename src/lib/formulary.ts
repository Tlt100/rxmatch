import type { Drug, DrugRule } from "./types";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "metformin (Glucophage, Fortamet)" gives metformin, Glucophage, Fortamet. */
export function searchNames(drug: Pick<Drug, "name" | "label">): string[] {
  const brands = /\(([^)]*)\)/.exec(drug.label)?.[1].split(",") ?? [];
  return [drug.name, ...brands].map((s) => s.trim()).filter((s) => s.length > 2);
}

/** Matches the whole name. Parts of a combination ("a / b") may be joined by any separator. */
function matcher(name: string): RegExp {
  const parts = name.split(/\s*[/+]\s*|\s+/).filter(Boolean).map(escape);
  return new RegExp(`(?<![\\w])${parts.join("[\\s\\-/,]+")}(?![\\w])`, "i");
}

const clean = (row: string) => row.replace(/\t/g, "  ").replace(/\s{3,}/g, "  ").trim().slice(0, 200);

/**
 * Looks for a drug in a plan's own drug list and reads the codes on that row. The row is returned as a note
 * so the user can check it. A missing code is "unknown", not "no", because codes often wrap to another line,
 * and a drug that is not found is "unknown", not "not covered".
 */
export function findInFormulary(rows: string[], drug: Pick<Drug, "name" | "label">): DrugRule {
  let best: { row: string; rank: number } | null = null;
  for (const name of searchNames(drug)) {
    const re = matcher(name);
    const combo = /[/+]/.test(name);
    for (const row of rows) {
      const m = re.exec(row);
      if (!m) continue;
      // Prefer rows that start with the drug, and skip past combination products ("metformin-sitagliptin").
      const joined = !combo && (/^\s?[-/]\s?[a-z]/i.test(row.slice(m.index + m[0].length)) || /[a-z][-/]\s?$/i.test(row.slice(0, m.index)));
      const rank = (joined ? 2 : 0) + (m.index > 2 ? 1 : 0);
      if (!best || rank < best.rank) best = { row, rank };
      if (rank === 0) break;
    }
    if (best?.rank === 0) break;
  }
  if (!best) return { covered: "unknown", priorAuth: "unknown", stepTherapy: "unknown", note: "Not found in this PDF. That doesn't mean it isn't covered." };
  if (best.rank >= 2)
    return { covered: "unknown", priorAuth: "unknown", stepTherapy: "unknown", note: `Only found as part of a combination: ${clean(best.row)}` };

  const { row } = best;
  const excluded = /not covered|\bexcluded\b|\bNC\b/.test(row) || /not covered|excluded/i.test(row);
  const tier = row.split("\t").map((c) => /^(?:tier\s*)?([1-7])$/i.exec(c.trim())?.[1]).find(Boolean) ?? /\btier\s*([1-7])\b/i.exec(row)?.[1];
  return {
    covered: excluded ? "no" : "yes",
    priorAuth: /\bPA\b/.test(row) || /prior auth/i.test(row) ? "yes" : "unknown",
    stepTherapy: /\bST\b/.test(row) || /step therapy/i.test(row) ? "yes" : "unknown",
    note: `${tier ? `Tier ${tier}. ` : ""}Found: ${clean(row)}`,
  };
}
