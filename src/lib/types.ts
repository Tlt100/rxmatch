export type CoverageStatus = "covered" | "generic_covered" | "not_covered" | "unknown";
export type YesNo = "yes" | "no" | "unknown";

/** One exact product (name + strength + form) as CMS lists it. */
export type DrugOption = { rxcui: string; name: string; label: string };

/** A drug on the user's list. rxcui is null when we could not match it, so coverage stays unknown. */
export type Drug = { id: string; name: string; rxcui: string | null; label: string; options: DrugOption[] };

export type DrugCoverage = {
  status: CoverageStatus;
  tier: string | null;
  priorAuth: YesNo;
  stepTherapy: YesNo;
  quantityLimit: YesNo;
};

export type Plan = {
  id: string;
  name: string;
  issuer: string;
  metal: string;
  type: string;
  /** Monthly, before any tax credit. */
  fullPremium: number;
  /** Monthly, after the estimated tax credit. */
  premium: number;
  deductible: number | null;
  oopMax: number | null;
  sbcUrl: string | null;
  formularyUrl: string | null;
  networkUrl: string | null;
};

/** planId -> rxcui -> coverage */
export type CoverageMap = Record<string, Record<string, DrugCoverage>>;

export type County = { fips: string; name: string; state: string };
export type Exchange = { state: string; name: string; url: string };
export type Household = {
  zip: string;
  county: County;
  income: number;
  householdSize: number;
  people: { age: number; tobacco: boolean }[];
};
export type PlanSearchResult = { year: number; plans: Plan[]; total: number; mayQualifyForMedicaid: boolean };

export type Provider = { npi: string; name: string; type: "Individual" | "Facility"; detail: string };
export type NetworkStatus = "in" | "out" | "unknown";
/** planId -> npi -> network status */
export type NetworkMap = Record<string, Record<string, NetworkStatus>>;

export type SuggestedDrug = { generic: string; brands: string[] };
export type ConditionResult = { source: "ai" | "sample"; drugs: SuggestedDrug[] };

export type ApiErrorBody = { error: { code: string; message: string; exchange?: Exchange } };

export const UNKNOWN_COVERAGE: DrugCoverage = {
  status: "unknown",
  tier: null,
  priorAuth: "unknown",
  stepTherapy: "unknown",
  quantityLimit: "unknown",
};

export type DrugRule = { covered: YesNo; priorAuth: YesNo; stepTherapy: YesNo; note?: string };

/** One plan as the user knows it, from Marketplace results, a PDF, or typed in. Shared by the work-plan and second-plan tools. */
export type PlanFacts = {
  id: string;
  name: string;
  source: "marketplace" | "sbc" | "manual";
  monthlyPremium: number | null;
  deductible: number | null;
  oopMax: number | null;
  specialistCopay: string;
  rxGeneric: string;
  rxPreferred: string;
  rxNonPreferred: string;
  rxSpecialty: string;
  exclusions: string;
  /** drugId -> rule */
  drugs: Record<string, DrugRule>;
};
