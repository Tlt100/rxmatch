import { Notice } from "@/components/Notice";
import { combineDrug, costs, isEligible, payOrder, verdict, type CobInput, type Combined } from "@/lib/cob";
import { money, yesNo } from "@/lib/format";
import type { Drug, DrugRule } from "@/lib/types";

const COMBINED: Record<Combined, { text: string; className: string }> = {
  covered_primary: { text: "Covered by primary", className: "bg-ok-bg text-ok" },
  gap_filled: { text: "Gap filled by secondary", className: "bg-ok-bg text-ok" },
  covered_undecided: { text: "Covered by at least one", className: "bg-ok-bg text-ok" },
  not_covered: { text: "Still not covered", className: "bg-no-bg text-no" },
  unknown: { text: "Unknown", className: "bg-[#eceff1] text-ink" },
};

const describe = (r: DrugRule) =>
  r.covered !== "yes"
    ? { yes: "Covered", no: "Not covered", unknown: "Unknown" }[r.covered]
    : `Covered${r.priorAuth === "yes" ? ", needs prior authorization" : ""}${r.stepTherapy === "yes" ? ", step therapy" : ""}`;

export function Verdict({ input, drugs }: { input: CobInput; drugs: Drug[] }) {
  const order = payOrder(input);
  const results = drugs.map((d) => ({ drug: d, result: combineDrug(d.id, input, order.primary) }));
  const answer = verdict(input, results.map((r) => r.result));

  if (!isEligible(input))
    return (
      <Notice tone="warn">
        <p className="text-2xl font-bold">{answer.title}</p>
        <p className="mt-2">{answer.reasons[0]}</p>
        <p className="mt-2">
          <a className="link" href="https://www.healthcare.gov/young-adults/children-under-26/" target="_blank" rel="noreferrer">
            Read the age 26 rule on HealthCare.gov
          </a>
        </p>
      </Notice>
    );

  const range = costs(input);
  const { current, joining } = input;
  const premium = (current.monthlyPremium ?? 0) * 12;
  // Columns follow pay order once it is known.
  const flipped = order.primary === "joining";
  const columns = order.primary === "undecided" ? ["Current plan", "Family plan"] : ["Primary", "Secondary"];

  return (
    <div className="space-y-8">
      <Notice>
        <p className="text-2xl font-bold">{answer.title}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {answer.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="hint mt-3">This is an estimate from the numbers you entered, not a guarantee. Confirm with both plans.</p>
      </Notice>

      <section aria-labelledby="order">
        <h3 id="order" className="text-xl font-bold">
          Who pays first
        </h3>
        {order.primary === "undecided" ? (
          <p className="mt-2 font-semibold text-navy">Not decided here</p>
        ) : (
          <dl className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="hint">Primary</dt>
              <dd className="font-bold text-navy">{(flipped ? joining : current).name || "Unnamed plan"}</dd>
            </div>
            <div>
              <dt className="hint">Secondary</dt>
              <dd className="font-bold text-navy">{(flipped ? current : joining).name || "Unnamed plan"}</dd>
            </div>
          </dl>
        )}
        <p className="mt-2 max-w-3xl">
          {order.reason}{" "}
          {input.medicare && (
            <a className="link" href="https://www.medicare.gov/health-drug-plans/coordination/who-pays-first" target="_blank" rel="noreferrer">
              See Medicare&apos;s &ldquo;Who pays first&rdquo; page
            </a>
          )}
        </p>
      </section>

      <section aria-labelledby="drugs">
        <h3 id="drugs" className="text-xl font-bold">
          Your drugs under both plans
        </h3>
        {results.length ? (
          <div className="mt-2 overflow-x-auto" tabIndex={0} role="group" aria-label="Drug results">
            <table className="w-full min-w-[36rem] text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  {["Drug", ...columns, "Combined"].map((c) => (
                    <th key={c} scope="col" className="py-2 pr-4">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {results.map(({ drug, result }) => (
                  <tr key={drug.id}>
                    <th scope="row" className="py-2 pr-4 font-semibold text-navy">{drug.name}</th>
                    <td className="py-2 pr-4">{describe(flipped ? result.joining : result.current)}</td>
                    <td className="py-2 pr-4">{describe(flipped ? result.current : result.joining)}</td>
                    <td className="py-2">
                      <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${COMBINED[result.combined].className}`}>{COMBINED[result.combined].text}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2">Add medications above to check for gaps.</p>
        )}
      </section>

      <section aria-labelledby="costs">
        <h3 id="costs" className="text-xl font-bold">
          Estimated cost for the year
        </h3>
        {range ? (
          <>
            <div className="mt-2 overflow-x-auto" tabIndex={0} role="group" aria-label="Yearly cost">
              <table className="w-full min-w-[34rem] text-left">
                <thead>
                  <tr className="border-b border-line text-sm text-muted">
                    <td />
                    <th scope="col" className="py-2 pr-4">Current plan only</th>
                    <th scope="col" className="py-2 pr-4">Both, best case</th>
                    <th scope="col" className="py-2">Both, worst case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <CostRow label="Current plan premiums" values={current.monthlyPremium === null ? null : [premium, premium, premium]} />
                  <CostRow label="Added premium and surcharge" values={[0, range.extra, range.extra]} />
                  <CostRow label="Your share of bills" values={[range.currentOnly, range.left.best, range.left.worst]} />
                  <CostRow
                    strong
                    label="Total"
                    values={[premium + range.currentOnly, premium + range.extra + range.left.best, premium + range.extra + range.left.worst]}
                  />
                </tbody>
              </table>
            </div>
            <p className="hint mt-2 max-w-3xl">
              Best case: the second plan pays toward everything the first one leaves. Worst case: the plan uses
              &ldquo;non-duplication,&rdquo; so it only pays up to what it would have paid as primary. Ask the plan which it uses.
              What you pay for drugs a plan doesn&apos;t cover is not included.
            </p>
          </>
        ) : (
          <p className="mt-2">
            Enter both plans&apos; deductible and out-of-pocket max, the added premium, and your yearly bills to see this.
          </p>
        )}
      </section>

      <section aria-labelledby="notes" className="rounded-lg bg-mist p-5">
        <h3 id="notes" className="text-lg font-bold">
          Before you add a second plan
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {input.relationship === "spouse" && input.hasEmployerOffer && (
            <li className="font-semibold text-navy">
              Some employers exclude or surcharge spouses who can get coverage at their own job. Ask your spouse&apos;s HR team.
            </li>
          )}
          {current.source === "marketplace" && (
            <li className="font-semibold text-navy">
              An offer of job-based coverage, including through a family member, can affect your Marketplace tax credit.{" "}
              <a className="link" href="https://www.healthcare.gov/have-job-based-coverage/" target="_blank" rel="noreferrer">
                Read more on HealthCare.gov
              </a>
            </li>
          )}
          <li>You can usually be added only at open enrollment or soon after a life event, such as marriage or losing coverage.</li>
          <li>The second plan may need its own prior authorization, even if the first plan already approved the drug.</li>
          <li>Tell both insurers about the other coverage, or claims can be delayed or denied.</li>
          <li>If you put money in a health savings account (HSA), ask first. Other coverage can make you ineligible to contribute.</li>
        </ul>
      </section>
    </div>
  );
}

function CostRow({ label, values, strong }: { label: string; values: [number, number, number] | null; strong?: boolean }) {
  return (
    <tr className={strong ? "font-bold text-navy" : undefined}>
      <th scope="row" className={`py-2 pr-4 ${strong ? "" : "font-normal"}`}>{label}</th>
      {values ? (
        values.map((v, i) => (
          <td key={i} className="py-2 pr-4">
            {money(v)}
          </td>
        ))
      ) : (
        <td colSpan={3} className="py-2 text-muted">
          {yesNo("unknown")}, left out of every total
        </td>
      )}
    </tr>
  );
}
