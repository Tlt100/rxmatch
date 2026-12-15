import { describe, expect, it } from "vitest";
import { combineDrug, costs, isEligible, memberShare, payOrder, verdict, type CobInput } from "@/lib/cob";
import type { DrugRule, PlanFacts, YesNo } from "@/lib/types";

const rule = (covered: YesNo, priorAuth: YesNo = "no"): DrugRule => ({ covered, priorAuth, stepTherapy: "no" });
const plan = (deductible: number | null, oopMax: number | null, drugs: PlanFacts["drugs"] = {}): PlanFacts => ({
  id: "x", name: "x", source: "manual", monthlyPremium: 100, deductible, oopMax, specialistCopay: "", rxGeneric: "",
  rxPreferred: "", rxNonPreferred: "", rxSpecialty: "", exclusions: "", drugs,
});
const base: CobInput = {
  relationship: "spouse", age: 40, coveredAs: "subscriber", hasEmployerOffer: true, medicare: false,
  currentParentBirthday: null, joiningParentBirthday: null,
  current: plan(2000, 6000), joining: plan(500, 3000), addedPremium: 100, surcharge: 0, yearlyBills: 50000, coinsurance: 0.2,
};
const child: CobInput = { ...base, relationship: "parent", age: 20, coveredAs: "other_parent" };

describe("who pays first", () => {
  it("puts subscriber coverage before dependent coverage", () => expect(payOrder(base).primary).toBe("current"));
  it("uses month and day, not year, for the birthday rule", () => {
    const set = (a: [number, number], b: [number, number]) =>
      payOrder({ ...child, currentParentBirthday: { month: a[0], day: a[1] }, joiningParentBirthday: { month: b[0], day: b[1] } }).primary;
    expect(set([3, 1], [9, 1])).toBe("current");
    expect(set([9, 1], [3, 1])).toBe("joining");
    expect(set([3, 20], [3, 5])).toBe("joining");
    expect(set([3, 5], [3, 5])).toBe("undecided");
  });
  it("does not decide when Medicare is involved or facts are missing", () => {
    expect(payOrder({ ...base, medicare: true }).primary).toBe("undecided");
    expect(payOrder(child).primary).toBe("undecided");
    expect(payOrder({ ...child, relationship: "spouse" }).primary).toBe("undecided");
  });
  it("ends child coverage at 26, but not a spouse's", () => {
    expect(isEligible({ relationship: "parent", age: 25 })).toBe(true);
    expect(isEligible({ relationship: "parent", age: 26 })).toBe(false);
    expect(isEligible({ relationship: "spouse", age: 60 })).toBe(true);
  });
});

describe("per-drug result", () => {
  const both = (a: YesNo, b: YesNo) => ({ current: plan(0, 0, { d: rule(a) }), joining: plan(0, 0, { d: rule(b) }) });
  it.each([
    ["yes", "no", "current", "covered_primary"],
    ["no", "yes", "current", "gap_filled"],
    ["no", "no", "current", "not_covered"],
    ["no", "yes", "joining", "covered_primary"],
    ["yes", "no", "joining", "gap_filled"],
    ["no", "unknown", "current", "unknown"],
    ["unknown", "yes", "current", "unknown"],
    ["no", "yes", "undecided", "covered_undecided"],
  ] as const)("current %s + joining %s with %s first is %s", (a, b, order, expected) => {
    expect(combineDrug("d", both(a, b), order).combined).toBe(expected);
  });
  it("counts a gap from the user's point of view whichever plan is first", () => {
    expect(combineDrug("d", both("no", "yes"), "joining").fillsGap).toBe(true);
    expect(combineDrug("d", both("yes", "no"), "joining").fillsGap).toBe(false);
  });
});

describe("cost", () => {
  it("applies deductible, coinsurance and the cap", () => {
    expect(memberShare(plan(2000, 6000), 1000, 0.2)).toBe(1000);
    expect(memberShare(plan(2000, 6000), 12000, 0.2)).toBe(4000);
    expect(memberShare(plan(2000, 6000), 50000, 0.2)).toBe(6000);
    expect(memberShare(plan(null, 6000), 50000, 0.2)).toBeNull();
  });
  it("gives a best case and a non-duplication worst case", () => {
    // Current leaves 6000. Best: the second plan can pay it all. Worst: it tops up to its own 3000 share.
    expect(costs(base)).toEqual({ currentOnly: 6000, extra: 1200, left: { best: 0, worst: 3000 }, savings: { best: 4800, worst: 1800 } });
  });
  it("gets the same totals whichever plan is first", () => {
    const i = { ...base, yearlyBills: 3000 };
    expect(costs(i)!.left).toEqual(costs({ ...i, current: i.joining, joining: i.current })!.left);
  });
  it("adds the surcharge", () => expect(costs({ ...base, surcharge: 50 })!.extra).toBe(1800));
});

describe("verdict", () => {
  const judge = (i: CobInput) => verdict(i, Object.keys(i.current.drugs).map((d) => combineDrug(d, i, payOrder(i).primary))).title;
  it("likely, when even the worst case saves money", () => expect(judge(base)).toBe("Likely worth it"));
  it("probably not, when the best case loses money and no gap is filled", () =>
    expect(judge({ ...base, yearlyBills: 1000, addedPremium: 400 })).toBe("Probably not worth it"));
  it("maybe, when it fills a drug gap but costs more", () =>
    expect(judge({ ...base, yearlyBills: 1000, addedPremium: 400, current: plan(2000, 6000, { d: rule("no") }), joining: plan(500, 3000, { d: rule("yes") }) })).toBe("Maybe – depends on use"));
  it("maybe, when costs are missing or Medicare is involved", () => {
    expect(judge({ ...base, addedPremium: null })).toBe("Maybe – depends on use");
    expect(judge({ ...base, medicare: true })).toBe("Maybe – depends on use");
  });
  it("stops at eligibility for a child of 26 or older", () => expect(judge({ ...child, age: 26 })).toBe("Not eligible as a dependent"));
  it("reminds someone with their own job coverage that a spouse's plan may not accept them", () => {
    const reasons = (i: CobInput) => verdict(i, []).reasons.join(" ");
    expect(reasons({ ...base, relationship: "spouse", hasEmployerOffer: true })).toContain("confirm this plan will accept you");
    expect(reasons({ ...base, relationship: "spouse", hasEmployerOffer: false })).not.toContain("accept you");
  });
});
