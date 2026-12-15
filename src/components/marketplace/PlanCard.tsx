"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { money, yesNo } from "@/lib/format";
import { ruleKey, toPlanFacts, type ResultRow, type UserRules } from "@/lib/results";
import { isCovered } from "@/lib/score";
import type { CoverageStatus, YesNo } from "@/lib/types";

const STATUS: Record<CoverageStatus, { text: string; className: string }> = {
  covered: { text: "Covered", className: "bg-ok-bg text-ok" },
  generic_covered: { text: "Generic covered", className: "bg-ok-bg text-ok" },
  not_covered: { text: "Not covered", className: "bg-no-bg text-no" },
  unknown: { text: "Unknown", className: "bg-[#eceff1] text-ink" },
};
const RULES = [
  ["priorAuth", "Prior authorization"],
  ["stepTherapy", "Step therapy"],
  ["quantityLimit", "Quantity limit"],
] as const;

export function StatusTag({ status }: { status: CoverageStatus }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${STATUS[status].className}`}>{STATUS[status].text}</span>;
}

export function PlanCard({ row, onRule }: { row: ResultRow; onRule: (key: string, change: UserRules) => void }) {
  const { plan, cells, score, annual } = row;
  const [session, setSession] = useSession();
  const [editing, setEditing] = useState(false);
  const isCurrent = session.currentPlan?.id === plan.id;
  const titleId = `plan-${plan.id}`;

  return (
    <article aria-labelledby={titleId} className="rounded-lg border border-line">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="min-w-0 flex-1 basis-72">
          <h3 id={titleId} className="text-lg font-bold">
            {plan.name}
          </h3>
          <p className="hint">
            {plan.issuer} · {plan.metal} · {plan.type}
          </p>
        </div>
        <p className="text-right leading-tight">
          <span className="text-3xl font-bold text-navy">{score.score ?? "–"}</span>
          {score.score !== null && <span className="text-muted">/100</span>}
          <span className="block text-sm font-semibold text-navy">Access Score{score.score !== null && score.partial ? " (partial)" : ""}</span>
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line bg-mist px-5 py-3 sm:grid-cols-4">
        <Fact label="Monthly premium" value={money(plan.premium)} note={plan.fullPremium > plan.premium ? `${money(plan.fullPremium)} before credit` : undefined} />
        <Fact label="Deductible" value={money(plan.deductible)} />
        <Fact label="Out-of-pocket max" value={money(plan.oopMax)} />
        <Fact label="Worst-case year" value={money(annual)} />
      </dl>

      <div className="relative overflow-x-auto" tabIndex={0} role="group" aria-label={`Drug coverage for ${plan.name}`}>
        <table className="w-full min-w-[40rem] text-left">
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="px-5 py-2 font-semibold">Drug</th>
              <th scope="col" className="px-3 py-2 font-semibold">Coverage</th>
              <th scope="col" className="px-3 py-2 font-semibold">Tier</th>
              {RULES.map(([key, label]) => (
                <th key={key} scope="col" className="px-3 py-2 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {cells.map(({ drug, coverage: c }) => (
              <tr key={drug.id}>
                <th scope="row" className="px-5 py-2 font-semibold text-navy">{drug.name}</th>
                <td className="px-3 py-2">
                  <StatusTag status={c.status} />
                </td>
                <td className="px-3 py-2">{c.status === "not_covered" ? "–" : (c.tier ?? "Unknown")}</td>
                {RULES.map(([key, label]) => (
                  <td key={key} className="px-3 py-2">
                    {!isCovered(c) ? (
                      "–"
                    ) : editing ? (
                      <select
                        className="field min-w-28"
                        aria-label={`${label} for ${drug.name}`}
                        value={c[key]}
                        onChange={(e) => onRule(ruleKey(plan.id, drug.id), { [key]: e.target.value as YesNo })}
                      >
                        <option value="unknown">Unknown</option>
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    ) : (
                      <span className={c[key] === "yes" ? "font-bold text-warn" : undefined}>
                        {yesNo(c[key])}
                        {session.userRules[ruleKey(plan.id, drug.id)]?.[key] && <span className="hint"> (you)</span>}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-5 py-3">
        {plan.formularyUrl && <External href={plan.formularyUrl}>Drug list</External>}
        {plan.sbcUrl && <External href={plan.sbcUrl}>Summary of benefits</External>}
        {cells.some((c) => isCovered(c.coverage)) && (
          <button type="button" className="link min-h-11 cursor-pointer" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
            {editing ? "Done recording" : "Record rules I found"}
          </button>
        )}
        {isCurrent ? (
          <Link className="link inline-flex min-h-11 items-center" href="/second-plan">
            Go to Second Plan Check
          </Link>
        ) : (
          <button type="button" className="link min-h-11 cursor-pointer" onClick={() => setSession((s) => ({ ...s, currentPlan: toPlanFacts(row) }))}>
            Use in Second Plan Check
          </button>
        )}
      </div>

      <details className="border-t border-line px-5 py-3">
        <summary className="cursor-pointer py-1 font-semibold text-navy">How this score was worked out</summary>
        <table className="mt-2 w-full max-w-2xl text-left text-sm">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="py-1 pr-4">Part</th>
              <th scope="col" className="py-1 pr-4">Points</th>
              <th scope="col" className="py-1">Why</th>
            </tr>
          </thead>
          <tbody>
            {score.parts.map((p) => (
              <tr key={p.label} className="align-top">
                <th scope="row" className="py-1 pr-4 font-semibold text-navy">{p.label}</th>
                <td className="py-1 pr-4 whitespace-nowrap">
                  {p.value === null ? "Left out" : `${(p.weight * p.value).toFixed(1)} of ${p.weight}`}
                </td>
                <td className="py-1">{p.explanation}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint mt-2">
          {score.score === null
            ? "There is no score because coverage is unknown for every drug."
            : score.parts.some((p) => p.value === null)
              ? "Parts left out don't count for or against the plan. The rest is scaled to 100, so compare partial scores with care."
              : "The score is the sum of these points."}{" "}
          Worst-case year is 12 premiums plus the out-of-pocket max.
        </p>
      </details>
    </article>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg font-bold text-navy">
        {value}
        {note && <span className="block text-xs font-normal text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function External({ href, children }: { href: string; children: string }) {
  return (
    <a className="link inline-flex min-h-11 items-center" href={href} target="_blank" rel="noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
