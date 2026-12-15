"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { CobInput } from "@/lib/cob";
import type { UserRulesMap } from "@/lib/results";
import type { CoverageMap, Drug, Household, PlanFacts, PlanSearchResult } from "@/lib/types";

type Session = {
  condition: string;
  /** Ticked to allow sending the condition to Google. */
  aiConsent: boolean;
  drugs: Drug[];
  household: Household | null;
  results: { search: PlanSearchResult; coverage: CoverageMap } | null;
  userRules: UserRulesMap;
  workPlans: PlanFacts[];
  /** planId -> text rows of an uploaded drug list. */
  formularies: Record<string, string[]>;
  /** The plan picked as "my current plan" for the Second Plan Check. */
  currentPlan: PlanFacts | null;
  /** The family member's plan, and the answers that go with it. */
  joiningPlan: PlanFacts | null;
  cob: CobAnswers;
};

export type CobAnswers = Omit<CobInput, "current" | "joining">;


const EMPTY: Session = {
  condition: "",
  aiConsent: false,
  drugs: [],
  household: null,
  results: null,
  userRules: {},
  workPlans: [],
  formularies: {},
  currentPlan: null,
  joiningPlan: null,
  cob: {
    relationship: "spouse",
    age: null,
    coveredAs: "subscriber",
    hasEmployerOffer: false,
    medicare: false,
    currentParentBirthday: null,
    joiningParentBirthday: null,
    addedPremium: null,
    surcharge: 0,
    yearlyBills: 15000,
    coinsurance: 0.2,
  },
};

const Context = createContext<[Session, Dispatch<SetStateAction<Session>>] | null>(null);

/** Memory only, on purpose: nothing is written to storage or cookies, so a refresh clears health details. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const state = useState(EMPTY);
  return <Context value={state}>{children}</Context>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("useSession needs SessionProvider");
  return value;
}
