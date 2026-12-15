import "server-only";
import { z } from "zod";
import { rankOptions } from "../drugs";
import { cached } from "../server/cache";
import { AppError, stateExchangeError } from "../server/errors";
import type {
  County, CoverageMap, CoverageStatus, DrugOption, Exchange, Household, NetworkMap, Plan, PlanSearchResult, Provider,
} from "../types";
import { knownExchange } from "./states";

const BASE = "https://marketplace.api.healthcare.gov/api/v1";
const PAGE = 10; // Fixed by the API; it ignores "limit".
const MAX_PLANS = 200;
const DRUG_PAGE = 25;
const MAX_DRUGS = 200;

// Shapes below follow live responses, which differ from the published spec in places.
const Counties = z.object({ counties: z.array(z.object({ fips: z.string(), name: z.string(), state: z.string() })).nullable() });
const States = z.object({
  states: z.array(z.object({ abbrev: z.string(), marketplace_model: z.string(), hix_name: z.string(), hix_url: z.string() })),
});
const MarketYears = z.object({ current: z.number() });
const DrugPage = z.object({
  total: z.number().nullish(),
  drugs: z
    .array(z.object({ rxcui: z.string(), name: z.string(), full_name: z.string().nullish(), strength: z.string().nullish() }))
    .nullable(),
});
const Amount = z.object({ amount: z.number(), network_tier: z.string(), family_cost: z.string(), type: z.string() });
export const RawPlan = z.object({
  id: z.string(),
  name: z.string(),
  premium: z.number(),
  premium_w_credit: z.number(),
  metal_level: z.string(),
  type: z.string(),
  issuer: z.object({ name: z.string() }),
  deductibles: z.array(Amount).nullish(),
  moops: z.array(Amount).nullish(),
  benefits_url: z.string().nullish(),
  formulary_url: z.string().nullish(),
  network_url: z.string().nullish(),
});
const PlanPage = z.object({ plans: z.array(RawPlan).nullable(), total: z.number() });
const Estimates = z.object({ estimates: z.array(z.object({ is_medicaid_chip: z.boolean() })) });
const DrugCoverageList = z.object({
  coverage: z.array(z.object({ rxcui: z.string(), plan_id: z.string(), coverage: z.string() })).nullable(),
});
const ProviderSearch = z.object({
  providers: z
    .array(
      z.object({
        provider: z.object({
          npi: z.string(),
          name: z.string(),
          specialties: z.array(z.string()).nullish(),
          facility_types: z.array(z.string()).nullish(),
        }),
        address: z.object({ city: z.string(), state: z.string() }).nullish(),
      }),
    )
    .nullable(),
});
const ProviderCoverageList = z.object({
  coverage: z.array(z.object({ npi: z.string(), plan_id: z.string(), coverage: z.string() })).nullable(),
});

/** detail is CMS's own error text. It is used for matching only and never shown or logged. */
class CmsError extends AppError {
  constructor(status: number, code: string, message: string, readonly detail = "") {
    super(status, code, message);
  }
}

function call<S extends z.ZodType>(
  schema: S,
  path: string,
  query: Record<string, string> = {},
  body?: unknown,
): Promise<z.infer<S>> {
  return cached([path, query, body], async () => {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    url.searchParams.set("apikey", process.env.CMS_API_KEY ?? "");
    let res: Response;
    try {
      res = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new CmsError(503, "cms_unreachable", "The Marketplace data service isn't responding. Please try again in a minute.");
    }
    if (res.status === 429)
      throw new CmsError(503, "cms_rate_limited", "The Marketplace data service is busy. Wait a minute, then try again.");
    if (res.status === 401 || res.status === 403)
      throw new CmsError(502, "cms_key_rejected", "This site can't reach Marketplace data right now. The site owner needs to check its access key.");
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = z.object({ message: z.string() }).safeParse(json).data?.message;
      throw new CmsError(502, "cms_error", "The Marketplace data service couldn't answer that. Check your answers and try again.", detail);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success)
      throw new CmsError(502, "cms_shape", "The Marketplace data service sent something unexpected. Please try again later.");
    return parsed.data;
  });
}

/** Runs tasks a few at a time to stay far under the CMS rate limit. */
async function pooled<T>(tasks: (() => Promise<T>)[], size = 6): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, tasks.length) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await tasks[i]();
      }
    }),
  );
  return out;
}

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const marketYear = async () => (await call(MarketYears, "/market-years")).current;

export async function findExchange(state: string): Promise<Exchange | null> {
  try {
    const { states } = await call(States, "/states");
    const s = states.find((x) => x.abbrev === state);
    if (s) return s.marketplace_model === "SBM" ? { state, name: s.hix_name, url: s.hix_url } : null;
  } catch {
    // Fall through to the saved list.
  }
  return knownExchange(state);
}

export async function counties(zip: string): Promise<County[]> {
  const found = await call(Counties, `/counties/by/zip/${zip}`);
  return (found.counties ?? []).map(({ fips, name, state }) => ({ fips, name, state }));
}

/**
 * Uses the paged search, not autocomplete: autocomplete stops at 10 and leaves out plain metformin entirely.
 */
export async function searchDrugs(q: string): Promise<DrugOption[]> {
  const year = String(await marketYear());
  const page = (offset: number) => call(DrugPage, "/drugs/search", { q: q.toLowerCase(), year, offset: String(offset) });
  const first = await page(0);
  const offsets: number[] = [];
  for (let o = DRUG_PAGE; o < Math.min(first.total ?? 0, MAX_DRUGS); o += DRUG_PAGE) offsets.push(o);
  const rest = await pooled(offsets.map((o) => () => page(o)));
  const options = [first, ...rest].flatMap((r) => r.drugs ?? []).map((d) => ({
    rxcui: d.rxcui,
    name: d.name,
    label: d.full_name || [d.name, d.strength].filter(Boolean).join(" "),
  }));
  return rankOptions(q, [...new Map(options.map((o) => [o.rxcui, o])).values()]).slice(0, 60);
}

/** In-network amount for the whole group: the family figure when several people enroll, otherwise the individual one. */
export function pickAmount(amounts: z.infer<typeof Amount>[] | null | undefined, people: number, kind: RegExp): number | null {
  const wanted = people > 1 ? "Family" : "Individual";
  return (
    (amounts ?? []).find((a) => a.network_tier === "In-Network" && a.family_cost === wanted && kind.test(a.type))?.amount ?? null
  );
}

const httpUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);

export function normalizePlan(p: z.infer<typeof RawPlan>, people: number): Plan {
  const medical = pickAmount(p.deductibles, people, /^Medical/);
  const separateDrug = pickAmount(p.deductibles, people, /^Drug/);
  const medicalMax = pickAmount(p.moops, people, /for Medical EHB/);
  const drugMax = pickAmount(p.moops, people, /for Drug EHB/);
  return {
    id: p.id,
    name: p.name.trim(),
    issuer: p.issuer.name,
    metal: p.metal_level,
    type: p.type,
    fullPremium: p.premium,
    premium: p.premium_w_credit,
    deductible: pickAmount(p.deductibles, people, /^Combined/) ?? (medical === null ? null : medical + (separateDrug ?? 0)),
    oopMax: pickAmount(p.moops, people, /\(Total\)/) ?? (medicalMax === null || drugMax === null ? null : medicalMax + drugMax),
    sbcUrl: httpUrl(p.benefits_url),
    formularyUrl: httpUrl(p.formulary_url),
    networkUrl: httpUrl(p.network_url),
  };
}

export async function searchPlans(h: Household): Promise<PlanSearchResult> {
  const year = await marketYear();
  // Household members who are not buying coverage still count toward the subsidy, so they are sent as already covered.
  const others = Math.max(0, h.householdSize - h.people.length);
  const request = {
    household: {
      income: h.income,
      people: [
        ...h.people.map((p) => ({ age: p.age, uses_tobacco: p.tobacco, aptc_eligible: true })),
        ...Array.from({ length: others }, () => ({ age: 40, has_mec: true, aptc_eligible: false })),
      ],
    },
    place: { countyfips: h.county.fips, state: h.county.state, zipcode: h.zip },
    year,
  };
  const page = (offset: number) =>
    call(PlanPage, "/plans/search", { year: String(year) }, { ...request, market: "Individual", sort: "premium", order: "asc", offset });

  let first: z.infer<typeof PlanPage>;
  try {
    first = await page(0);
  } catch (e) {
    if (e instanceof CmsError && /not a valid marketplace state/i.test(e.detail)) return noPlans(h.county.state);
    throw e;
  }
  if (!first.plans?.length) return noPlans(h.county.state);

  const offsets: number[] = [];
  for (let o = PAGE; o < Math.min(first.total, MAX_PLANS); o += PAGE) offsets.push(o);
  const [rest, mayQualifyForMedicaid] = await Promise.all([
    pooled(offsets.map((o) => () => page(o))),
    call(Estimates, "/households/eligibility/estimates", { year: String(year) }, request)
      .then((r) => r.estimates.slice(0, h.people.length).some((e) => e.is_medicaid_chip))
      .catch(() => false),
  ]);
  const raw = [first, ...rest].flatMap((r) => r.plans ?? []);
  const unique = new Map(raw.map((p) => [p.id, normalizePlan(p, h.people.length)]));
  return { year, plans: [...unique.values()], total: first.total, mayQualifyForMedicaid };
}

async function noPlans(state: string): Promise<never> {
  const exchange = await findExchange(state);
  if (exchange) throw stateExchangeError(exchange);
  throw new AppError(404, "no_plans", "No Marketplace plans came back for that ZIP code. Check the ZIP and county, or look on HealthCare.gov.");
}

const DRUG_STATUS: Record<string, CoverageStatus> = {
  Covered: "covered",
  GenericCovered: "generic_covered",
  NotCovered: "not_covered",
};

/**
 * CMS reports covered or not. It does not report tier, prior authorization, step therapy or quantity
 * limits, so those stay unknown.
 */
export async function drugCoverage(planIds: string[], rxcuis: string[]): Promise<CoverageMap> {
  const year = String(await marketYear());
  const tasks = chunk(planIds, 10).flatMap((plans) =>
    chunk(rxcuis, 10).map(
      (drugs) => () => call(DrugCoverageList, "/drugs/covered", { year, planids: plans.join(","), drugs: drugs.join(",") }),
    ),
  );
  const map: CoverageMap = {};
  for (const { coverage } of await pooled(tasks))
    for (const c of coverage ?? [])
      (map[c.plan_id] ??= {})[c.rxcui] = {
        status: DRUG_STATUS[c.coverage] ?? "unknown",
        tier: null,
        priorAuth: "unknown",
        stepTherapy: "unknown",
        quantityLimit: "unknown",
      };
  return map;
}

export async function searchProviders(q: string, zip: string, type: Provider["type"]): Promise<Provider[]> {
  const found = await call(ProviderSearch, "/providers/search", { q, zipcode: zip, type, year: String(await marketYear()) });
  return (found.providers ?? []).map(({ provider: p, address }) => ({
    npi: p.npi,
    name: p.name,
    type,
    detail: [(type === "Facility" ? p.facility_types : p.specialties)?.[0], address && `${address.city}, ${address.state}`]
      .filter(Boolean)
      .join(" · "),
  }));
}

export async function providerCoverage(planIds: string[], npis: string[]): Promise<NetworkMap> {
  const year = String(await marketYear());
  const pages = await pooled(
    chunk(planIds, 10).map(
      (plans) => () =>
        call(ProviderCoverageList, "/providers/covered", { year, planids: plans.join(","), providerids: npis.join(",") }),
    ),
  );
  const map: NetworkMap = {};
  for (const { coverage } of pages)
    for (const c of coverage ?? [])
      (map[c.plan_id] ??= {})[c.npi] = c.coverage === "Covered" ? "in" : c.coverage === "NotCovered" ? "out" : "unknown";
  return map;
}
