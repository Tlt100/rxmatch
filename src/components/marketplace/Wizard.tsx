"use client";

import { useEffect, useRef, useState } from "react";
import { DrugPicker } from "@/components/DrugPicker";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { messageOf, post, RequestError } from "@/lib/post";
import type { CoverageMap, Exchange, PlanSearchResult } from "@/lib/types";
import { ExchangeNotice, HouseholdForm } from "./HouseholdForm";
import { Results } from "./Results";

const STEPS = ["Your household", "Condition and medications", "Compare plans"];

export function Wizard() {
  const [session, setSession] = useSession();
  const [step, setStep] = useState(session.results ? 2 : 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  function go(to: number) {
    moved.current = true;
    setError(null);
    setExchange(null);
    setStep(to);
  }

  async function compare() {
    setBusy(true);
    setError(null);
    setExchange(null);
    try {
      const search = await post<PlanSearchResult>("/api/plans", session.household);
      const rxcuis = [...new Set(session.drugs.flatMap((d) => d.rxcui ?? []))];
      const { coverage } = rxcuis.length
        ? await post<{ coverage: CoverageMap }>("/api/coverage", { planIds: search.plans.map((p) => p.id), rxcuis })
        : { coverage: {} };
      setSession((s) => ({ ...s, results: { search, coverage } }));
      go(2);
    } catch (e) {
      if (e instanceof RequestError && e.exchange) setExchange(e.exchange);
      else setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const unmatched = session.drugs.filter((d) => !d.rxcui).length;
  const canOpen = (i: number) => i < step || (i === 1 && !!session.household) || (i === 2 && !!session.results);

  return (
    <>
      <h1 className="text-3xl font-bold">Buying my own plan</h1>
      <nav aria-label="Steps" className="mt-5">
        <ol className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                disabled={i !== step && !canOpen(i)}
                aria-current={i === step ? "step" : undefined}
                onClick={() => go(i)}
                className="-mb-px min-h-11 cursor-pointer border-b-4 border-transparent py-2 font-semibold text-navy disabled:cursor-default disabled:text-muted aria-[current=step]:border-teal"
              >
                {i + 1}. {s}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <h2 ref={heading} tabIndex={-1} className="mt-8 mb-5 text-2xl font-bold outline-none">
        {STEPS[step]}
      </h2>

      {step === 0 && (
        <HouseholdForm
          initial={session.household}
          onDone={(household) => {
            setSession((s) => ({ ...s, household, results: null }));
            go(1);
          }}
        />
      )}

      {step === 1 && (
        <div className="space-y-6">
          <DrugPicker />
          {unmatched > 0 && (
            <Notice>
              Choose the strength and form on your label for {unmatched} {unmatched === 1 ? "drug" : "drugs"}. Plans often cover one and
              not another. Until then, coverage will show as unknown.
            </Notice>
          )}
          {exchange && <ExchangeNotice exchange={exchange} />}
          {error && (
            <Notice tone="error" alert>
              {error}
            </Notice>
          )}
          <button type="button" className="btn" disabled={busy || !session.drugs.length || !session.household} onClick={compare}>
            {busy ? "Finding plans…" : "Compare plans"}
          </button>
          {!session.drugs.length && <p className="hint">Add at least one medication to compare plans.</p>}
        </div>
      )}

      {step === 2 && session.results && <Results />}
    </>
  );
}
