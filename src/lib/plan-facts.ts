import { findInFormulary } from "./formulary";
import { PdfError, readPdf } from "./pdf";
import { looksLikeSbc, parseSbc } from "./sbc";
import type { Drug, DrugRule, PlanFacts } from "./types";

const newId = () => `plan-${crypto.randomUUID()}`;

export const blankPlan = (name: string): PlanFacts => ({
  id: newId(),
  name,
  source: "manual",
  monthlyPremium: null,
  deductible: null,
  oopMax: null,
  specialistCopay: "",
  rxGeneric: "",
  rxPreferred: "",
  rxNonPreferred: "",
  rxSpecialty: "",
  exclusions: "",
  drugs: {},
});

const MAX_MB = 50;

async function open(file: File) {
  if (file.size > MAX_MB * 1024 * 1024) throw new PdfError(`That file is over ${MAX_MB} MB. Try a smaller one.`);
  return readPdf(await file.arrayBuffer());
}

export async function planFromSbc(file: File): Promise<PlanFacts> {
  const facts = parseSbc((await open(file)).flow);
  if (!looksLikeSbc(facts))
    throw new PdfError("We couldn't find the usual Summary of Benefits headings in that PDF. Check that it's the SBC, or enter the numbers by hand.");
  return { ...blankPlan(""), ...facts, name: facts.name || file.name.replace(/\.pdf$/i, ""), source: "sbc" };
}

export const rowsFromFormulary = async (file: File): Promise<string[]> => (await open(file)).rows;

export const pdfMessage = (e: unknown) => (e instanceof PdfError ? e.message : "We couldn't read that PDF. Enter the numbers by hand instead.");

const UNKNOWN: DrugRule = { covered: "unknown", priorAuth: "unknown", stepTherapy: "unknown" };

/** The user's own entry wins, then the uploaded drug list, then unknown. */
export function ruleFor(plan: PlanFacts, drug: Drug, formulary: string[] | undefined): DrugRule {
  return plan.drugs[drug.id] ?? (formulary ? findInFormulary(formulary, drug) : UNKNOWN);
}

/** Copies what was read from the drug list into the plan, so another tool can use it. */
export const withRules = (plan: PlanFacts, drugs: Drug[], formulary: string[] | undefined): PlanFacts => ({
  ...plan,
  drugs: Object.fromEntries(drugs.map((d) => [d.id, ruleFor(plan, d, formulary)])),
});
