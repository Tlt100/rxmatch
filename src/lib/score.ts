import type { DrugCoverage } from "./types";

export const WEIGHTS = { coverage: 40, noFight: 35, cost: 25 } as const;

export type ScorePart = {
  label: string;
  weight: number;
  /** 0 to 1, or null when the facts needed are unknown. */
  value: number | null;
  explanation: string;
};

export type AccessScore = {
  /** 0 to 100, or null when nothing could be measured. */
  score: number | null;
  /** True when at least one fact or part had to be left out. */
  partial: boolean;
  parts: ScorePart[];
};

export const isCovered = (c: DrugCoverage) => c.status === "covered" || c.status === "generic_covered";

/** Worst case for the year: twelve premiums plus the out-of-pocket maximum. */
export function annualCost(plan: { premium: number; oopMax: number | null }): number | null {
  return plan.oopMax === null ? null : plan.premium * 12 + plan.oopMax;
}

/**
 * Unknown facts are never counted for or against a plan. A part with no known facts is left out
 * and the rest is rescaled to 100, which the UI labels "Partial".
 */
export function accessScore(drugs: DrugCoverage[], cost: number | null, lowestCost: number | null): AccessScore {
  const known = drugs.filter((d) => d.status !== "unknown");
  const covered = known.filter(isCovered);
  const ruled = covered.filter(
    (d) => d.priorAuth === "yes" || d.stepTherapy === "yes" || (d.priorAuth === "no" && d.stepTherapy === "no"),
  );
  const noFight = ruled.filter((d) => d.priorAuth === "no" && d.stepTherapy === "no");

  const coverage = known.length ? covered.length / known.length : null;
  // A plan known to cover nothing has no "no-fight" coverage either.
  const free = ruled.length ? noFight.length / ruled.length : known.length && !covered.length ? 0 : null;
  const costValue = cost !== null && lowestCost !== null ? (cost <= 0 ? 1 : Math.max(0, lowestCost) / cost) : null;

  const unknownCount = drugs.length - known.length;
  const parts: ScorePart[] = [
    {
      label: "Treatments covered",
      weight: WEIGHTS.coverage,
      value: coverage,
      explanation: known.length
        ? `${covered.length} of ${known.length} covered${unknownCount ? `; ${unknownCount} unknown, not counted` : ""}`
        : "Coverage is unknown for every drug",
    },
    {
      label: "No prior authorization or step therapy",
      weight: WEIGHTS.noFight,
      value: free,
      explanation: ruled.length
        ? `${noFight.length} of ${ruled.length} covered drugs with known rules`
        : free === 0
          ? "No covered drugs"
          : "Rules are unknown, so this part is left out",
    },
    {
      label: "Yearly cost, worst case",
      weight: WEIGHTS.cost,
      value: costValue,
      explanation: costValue === null ? "Cost is unknown" : "Lowest-cost plan here ÷ this plan",
    },
  ];
  // Cost alone says nothing about access, so do not score on it.
  if (coverage === null) return { score: null, partial: true, parts };
  const usable = parts.filter((p) => p.value !== null);
  const weight = usable.reduce((s, p) => s + p.weight, 0);
  const total = usable.reduce((s, p) => s + p.weight * p.value!, 0);
  return {
    score: Math.round((total / weight) * 100),
    partial: usable.length < parts.length || unknownCount > 0 || ruled.length < covered.length,
    parts,
  };
}
