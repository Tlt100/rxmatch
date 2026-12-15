"use client";

import { useMemo, useState } from "react";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { buildRows, sortRows, type SortKey } from "@/lib/results";
import { isCovered } from "@/lib/score";
import { DoctorCheck } from "./DoctorCheck";
import { PlanCard } from "./PlanCard";

const PAGE = 10;

export function Results() {
  const [session, setSession] = useSession();
  const [sort, setSort] = useState<SortKey>("score");
  const [shown, setShown] = useState(PAGE);
  const [tab, setTab] = useState<"plans" | "doctor">("plans");
  const { drugs, results, userRules, household } = session;
  const rows = useMemo(
    () => (results ? sortRows(buildRows(results.search.plans, drugs, results.coverage, userRules), sort) : []),
    [results, drugs, userRules, sort],
  );
  if (!results || !household) return null;
  const { search } = results;
  const rulesMissing = rows.some((r) => r.cells.some((c) => isCovered(c.coverage) && (c.coverage.priorAuth === "unknown" || c.coverage.stepTherapy === "unknown")));

  return (
    <div className="space-y-5">
      <div role="group" aria-label="View" className="flex gap-2">
        {(["plans", "doctor"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className="btn-quiet aria-pressed:border-teal aria-pressed:bg-mist aria-pressed:text-teal-dark"
          >
            {t === "plans" ? "Plans" : "Doctor check"}
          </button>
        ))}
      </div>
      {/* Both stay mounted so switching views keeps searches and edits. */}
      <div hidden={tab !== "doctor"}>
        <DoctorCheck plans={rows.map((r) => r.plan)} />
      </div>
      <div hidden={tab !== "plans"} className="space-y-5">
      {search.mayQualifyForMedicaid && (
        <Notice tone="warn">
          At this income, someone in your household may qualify for Medicaid or CHIP, which usually costs less. Check at{" "}
          <a className="link" href="https://www.healthcare.gov/medicaid-chip/" target="_blank" rel="noreferrer">
            HealthCare.gov
          </a>{" "}
          before you buy a plan.
        </Notice>
      )}
      {rulesMissing && (
        <Notice>
          <p className="font-semibold">Some approval rules are unknown.</p>
          <p className="mt-1">
            The government data says whether a drug is covered, but not whether it needs prior authorization or step therapy. Open a
            plan&apos;s drug list, then record what you find. Scores marked &ldquo;partial&rdquo; leave out what we don&apos;t know.
          </p>
        </Notice>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <p>
          <strong className="text-navy">{search.plans.length} plans</strong> for {search.year} near {household.zip}
          {search.total > search.plans.length && ` (the lowest-premium ${search.plans.length} of ${search.total})`}
        </p>
        <label className="flex items-center gap-2 font-semibold text-navy">
          Sort by
          <select
            className="field w-auto font-normal"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortKey);
              setShown(PAGE);
            }}
          >
            <option value="score">Access Score</option>
            <option value="premium">Monthly premium</option>
            <option value="oop">Out-of-pocket max</option>
          </select>
        </label>
      </div>

      <ol className="space-y-5">
        {rows.slice(0, shown).map((row) => (
          <li key={row.plan.id}>
            <PlanCard
              row={row}
              onRule={(key, change) =>
                setSession((s) => ({ ...s, userRules: { ...s.userRules, [key]: { ...s.userRules[key], ...change } } }))
              }
            />
          </li>
        ))}
      </ol>
      {shown < rows.length && (
        <button type="button" className="btn-quiet" onClick={() => setShown((n) => n + PAGE)}>
          Show {Math.min(PAGE, rows.length - shown)} more of {rows.length}
        </button>
      )}

      <section aria-labelledby="before" className="rounded-lg bg-mist p-5">
        <h3 id="before" className="text-lg font-bold">
          Before you enroll
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Drug lists change. Confirm your drugs with the insurer first.</li>
          <li>&ldquo;Unknown&rdquo; does not mean &ldquo;not covered.&rdquo; Newly approved drugs may not be listed yet.</li>
          <li>
            Premiums include an estimated tax credit, and assume no one has an affordable offer of coverage at work. HealthCare.gov
            sets the final amount.
          </li>
        </ul>
      </section>
      </div>
    </div>
  );
}
