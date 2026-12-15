"use client";

import { useId, useState } from "react";
import { Notice } from "@/components/Notice";
import { MoneyInput, PdfButton, YesNoSelect } from "@/components/plans/inputs";
import { useSession } from "@/components/SessionProvider";
import { blankPlan, pdfMessage, planFromSbc, rowsFromFormulary, ruleFor } from "@/lib/plan-facts";
import type { PlanFacts } from "@/lib/types";

const RX = [
  ["rxGeneric", "Generic drugs"],
  ["rxPreferred", "Preferred brand drugs"],
  ["rxNonPreferred", "Non-preferred brand drugs"],
  ["rxSpecialty", "Specialty drugs"],
] as const;
const SOURCE = { marketplace: "From your Marketplace results", sbc: "Extracted – please verify", manual: "Entered by you" };

export function PlanForm({ title, blankName, plan, onChange }: { title: string; blankName: string; plan: PlanFacts | null; onChange: (p: PlanFacts | null) => void }) {
  const [{ drugs, formularies }, setSession] = useSession();
  const [busy, setBusy] = useState<"sbc" | "list" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function read(kind: "sbc" | "list", task: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(pdfMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="panel space-y-4">
      <h3 id={`${id}-title`} className="text-lg font-bold">
        {title}
      </h3>
      {error && (
        <Notice tone="error" alert>
          {error}
        </Notice>
      )}
      {!plan ? (
        <div className="flex flex-wrap gap-3">
          <PdfButton label="Add its SBC PDF" busy={busy === "sbc"} onFile={(f) => read("sbc", async () => onChange(await planFromSbc(f)))} />
          <button type="button" className="btn-quiet" onClick={() => onChange(blankPlan(blankName))}>
            Enter by hand
          </button>
        </div>
      ) : (
        // A new plan gets a new id, which resets the typed text inside the money fields.
        <div key={plan.id} className="space-y-4">
          <p className={plan.source === "sbc" ? "font-semibold text-warn" : "hint"}>{SOURCE[plan.source]}</p>
          <div>
            <label htmlFor={`${id}-name`} className="label">
              Plan name
            </label>
            <input id={`${id}-name`} className="field" maxLength={120} value={plan.name} onChange={(e) => onChange({ ...plan, name: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-ded`} className="label">
                Deductible
              </label>
              <MoneyInput id={`${id}-ded`} value={plan.deductible} onChange={(deductible) => onChange({ ...plan, deductible })} />
            </div>
            <div>
              <label htmlFor={`${id}-oop`} className="label">
                Out-of-pocket max
              </label>
              <MoneyInput id={`${id}-oop`} value={plan.oopMax} onChange={(oopMax) => onChange({ ...plan, oopMax })} />
            </div>
          </div>
          <details>
            <summary className="cursor-pointer py-1 font-semibold text-navy">Drug copays</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {RX.map(([key, label]) => (
                <label key={key} className="text-sm font-semibold text-navy">
                  {label}
                  <input className="field mt-1 font-normal" maxLength={80} value={plan[key]} onChange={(e) => onChange({ ...plan, [key]: e.target.value })} />
                </label>
              ))}
            </div>
          </details>
          {drugs.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-navy">Does it cover your drugs?</h4>
                <PdfButton
                  label={formularies[plan.id] ? "Replace drug list" : "Add drug list PDF"}
                  busy={busy === "list"}
                  onFile={(f) =>
                    read("list", async () => {
                      const rows = await rowsFromFormulary(f);
                      setSession((s) => ({ ...s, formularies: { ...s.formularies, [plan.id]: rows } }));
                    })
                  }
                />
              </div>
              <ul className="mt-2 divide-y divide-line">
                {drugs.map((d) => {
                  const rule = ruleFor(plan, d, formularies[plan.id]);
                  const set = (change: Partial<typeof rule>) => onChange({ ...plan, drugs: { ...plan.drugs, [d.id]: { ...rule, ...change } } });
                  return (
                    <li key={d.id} className="py-3">
                      <span className="font-semibold text-navy">{d.name}</span>
                      <div className="mt-1 grid grid-cols-2 gap-3 text-sm">
                        <label>
                          Covered
                          <YesNoSelect label={`${d.name}: covered`} value={rule.covered} onChange={(covered) => set({ covered })} />
                        </label>
                        <label>
                          Prior authorization
                          <YesNoSelect label={`${d.name}: prior authorization`} value={rule.priorAuth} onChange={(priorAuth) => set({ priorAuth })} />
                        </label>
                      </div>
                      {rule.note && <p className="mt-1 text-sm break-words text-muted">{rule.note}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <button type="button" className="link min-h-11 cursor-pointer" onClick={() => onChange(null)}>
            Start this plan over
          </button>
        </div>
      )}
    </section>
  );
}
