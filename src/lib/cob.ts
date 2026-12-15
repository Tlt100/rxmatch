import type { DrugRule, PlanFacts } from "./types";

export type Birthday = { month: number; day: number };

export type CobInput = {
  relationship: "spouse" | "parent";
  age: number | null;
  /** How the user is covered today: as the subscriber, or as a dependent on the other parent's plan. */
  coveredAs: "subscriber" | "other_parent";
  hasEmployerOffer: boolean;
  medicare: boolean;
  /** Birthday of the parent whose plan the user has now, and of the parent whose plan they would join. */
  currentParentBirthday: Birthday | null;
  joiningParentBirthday: Birthday | null;
  current: PlanFacts;
  joining: PlanFacts;
  /** Monthly. */
  addedPremium: number | null;
  surcharge: number;
  /** Covered medical and drug bills for the year, before insurance pays. */
  yearlyBills: number | null;
  /** Share of bills the user pays after the deductible, 0 to 1. */
  coinsurance: number;
};

export type PayOrder = { primary: "current" | "joining" | "undecided"; reason: string };

export const DEPENDENT_AGE_LIMIT = 26;
export const isEligible = (i: Pick<CobInput, "relationship" | "age">) =>
  !(i.relationship === "parent" && i.age !== null && i.age >= DEPENDENT_AGE_LIMIT);

export function payOrder(i: CobInput): PayOrder {
  if (i.medicare)
    return {
      primary: "undecided",
      reason: "With Medicare, who pays first depends on the employer's size and whether you or your family member is still working. This tool doesn't decide it for you.",
    };
  if (i.coveredAs === "subscriber")
    return { primary: "current", reason: "Your current plan covers you as the subscriber. That usually pays before a plan that covers you as a dependent." };
  if (i.relationship === "spouse")
    return {
      primary: "undecided",
      reason: "You would be a dependent on both a parent's and a spouse's plan. Ask both plans which pays first.",
    };
  const a = i.currentParentBirthday;
  const b = i.joiningParentBirthday;
  if (!a || !b) return { primary: "undecided", reason: "Enter both parents' birthdays to apply the birthday rule." };
  const diff = a.month - b.month || a.day - b.day;
  if (diff === 0)
    return { primary: "undecided", reason: "Both parents share a birthday. The plan that has covered a parent longer usually pays first." };
  return {
    primary: diff < 0 ? "current" : "joining",
    reason: "Birthday rule: the plan of the parent whose birthday comes first in the calendar year pays first. The birth year doesn't matter, and a custody order can change this.",
  };
}

export type Combined = "covered_primary" | "gap_filled" | "not_covered" | "covered_undecided" | "unknown";

const UNKNOWN: DrugRule = { covered: "unknown", priorAuth: "unknown", stepTherapy: "unknown" };

export type DrugResult = { drugId: string; current: DrugRule; joining: DrugRule; combined: Combined; /** The new plan covers what the current one doesn't. */ fillsGap: boolean };

export function combineDrug(drugId: string, i: Pick<CobInput, "current" | "joining">, order: PayOrder["primary"]): DrugResult {
  const current = i.current.drugs[drugId] ?? UNKNOWN;
  const joining = i.joining.drugs[drugId] ?? UNKNOWN;
  const [first, second] = order === "joining" ? [joining, current] : [current, joining];
  let combined: Combined;
  if (order === "undecided" && (first.covered === "yes" || second.covered === "yes")) combined = "covered_undecided";
  else if (first.covered === "yes") combined = "covered_primary";
  else if (first.covered === "no" && second.covered === "yes") combined = "gap_filled";
  else if (first.covered === "no" && second.covered === "no") combined = "not_covered";
  else combined = "unknown";
  return { drugId, current, joining, combined, fillsGap: current.covered === "no" && joining.covered === "yes" };
}

/** Simplified: deductible first, then coinsurance, capped at the out-of-pocket maximum. */
export function memberShare(plan: Pick<PlanFacts, "deductible" | "oopMax">, bills: number, coinsurance: number): number | null {
  if (plan.deductible === null || plan.oopMax === null) return null;
  const share = Math.min(bills, plan.deductible) + coinsurance * Math.max(0, bills - plan.deductible);
  return Math.min(plan.oopMax, share);
}

export type CostRange = {
  currentOnly: number;
  /** Extra premium and surcharge for the year. */
  extra: number;
  /** What is left for the user to pay after both plans, best and worst case. */
  left: { best: number; worst: number };
  /** Positive means both plans together cost less than the current plan alone. */
  savings: { best: number; worst: number };
};

/**
 * Best case: the second plan pays up to its normal benefit toward whatever the first plan left.
 * Worst case, "non-duplication": the second plan only tops up to what it would have paid on its own.
 * Both formulas give the same answer whichever plan is first, so this also works when the order is undecided.
 */
export function costs(i: CobInput): CostRange | null {
  if (i.yearlyBills === null || i.addedPremium === null) return null;
  const current = memberShare(i.current, i.yearlyBills, i.coinsurance);
  const joining = memberShare(i.joining, i.yearlyBills, i.coinsurance);
  if (current === null || joining === null) return null;
  const best = Math.max(0, current - (i.yearlyBills - joining));
  const worst = Math.min(current, joining);
  const extra = 12 * (i.addedPremium + i.surcharge);
  return {
    currentOnly: current,
    extra,
    left: { best, worst },
    savings: { best: current - best - extra, worst: current - worst - extra },
  };
}

export type Verdict = { title: "Not eligible as a dependent" | "Likely worth it" | "Maybe – depends on use" | "Probably not worth it"; reasons: string[] };

const usd = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;

export function verdict(i: CobInput, drugs: DrugResult[]): Verdict {
  if (!isEligible(i))
    return {
      title: "Not eligible as a dependent",
      reasons: ["Plans that cover children must offer it until age 26. Some states and plans allow longer, for example for a disability, so ask the plan."],
    };
  const range = costs(i);
  const gaps = drugs.filter((d) => d.fillsGap);
  const gapsWithRules = gaps.filter((d) => d.joining.priorAuth === "yes" || d.joining.stepTherapy === "yes").length;
  const unknown = drugs.filter((d) => d.combined === "unknown").length;

  const reasons: string[] = [];
  if (gaps.length)
    reasons.push(
      `It would cover ${gaps.length} ${gaps.length === 1 ? "drug" : "drugs"} your current plan doesn't${gapsWithRules ? `, but ${gaps.length === 1 ? "it needs" : `${gapsWithRules} of them ${gapsWithRules === 1 ? "needs" : "need"}`} prior authorization or step therapy` : ""}.`,
    );
  else if (drugs.length && !unknown) reasons.push("It doesn't fill any gap in your drug coverage.");
  if (unknown) reasons.push(`Coverage is unknown for ${unknown} ${unknown === 1 ? "drug" : "drugs"}.`);

  if (i.relationship === "spouse" && i.hasEmployerOffer)
    reasons.push("You can get coverage at your own job, so first confirm this plan will accept you.");

  if (!range) {
    reasons.push("There aren't enough numbers to compare costs yet.");
    return { title: "Maybe – depends on use", reasons };
  }
  const { best, worst } = range.savings;
  if (worst > 0) reasons.push(`For this much care, you could save about ${usd(worst)} to ${usd(best)} a year, even if the second plan limits what it pays.`);
  else if (best > 0) reasons.push(`For this much care, the year could run from about ${usd(best)} cheaper to ${usd(worst)} more expensive, depending on how the second plan pays.`);
  else if (best === worst) reasons.push(`For this much care, you would pay about ${usd(best)} more a year.`);
  else reasons.push(`For this much care, you would pay about ${usd(best)} to ${usd(worst)} more a year.`);

  if (i.medicare) {
    reasons.push("Medicare changes who pays first, so confirm that before deciding.");
    return { title: "Maybe – depends on use", reasons };
  }
  if (worst > 0) return { title: "Likely worth it", reasons };
  if (best <= 0 && !gaps.length && !unknown) return { title: "Probably not worth it", reasons };
  return { title: "Maybe – depends on use", reasons };
}
