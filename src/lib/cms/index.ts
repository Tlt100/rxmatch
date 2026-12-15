import "server-only";
import { isDemoMode } from "../env";
import type { Household, Provider } from "../types";
import * as live from "./client";
import * as demo from "./demo";

/** One entry point for route handlers. Picks demo or live data; the two are never mixed in one answer. */
export const marketplace = {
  counties: async (zip: string) => (isDemoMode() ? demo.counties(zip) : live.counties(zip)),
  exchange: async (state: string) => (isDemoMode() ? demo.findExchange(state) : live.findExchange(state)),
  drugs: async (q: string) => (isDemoMode() ? demo.searchDrugs(q) : live.searchDrugs(q)),
  plans: async (h: Household) => (isDemoMode() ? demo.searchPlans(h) : live.searchPlans(h)),
  coverage: async (planIds: string[], rxcuis: string[]) =>
    isDemoMode() ? demo.drugCoverage(planIds, rxcuis) : live.drugCoverage(planIds, rxcuis),
  providers: async (q: string, zip: string, type: Provider["type"]) =>
    isDemoMode() ? demo.searchProviders(type) : live.searchProviders(q, zip, type),
  providerCoverage: async (planIds: string[], npis: string[]) =>
    isDemoMode() ? demo.providerCoverage(planIds, npis) : live.providerCoverage(planIds, npis),
};
