import { accessScore, annualCost, type AccessScore } from "./score";
import { UNKNOWN_COVERAGE, type CoverageMap, type Drug, type DrugCoverage, type Plan, type PlanFacts } from "./types";

/** What the user recorded after reading a plan's own drug list. */
export type UserRules = Partial<Pick<DrugCoverage, "priorAuth" | "stepTherapy" | "quantityLimit">>;
export type UserRulesMap = Record<string, UserRules>;
export const ruleKey = (planId: string, drugId: string) => `${planId}|${drugId}`;

export type ResultRow = { plan: Plan; cells: { drug: Drug; coverage: DrugCoverage }[]; score: AccessScore; annual: number | null };
export type SortKey = "score" | "premium" | "oop";

export function buildRows(plans: Plan[], drugs: Drug[], coverage: CoverageMap, userRules: UserRulesMap): ResultRow[] {
  const costs = plans.map(annualCost).filter((c) => c !== null);
  const lowest = costs.length ? Math.min(...costs) : null;
  return plans.map((plan) => {
    const cells = drugs.map((drug) => ({
      drug,
      coverage: {
        ...((drug.rxcui && coverage[plan.id]?.[drug.rxcui]) || UNKNOWN_COVERAGE),
        ...userRules[ruleKey(plan.id, drug.id)],
      },
    }));
    const annual = annualCost(plan);
    return { plan, cells, annual, score: accessScore(cells.map((c) => c.coverage), annual, lowest) };
  });
}

export function sortRows(rows: ResultRow[], key: SortKey): ResultRow[] {
  const value = (r: ResultRow) =>
    key === "score" ? -(r.score.score ?? -1) : key === "premium" ? r.plan.premium : (r.plan.oopMax ?? Infinity);
  return [...rows].sort((a, b) => value(a) - value(b) || a.plan.premium - b.plan.premium);
}

export function toPlanFacts(row: ResultRow): PlanFacts {
  return {
    id: row.plan.id,
    name: row.plan.name,
    source: "marketplace",
    monthlyPremium: row.plan.premium,
    deductible: row.plan.deductible,
    oopMax: row.plan.oopMax,
    specialistCopay: "",
    rxGeneric: "",
    rxPreferred: "",
    rxNonPreferred: "",
    rxSpecialty: "",
    exclusions: "",
    drugs: Object.fromEntries(
      row.cells.map(({ drug, coverage: c }) => [
        drug.id,
        {
          covered: c.status === "unknown" ? "unknown" : c.status === "not_covered" ? "no" : "yes",
          priorAuth: c.priorAuth,
          stepTherapy: c.stepTherapy,
        },
      ]),
    ),
  };
}
