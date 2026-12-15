"use client";

import { useState } from "react";
import { DrugPicker } from "@/components/DrugPicker";
import { MoneyInput } from "@/components/plans/inputs";
import { useSession, type CobAnswers } from "@/components/SessionProvider";
import { isEligible, type Birthday } from "@/lib/cob";
import { withRules } from "@/lib/plan-facts";
import { PlanForm } from "./PlanForm";
import { Verdict } from "./Verdict";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const BILLS = [
  [2000, "A light year: about $2,000"],
  [15000, "A moderate year: about $15,000"],
  [75000, "A heavy year: about $75,000"],
] as const;

export function SecondPlanCheck() {
  const [session, setSession] = useSession();
  const { cob, drugs, currentPlan, joiningPlan, formularies } = session;
  const [customBills, setCustomBills] = useState(!BILLS.some(([n]) => n === cob.yearlyBills));
  const set = (change: Partial<CobAnswers>) => setSession((s) => ({ ...s, cob: { ...s.cob, ...change } }));
  const child = cob.relationship === "parent";
  const eligible = isEligible(cob);
  const needsBirthdays = child && cob.coveredAs === "other_parent" && !cob.medicare;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Second Plan Check</h1>
        <p className="mt-2 max-w-3xl">See whether being added to a family member&apos;s plan would fill your gaps and be worth the cost.</p>
      </div>

      <section aria-labelledby="you" className="space-y-5">
        <h2 id="you" className="text-2xl font-bold">
          1. About you
        </h2>
        <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="relationship" className="label">
              Whose plan would you join?
            </label>
            <select id="relationship" className="field" value={cob.relationship} onChange={(e) => set({ relationship: e.target.value as CobAnswers["relationship"] })}>
              <option value="spouse">My spouse&apos;s or partner&apos;s</option>
              <option value="parent">My parent&apos;s</option>
            </select>
          </div>
          <div>
            <label htmlFor="age" className="label">
              Your age
            </label>
            <input
              id="age"
              className="field"
              inputMode="numeric"
              maxLength={3}
              autoComplete="off"
              value={cob.age ?? ""}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "");
                set({ age: digits ? Number(digits) : null });
              }}
            />
          </div>
          {eligible && (
            <div>
              <label htmlFor="covered-as" className="label">
                How do you have your current plan?
              </label>
              <select id="covered-as" className="field" value={cob.coveredAs} onChange={(e) => set({ coveredAs: e.target.value as CobAnswers["coveredAs"] })}>
                <option value="subscriber">It&apos;s my own (work or bought myself)</option>
                <option value="other_parent">{child ? "Through my other parent" : "Through a parent"}</option>
              </select>
            </div>
          )}
        </div>
        {eligible && (
          <div className="space-y-1">
            <Check checked={cob.hasEmployerOffer} onChange={(hasEmployerOffer) => set({ hasEmployerOffer })}>
              I can get coverage through my own job
            </Check>
            <Check checked={cob.medicare} onChange={(medicare) => set({ medicare })}>
              I have Medicare
            </Check>
          </div>
        )}
        {eligible && needsBirthdays && (
          <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <BirthdayFields legend="Birthday of the parent whose plan you have now" value={cob.currentParentBirthday} onChange={(currentParentBirthday) => set({ currentParentBirthday })} />
            <BirthdayFields legend="Birthday of the parent whose plan you'd join" value={cob.joiningParentBirthday} onChange={(joiningParentBirthday) => set({ joiningParentBirthday })} />
          </div>
        )}
      </section>

      {eligible && (
        <>
          <section aria-labelledby="meds">
            <h2 id="meds" className="mb-4 text-2xl font-bold">
              2. Your medications
            </h2>
            <DrugPicker matchProducts={false} />
          </section>

          <section aria-labelledby="both" className="space-y-4">
            <h2 id="both" className="text-2xl font-bold">
              3. The two plans
            </h2>
            <p className="max-w-3xl">Use the amounts for one person. PDFs are read on this device and never uploaded.</p>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <PlanForm title="Your current plan" blankName="My current plan" plan={currentPlan} onChange={(currentPlan) => setSession((s) => ({ ...s, currentPlan }))} />
              <PlanForm title="Your family member's plan" blankName="Family plan" plan={joiningPlan} onChange={(joiningPlan) => setSession((s) => ({ ...s, joiningPlan }))} />
            </div>
          </section>

          <section aria-labelledby="cost" className="space-y-5">
            <h2 id="cost" className="text-2xl font-bold">
              4. What it would cost
            </h2>
            <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="added" className="label">
                  Added monthly premium
                </label>
                <MoneyInput id="added" describedBy="added-hint" value={cob.addedPremium} onChange={(addedPremium) => set({ addedPremium })} />
                <p id="added-hint" className="hint mt-1">
                  The extra cost to add you, not the full premium.
                </p>
              </div>
              <div>
                <label htmlFor="surcharge" className="label">
                  {child ? "Monthly surcharge, if any" : "Monthly spousal surcharge, if any"}
                </label>
                <MoneyInput id="surcharge" value={cob.surcharge || null} onChange={(n) => set({ surcharge: n ?? 0 })} />
              </div>
              <div>
                <label htmlFor="bills" className="label">
                  Your yearly bills before insurance
                </label>
                <select
                  id="bills"
                  className="field"
                  value={customBills ? "custom" : String(cob.yearlyBills)}
                  onChange={(e) => {
                    const custom = e.target.value === "custom";
                    setCustomBills(custom);
                    set({ yearlyBills: custom ? null : Number(e.target.value) });
                  }}
                >
                  {BILLS.map(([n, label]) => (
                    <option key={n} value={n}>
                      {label}
                    </option>
                  ))}
                  <option value="custom">Enter my own amount</option>
                </select>
                {customBills && (
                  <div className="mt-2">
                    <MoneyInput label="Yearly bills" value={cob.yearlyBills} onChange={(yearlyBills) => set({ yearlyBills })} />
                  </div>
                )}
                <p className="hint mt-1">These are examples, not averages.</p>
              </div>
              <div>
                <label htmlFor="coinsurance" className="label">
                  Your share after the deductible
                </label>
                <select id="coinsurance" className="field" value={cob.coinsurance} onChange={(e) => set({ coinsurance: Number(e.target.value) })}>
                  {[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((n) => (
                    <option key={n} value={n}>
                      {n * 100}%
                    </option>
                  ))}
                </select>
                <p className="hint mt-1">A simplification used for both plans. Real copays vary.</p>
              </div>
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="answer">
        <h2 id="answer" className="mb-4 text-2xl font-bold">
          {eligible ? "5. " : ""}Your result
        </h2>
        {eligible && !(currentPlan && joiningPlan) ? (
          <p>Add both plans above to see your result.</p>
        ) : (
          <Verdict
            drugs={drugs}
            input={{
              ...cob,
              current: withRules(currentPlan ?? EMPTY, drugs, currentPlan ? formularies[currentPlan.id] : undefined),
              joining: withRules(joiningPlan ?? EMPTY, drugs, joiningPlan ? formularies[joiningPlan.id] : undefined),
            }}
          />
        )}
      </section>
    </div>
  );
}

/** Stands in only when the person isn't eligible and no plan details are shown. */
const EMPTY = {
  id: "none", name: "", source: "manual" as const, monthlyPremium: null, deductible: null, oopMax: null, specialistCopay: "",
  rxGeneric: "", rxPreferred: "", rxNonPreferred: "", rxSpecialty: "", exclusions: "", drugs: {},
};

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="flex min-h-11 w-fit items-center gap-2">
      <input type="checkbox" className="size-5 accent-teal" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function BirthdayFields({ legend, value, onChange }: { legend: string; value: Birthday | null; onChange: (b: Birthday | null) => void }) {
  const [month, setMonth] = useState(value?.month ?? 0);
  const [day, setDay] = useState(value?.day ?? 0);
  const update = (m: number, d: number) => {
    setMonth(m);
    setDay(d);
    onChange(m && d ? { month: m, day: d } : null);
  };
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex gap-2">
        <select aria-label="Month" className="field" value={month} onChange={(e) => update(Number(e.target.value), day)}>
          <option value={0}>Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select aria-label="Day" className="field w-28" value={day} onChange={(e) => update(month, Number(e.target.value))}>
          <option value={0}>Day</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
