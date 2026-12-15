"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DrugPicker } from "@/components/DrugPicker";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { blankPlan, pdfMessage, planFromSbc, rowsFromFormulary, ruleFor, withRules } from "@/lib/plan-facts";
import type { DrugRule, PlanFacts } from "@/lib/types";
import { MoneyInput, PdfButton, YesNoSelect } from "./inputs";

const MAX_PLANS = 4;
const MONEY = [
  ["monthlyPremium", "Monthly premium"],
  ["deductible", "Deductible (individual)"],
  ["oopMax", "Out-of-pocket max (individual)"],
] as const;
const TEXT = [
  ["specialistCopay", "Specialist visit"],
  ["rxGeneric", "Generic drugs"],
  ["rxPreferred", "Preferred brand drugs"],
  ["rxNonPreferred", "Non-preferred brand drugs"],
  ["rxSpecialty", "Specialty drugs"],
] as const;

export function WorkCompare() {
  const [session, setSession] = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { workPlans: plans, drugs, formularies, currentPlan } = session;

  const rules = useMemo(
    () => Object.fromEntries(plans.map((p) => [p.id, Object.fromEntries(drugs.map((d) => [d.id, ruleFor(p, d, formularies[p.id])]))])),
    [plans, drugs, formularies],
  );

  const addPlan = (plan: PlanFacts) => setSession((s) => ({ ...s, workPlans: [...s.workPlans, plan].slice(0, MAX_PLANS) }));
  const update = (id: string, change: Partial<PlanFacts>) =>
    setSession((s) => ({ ...s, workPlans: s.workPlans.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
  const setRule = (plan: PlanFacts, drugId: string, change: Partial<DrugRule>) =>
    update(plan.id, { drugs: { ...plan.drugs, [drugId]: { ...rules[plan.id][drugId], ...change } } });

  async function read(key: string, task: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(pdfMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const cell = "border-l border-line p-3 align-top";
  const head = "sticky left-0 z-10 w-32 bg-white p-3 text-left align-top font-semibold text-navy sm:w-48";

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Choosing my work plan</h1>
        <p className="mt-2 max-w-3xl">
          Add 2 to 4 plans using their Summary of Benefits and Coverage (SBC). Your files are read on this device and are never
          uploaded.
        </p>
      </div>

      <section aria-labelledby="meds">
        <h2 id="meds" className="mb-4 text-2xl font-bold">
          Your medications
        </h2>
        <DrugPicker matchProducts={false} />
      </section>

      <section aria-labelledby="plans" className="space-y-4">
        <h2 id="plans" className="text-2xl font-bold">
          Your plans
        </h2>
        {plans.length < MAX_PLANS ? (
          <div className="flex flex-wrap gap-3">
            <PdfButton label="Add an SBC PDF" busy={busy === "sbc"} onFile={(f) => read("sbc", async () => addPlan(await planFromSbc(f)))} />
            <button type="button" className="btn-quiet" onClick={() => addPlan(blankPlan(`Plan ${plans.length + 1}`))}>
              Enter a plan by hand
            </button>
          </div>
        ) : (
          <p className="hint">You&apos;ve added the most plans this page can compare ({MAX_PLANS}).</p>
        )}
        {error && (
          <Notice tone="error" alert>
            {error}
          </Notice>
        )}
        {plans.length === 1 && <p className="hint">Add at least one more plan to compare.</p>}

        {plans.length > 0 && (
          <>
            <Notice tone="warn">
              <strong>Extracted – please verify.</strong> Check each value against your documents. You can edit any field.
            </Notice>
            <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="group" aria-label="Plan comparison">
              <table className="w-full table-fixed border-collapse" style={{ minWidth: `${10 + plans.length * 15}rem` }}>
                <thead>
                  <tr>
                    <td className={head} />
                    {plans.map((p, i) => (
                      <th key={p.id} scope="col" className={`${cell} text-left`}>
                        <input
                          aria-label={`Name of plan ${i + 1}`}
                          className="field font-bold"
                          value={p.name}
                          maxLength={120}
                          onChange={(e) => update(p.id, { name: e.target.value })}
                        />
                        <span className="mt-1 flex flex-wrap justify-between gap-2 text-sm font-normal text-muted">
                          {p.source === "sbc" ? "From your PDF" : "Entered by you"}
                          <button
                            type="button"
                            className="link cursor-pointer"
                            aria-label={`Remove ${p.name}`}
                            onClick={() => setSession((s) => ({ ...s, workPlans: s.workPlans.filter((x) => x.id !== p.id) }))}
                          >
                            Remove
                          </button>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-t border-line">
                  {MONEY.map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row" className={head}>{label}</th>
                      {plans.map((p) => (
                        <td key={p.id} className={cell}>
                          <MoneyInput label={`${label}, ${p.name}`} value={p[key]} onChange={(n) => update(p.id, { [key]: n })} />
                          {p.source === "sbc" && p[key] === null && <span className="hint">Not found in the PDF</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {TEXT.map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row" className={head}>{label}</th>
                      {plans.map((p) => (
                        <td key={p.id} className={cell}>
                          <input
                            className="field"
                            aria-label={`${label}, ${p.name}`}
                            value={p[key]}
                            maxLength={80}
                            placeholder={p.source === "sbc" ? "Not found" : undefined}
                            onChange={(e) => update(p.id, { [key]: e.target.value })}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className={head}>Not covered</th>
                    {plans.map((p) => (
                      <td key={p.id} className={cell}>
                        <textarea
                          className="field min-h-28 text-sm"
                          aria-label={`Services not covered, ${p.name}`}
                          value={p.exclusions}
                          onChange={(e) => update(p.id, { exclusions: e.target.value })}
                        />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={head}>Drug list (formulary)</th>
                    {plans.map((p) => (
                      <td key={p.id} className={cell}>
                        <PdfButton
                          label={formularies[p.id] ? "Replace drug list" : "Add drug list PDF"}
                          busy={busy === p.id}
                          onFile={(f) =>
                            read(p.id, async () => {
                              const rows = await rowsFromFormulary(f);
                              setSession((s) => ({ ...s, formularies: { ...s.formularies, [p.id]: rows } }));
                            })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                  {drugs.map((d) => (
                    <tr key={d.id}>
                      <th scope="row" className={head}>{d.name}</th>
                      {plans.map((p) => {
                        const rule = rules[p.id][d.id];
                        return (
                          <td key={p.id} className={cell}>
                            <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-sm">
                              <span>Covered</span>
                              <YesNoSelect label={`${d.name} covered by ${p.name}`} value={rule.covered} onChange={(covered) => setRule(p, d.id, { covered })} />
                              <span>Prior auth.</span>
                              <YesNoSelect label={`${d.name} prior authorization, ${p.name}`} value={rule.priorAuth} onChange={(priorAuth) => setRule(p, d.id, { priorAuth })} />
                              <span>Step therapy</span>
                              <YesNoSelect label={`${d.name} step therapy, ${p.name}`} value={rule.stepTherapy} onChange={(stepTherapy) => setRule(p, d.id, { stepTherapy })} />
                            </div>
                            {rule.note && <p className="mt-2 text-sm break-words text-muted">{rule.note}</p>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className={head}>Second Plan Check</th>
                    {plans.map((p) => (
                      <td key={p.id} className={cell}>
                        {currentPlan?.id === p.id ? (
                          <Link className="link" href="/second-plan">
                            Go to Second Plan Check
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className="link cursor-pointer text-left"
                            aria-label={`Use ${p.name} as my current plan`}
                            onClick={() => setSession((s) => ({ ...s, currentPlan: withRules(p, drugs, formularies[p.id]) }))}
                          >
                            Use as my current plan
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="hint max-w-3xl">
              If a drug list doesn&apos;t show a code for prior authorization or step therapy, it stays &ldquo;Unknown&rdquo; until you
              check the list&apos;s key. A drug we can&apos;t find may still be covered under another name.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
