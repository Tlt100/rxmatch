import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Household } from "@/lib/types";

const household = (state = "NC", extra: Partial<Household> = {}): Household => ({
  zip: "27360",
  county: { fips: "37057", name: "Davidson County", state },
  income: 40000,
  householdSize: 1,
  people: [{ age: 40, tobacco: false }],
  ...extra,
});
const amount = (n: number, family_cost: string, type: string) => ({ amount: n, family_cost, type, network_tier: "In-Network" });
const TOTAL = "Maximum Out of Pocket for Medical and Drug EHB Benefits (Total)";
const rawPlan = (i: number) => ({
  id: `1741${i}NC0010004`,
  name: ` Plan ${i} `,
  premium: 489.61,
  premium_w_credit: 203.61,
  metal_level: "Bronze",
  type: "HMO",
  issuer: { name: "Issuer" },
  deductibles: [amount(0, "Individual", "Medical EHB Deductible"), amount(250, "Individual", "Drug EHB Deductible")],
  moops: [amount(24000, "Family", TOTAL), amount(12000, "Family Per Person", TOTAL), amount(12000, "Individual", TOTAL)],
  benefits_url: "javascript:alert(1)",
  formulary_url: "https://example.com/list",
});

type Handler = (url: URL, body: Record<string, unknown> | null) => { status?: number; json: unknown };
let calls: { url: URL; body: Record<string, unknown> | null }[];
function mockCms(handler: Handler) {
  calls = [];
  vi.stubGlobal("fetch", async (input: URL, init?: RequestInit) => {
    const url = new URL(input);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, body });
    const { status = 200, json } = url.pathname.endsWith("/market-years") ? { json: { current: 2027 } } : handler(url, body);
    return new Response(JSON.stringify(json), { status });
  });
}

// A fresh module per test gives each one an empty cache.
let cms: typeof import("@/lib/cms/client");
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("CMS_API_KEY", "test-key");
  cms = await import("@/lib/cms/client");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("plan search", () => {
  it("reads every page, and picks amounts for the number of people enrolling", async () => {
    mockCms((url, body) =>
      url.pathname.endsWith("/plans/search")
        ? { json: { total: 12, plans: [rawPlan(Number(body!.offset))] } }
        : { json: { estimates: [{ is_medicaid_chip: true }] } },
    );
    const one = await cms.searchPlans(household());
    expect(one.plans).toHaveLength(2);
    expect(one).toMatchObject({ year: 2027, mayQualifyForMedicaid: true });
    expect(one.plans[0]).toMatchObject({ name: "Plan 0", premium: 203.61, deductible: 250, oopMax: 12000, sbcUrl: null });
    const two = await cms.searchPlans(household("NC", { householdSize: 2, people: [{ age: 40, tobacco: false }, { age: 38, tobacco: true }] }));
    expect(two.plans[0].oopMax).toBe(24000);
  });

  it("sends household members who are not enrolling as already covered", async () => {
    mockCms(() => ({ json: { total: 1, plans: [rawPlan(1)], estimates: [] } }));
    await cms.searchPlans(household("NC", { householdSize: 3 }));
    const body = calls.find((c) => c.url.pathname.endsWith("/plans/search"))!.body as { household: { people: unknown[] } };
    expect(body.household.people).toEqual([
      { age: 40, uses_tobacco: false, aptc_eligible: true },
      { age: 40, has_mec: true, aptc_eligible: false },
      { age: 40, has_mec: true, aptc_eligible: false },
    ]);
  });

  const NJ = { abbrev: "NJ", marketplace_model: "SBM", hix_name: "Get Covered NJ", hix_url: "https://www.nj.gov/getcoverednj/" };
  it.each([
    ["CMS rejects the state", { status: 400, json: { code: "1003", message: "state is not a valid marketplace state" } }],
    ["the result is empty", { json: { total: 0, plans: null } }],
  ])("points to the state's own exchange when %s", async (_, answer) => {
    mockCms((url) => (url.pathname.endsWith("/states") ? { json: { states: [NJ] } } : answer));
    await expect(cms.searchPlans(household("NJ"))).rejects.toMatchObject({
      code: "state_exchange",
      exchange: { name: "Get Covered NJ", url: "https://www.nj.gov/getcoverednj/" },
    });
  });

  it("gives friendly errors and does not cache failures", async () => {
    let status = 429;
    mockCms(() => ({ status, json: status === 200 ? { counties: null } : {} }));
    await expect(cms.counties("27360")).rejects.toMatchObject({ code: "cms_rate_limited", status: 503 });
    status = 200;
    await expect(cms.counties("27360")).resolves.toEqual([]);
  });

  it("caches a lookup so the second one makes no request", async () => {
    mockCms(() => ({ json: { counties: [{ fips: "37057", name: "Davidson County", state: "NC", zipcode: "27360" }] } }));
    await cms.counties("27360");
    await cms.counties("27360");
    expect(calls).toHaveLength(1);
  });
});

describe("drug coverage", () => {
  it("maps statuses, keeps unreported rules unknown, and asks for at most 10 plans at a time", async () => {
    mockCms((url) => ({
      json: {
        coverage: url.searchParams.get("planids")!.split(",").map((plan_id) => ({ plan_id, rxcui: "1", coverage: plan_id === "p0" ? "GenericCovered" : "DataNotProvided" })),
      },
    }));
    const map = await cms.drugCoverage(Array.from({ length: 23 }, (_, i) => `p${i}`), ["1"]);
    expect(Object.keys(map)).toHaveLength(23);
    expect(map.p0["1"]).toEqual({ status: "generic_covered", tier: null, priorAuth: "unknown", stepTherapy: "unknown", quantityLimit: "unknown" });
    expect(map.p1["1"].status).toBe("unknown");
    expect(calls.filter((c) => c.url.pathname.endsWith("/drugs/covered"))).toHaveLength(3);
  });
});
