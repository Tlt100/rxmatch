import "server-only";
import { stateExchangeError } from "../server/errors";
import type {
  ConditionResult, County, CoverageMap, DrugCoverage, DrugOption, Exchange, Household, NetworkMap, Plan, PlanSearchResult, Provider,
} from "../types";
import { UNKNOWN_COVERAGE } from "../types";
import { knownExchange } from "./states";

/** Everything in this file is invented. The plans, prices, rules and doctors are not real. */

const plan = (
  id: string, name: string, metal: string, type: string, fullPremium: number, premium: number, deductible: number, oopMax: number,
): Plan => ({
  id, name, issuer: name.split(" ").slice(0, 2).join(" "), metal, type, fullPremium, premium, deductible, oopMax,
  sbcUrl: null, formularyUrl: null, networkUrl: null,
});

const PLANS: Plan[] = [
  plan("DEMO-BRONZE-A", "Demo Alder Bronze 7500", "Bronze", "HMO", 352, 148, 7500, 9800),
  plan("DEMO-SILVER-A", "Demo Alder Silver 4200", "Silver", "HMO", 468, 264, 4200, 8600),
  plan("DEMO-SILVER-B", "Demo Birch Silver Choice", "Silver", "PPO", 515, 311, 3500, 7900),
  plan("DEMO-GOLD-B", "Demo Birch Gold 1500", "Gold", "PPO", 611, 407, 1500, 6400),
  plan("DEMO-GOLD-C", "Demo Cedar Gold Rx Plus", "Gold", "EPO", 648, 444, 1000, 5900),
];

const T = { generic: "Generic", preferred: "Preferred brand", specialty: "Specialty" };
type Code = "ok" | "ql" | "pa" | "st" | "both" | "no" | "?";
/** rules has one entry per plan, in PLANS order. */
type DemoDrug = { generic: string; brand: string; strength: string; tier: string; rules: Code[] };

const d = (generic: string, brand: string, strength: string, tier: string, rules: string): DemoDrug => ({
  generic, brand, strength, tier, rules: rules.split(" ") as Code[],
});

const DRUGS: DemoDrug[] = [
  d("metformin", "Glucophage", "500 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("empagliflozin", "Jardiance", "10 MG Oral Tablet", T.preferred, "no st ok ok ok"),
  d("semaglutide", "Ozempic", "0.68 MG/ML Pen Injector", T.preferred, "no both pa pa ql"),
  d("insulin glargine", "Lantus", "100 UNT/ML Pen Injector", T.preferred, "ql ok ok ok ok"),
  d("albuterol", "Ventolin HFA", "0.09 MG/ACTUAT Inhaler", T.generic, "ql ql ok ok ok"),
  d("fluticasone / salmeterol", "Advair", "0.25-0.05 MG/ACTUAT Inhaler", T.preferred, "st st ok ql ok"),
  d("montelukast", "Singulair", "10 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("lisinopril", "Zestril", "10 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("amlodipine", "Norvasc", "5 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("losartan", "Cozaar", "50 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("atorvastatin", "Lipitor", "20 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("rosuvastatin", "Crestor", "10 MG Oral Tablet", T.generic, "ok ok st ok ok"),
  d("sertraline", "Zoloft", "50 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("escitalopram", "Lexapro", "10 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("bupropion", "Wellbutrin XL", "150 MG Extended Release Tablet", T.generic, "ql ok ok ok ok"),
  d("methotrexate", "Trexall", "2.5 MG Oral Tablet", T.generic, "ok ok ok ok ok"),
  d("adalimumab", "Humira", "40 MG Pen Injector", T.specialty, "no both pa both pa"),
  d("etanercept", "Enbrel", "50 MG Auto-Injector", T.specialty, "no no both pa ?"),
];

const idOf = (x: DemoDrug) => `demo-${x.generic.replace(/\W+/g, "-")}`;

const CONDITIONS: [RegExp, string[]][] = [
  [/diabet/i, ["metformin", "empagliflozin", "semaglutide", "insulin glargine"]],
  [/asthma/i, ["albuterol", "fluticasone / salmeterol", "montelukast"]],
  [/blood pressure|hypertens/i, ["lisinopril", "amlodipine", "losartan"]],
  [/cholesterol|lipid/i, ["atorvastatin", "rosuvastatin"]],
  [/depress/i, ["sertraline", "escitalopram", "bupropion"]],
  [/rheumatoid|\bRA\b/i, ["methotrexate", "adalimumab", "etanercept"]],
];
export const SAMPLE_CONDITIONS = "type 2 diabetes, asthma, high blood pressure, high cholesterol, depression, rheumatoid arthritis";

export function sampleCondition(text: string): ConditionResult | null {
  const names = CONDITIONS.find(([re]) => re.test(text))?.[1];
  if (!names) return null;
  return {
    source: "sample",
    drugs: DRUGS.filter((x) => names.includes(x.generic)).map((x) => ({ generic: x.generic, brands: [x.brand] })),
  };
}

/** First three ZIP digits for a few own-exchange states, so that message can be seen in the demo. */
const ZIP_STATES: [from: number, to: number, state: string][] = [
  [10, 27, "MA"], [70, 89, "NJ"], [100, 149, "NY"], [150, 196, "PA"], [900, 961, "CA"],
];
const stateForZip = (zip: string) => ZIP_STATES.find(([a, b]) => +zip.slice(0, 3) >= a && +zip.slice(0, 3) <= b)?.[2] ?? "Demo";

export const counties = (zip: string): County[] => [{ fips: "00000", name: "Sample County", state: stateForZip(zip) }];

export const findExchange = (state: string): Exchange | null => knownExchange(state);

export function searchDrugs(q: string): DrugOption[] {
  const s = q.trim().toLowerCase();
  return DRUGS.filter((x) => x.generic.includes(s) || x.brand.toLowerCase().includes(s)).map((x) => ({
    rxcui: idOf(x),
    name: x.brand.toLowerCase().includes(s) ? x.brand : x.generic,
    label: `${x.generic} ${x.strength} (${x.brand})`,
  }));
}

export function searchPlans(h: Household): PlanSearchResult {
  const exchange = knownExchange(h.county.state);
  if (exchange) throw stateExchangeError(exchange);
  const n = h.people.length;
  const family = n > 1 ? 2 : 1;
  const plans = PLANS.map((p) => ({
    ...p,
    fullPremium: p.fullPremium * n,
    premium: p.premium * n,
    deductible: p.deductible! * family,
    oopMax: p.oopMax! * family,
  }));
  return { year: new Date().getFullYear(), plans, total: plans.length, mayQualifyForMedicaid: false };
}

function rule(code: Code, tier: string): DrugCoverage {
  if (code === "?") return UNKNOWN_COVERAGE;
  if (code === "no") return { ...UNKNOWN_COVERAGE, status: "not_covered" };
  return {
    status: "covered",
    tier,
    priorAuth: code === "pa" || code === "both" ? "yes" : "no",
    stepTherapy: code === "st" || code === "both" ? "yes" : "no",
    quantityLimit: code === "ql" ? "yes" : "no",
  };
}

export function drugCoverage(planIds: string[], rxcuis: string[]): CoverageMap {
  const map: CoverageMap = {};
  PLANS.forEach((p, i) => {
    if (!planIds.includes(p.id)) return;
    map[p.id] = {};
    for (const x of DRUGS) if (rxcuis.includes(idOf(x))) map[p.id][idOf(x)] = rule(x.rules[i], x.tier);
  });
  return map;
}

const PROVIDERS: (Provider & { network: ("in" | "out" | "unknown")[] })[] = [
  { npi: "0000000001", name: "Dr. Sample Rivera", type: "Individual", detail: "Endocrinology · Sampletown", network: ["in", "in", "out", "in", "in"] },
  { npi: "0000000002", name: "Dr. Sample Okafor", type: "Individual", detail: "Family medicine · Sampletown", network: ["out", "in", "in", "in", "unknown"] },
  { npi: "0000000003", name: "Sample General Hospital", type: "Facility", detail: "Hospital · Sampletown", network: ["in", "in", "in", "in", "out"] },
  { npi: "0000000004", name: "Sample Valley Clinic", type: "Facility", detail: "Clinic · Sampletown", network: ["out", "out", "in", "in", "in"] },
];

/** The demo returns every sample provider of that type, whatever the search text is. */
export const searchProviders = (type: Provider["type"]): Provider[] =>
  PROVIDERS.filter((p) => p.type === type).map(({ npi, name, detail }) => ({ npi, name, type, detail }));

export function providerCoverage(planIds: string[], npis: string[]): NetworkMap {
  const map: NetworkMap = {};
  PLANS.forEach((p, i) => {
    if (planIds.includes(p.id))
      map[p.id] = Object.fromEntries(PROVIDERS.filter((x) => npis.includes(x.npi)).map((x) => [x.npi, x.network[i]]));
  });
  return map;
}
