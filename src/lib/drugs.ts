import type { Drug, DrugOption } from "./types";

const tokens = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));

/** CMS writes combination drugs with a slash: "budesonide and formoterol" only finds the wrong products. */
export const cmsDrugName = (name: string) => name.trim().replace(/\s+(?:and|&|\+)\s+|\s*\/\s*/gi, "/");

/**
 * CMS lists combination drugs ahead of plain ones (searching "metformin" starts with metformin/pioglitazone),
 * so results are re-ranked: 0 = same name, 1 = same single drug with extra words, 2 = something else.
 */
export function matchRank(query: string, name: string): 0 | 1 | 2 {
  const q = tokens(query);
  const n = tokens(name);
  const all = [...q].every((t) => n.has(t));
  if (all && q.size === n.size) return 0;
  const combo = name.includes("/") && !query.includes("/");
  return all && !combo ? 1 : 2;
}

export function rankOptions(query: string, options: DrugOption[]): DrugOption[] {
  return options
    .map((o, i) => ({ o, i, rank: matchRank(query, o.name) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.o);
}

/**
 * Preselects a product only when it is the single match. Plans can cover one strength of a drug and not another
 * (metformin 500 mg but not 625 mg), and CMS doesn't say which is common, so a guess could show a false "not covered".
 */
export function toDrug(name: string, label: string, options: DrugOption[]): Drug {
  const ranked = rankOptions(name, options).slice(0, 60);
  const matches = ranked.filter((o) => matchRank(name, o.name) < 2);
  const best = matches.length === 1 ? matches[0].rxcui : null;
  return { id: name.trim().toLowerCase(), name, label, rxcui: best, options: ranked };
}
