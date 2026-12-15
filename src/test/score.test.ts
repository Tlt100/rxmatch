import { describe, expect, it } from "vitest";
import { accessScore, annualCost } from "@/lib/score";
import { UNKNOWN_COVERAGE, type DrugCoverage } from "@/lib/types";

const ok: DrugCoverage = { status: "covered", tier: "Generic", priorAuth: "no", stepTherapy: "no", quantityLimit: "no" };
const pa: DrugCoverage = { ...ok, priorAuth: "yes" };
const no: DrugCoverage = { ...UNKNOWN_COVERAGE, status: "not_covered" };
const coveredOnly: DrugCoverage = { ...UNKNOWN_COVERAGE, status: "covered" };

describe("accessScore", () => {
  it("gives 100 to the cheapest plan that covers everything freely", () => {
    expect(accessScore([ok, ok], 5000, 5000)).toMatchObject({ score: 100, partial: false });
  });
  it("applies the 40/35/25 weights", () => {
    // 2 of 4 covered = 20; 1 of 2 no-fight = 17.5; 5000/10000 = 12.5
    expect(accessScore([ok, pa, no, no], 10000, 5000).score).toBe(50);
  });
  it("leaves unknown coverage out instead of treating it as not covered", () => {
    const s = accessScore([ok, UNKNOWN_COVERAGE], 5000, 5000);
    expect(s).toMatchObject({ score: 100, partial: true });
  });
  it("rescales and marks partial when prior-auth rules are unknown", () => {
    const s = accessScore([coveredOnly, no], 5000, 5000);
    expect(s.parts[1].value).toBeNull();
    expect(s.partial).toBe(true);
    expect(s.score).toBe(Math.round(((20 + 25) / 65) * 100));
  });
  it("marks partial when only some covered drugs have known rules", () => {
    expect(accessScore([ok, coveredOnly], 5000, 5000).partial).toBe(true);
  });
  it("gives no score when no coverage is known", () => {
    expect(accessScore([UNKNOWN_COVERAGE], 5000, 5000).score).toBeNull();
    expect(accessScore([], 5000, 5000).score).toBeNull();
  });
  it("gives no no-fight credit when nothing is covered", () => {
    expect(accessScore([no], 5000, 5000).score).toBe(25);
  });
});

it("annualCost is premiums plus out-of-pocket maximum", () => {
  expect(annualCost({ premium: 100, oopMax: 5000 })).toBe(6200);
  expect(annualCost({ premium: 100, oopMax: null })).toBeNull();
});
