"use client";

import { useState, type FormEvent } from "react";
import { CONDITION_MAX, conditionProblem } from "@/lib/condition-text";
import { cmsDrugName, toDrug } from "@/lib/drugs";
import { messageOf, post } from "@/lib/post";
import type { ConditionResult, DrugOption } from "@/lib/types";
import { Notice } from "./Notice";
import { useSession } from "./SessionProvider";

const MAX_DRUGS = 12;

/** Condition lookup plus the editable medication list. All three tools use the same list. */
export function DrugPicker({ matchProducts = true }: { /** False where exact products don't matter, such as PDF checks. */ matchProducts?: boolean }) {
  const [session, setSession] = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<"condition" | "drug" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const { drugs, condition, aiConsent } = session;

  async function lookUp(items: { name: string; label: string }[]) {
    const found = await Promise.all(
      items.map(async ({ name: given, label }) => {
        const name = cmsDrugName(given);
        try {
          const { drugs } = await post<{ drugs: DrugOption[] }>("/api/drugs", { q: name });
          return toDrug(name, label, drugs);
        } catch (e) {
          // PDF checks go by name, so they still work when product lookup doesn't.
          if (matchProducts) throw e;
          return toDrug(name, label, []);
        }
      }),
    );
    setSession((s) => {
      const have = new Set(s.drugs.map((d) => d.id));
      return { ...s, drugs: [...s.drugs, ...found.filter((d) => !have.has(d.id))].slice(0, MAX_DRUGS), results: null };
    });
    return found;
  }

  async function run(kind: "condition" | "drug", task: () => Promise<string>) {
    setBusy(kind);
    setError(null);
    setStatus("");
    try {
      setStatus(await task());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  function suggest(e: FormEvent) {
    e.preventDefault();
    if (!aiConsent) return setError("Tick the box under your condition first, or add your medications by name.");
    const problem = conditionProblem(condition);
    if (problem) return setError(problem);
    void run("condition", async () => {
      const result = await post<ConditionResult>("/api/condition", { condition, consent: true });
      await lookUp(result.drugs.map((d) => ({ name: d.generic, label: [d.generic, d.brands.length && `(${d.brands.join(", ")})`].filter(Boolean).join(" ") })));
      return `Added ${result.drugs.length} common treatments. Remove any that don't apply to you.`;
    });
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const wanted = name.trim();
    if (wanted.length < 3) return setError("Type at least 3 letters of the drug name.");
    if (drugs.some((d) => d.id === cmsDrugName(wanted).toLowerCase())) return setError(`${wanted} is already on your list.`);
    if (drugs.length >= MAX_DRUGS) return setError(`Your list is full (${MAX_DRUGS} drugs). Remove one to add another.`);
    void run("drug", async () => {
      await lookUp([{ name: wanted, label: wanted }]);
      setName("");
      return `Added ${wanted}.`;
    });
  }

  const choose = (id: string, rxcui: string) =>
    setSession((s) => ({ ...s, results: null, drugs: s.drugs.map((d) => (d.id === id ? { ...d, rxcui: rxcui || null } : d)) }));
  const remove = (id: string) => setSession((s) => ({ ...s, results: null, drugs: s.drugs.filter((d) => d.id !== id) }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={suggest}>
          <label htmlFor="condition" className="label">
            Your condition
          </label>
          <div className="flex gap-2">
            <input
              id="condition"
              className="field"
              value={condition}
              maxLength={CONDITION_MAX}
              autoComplete="off"
              aria-describedby="condition-hint"
              onChange={(e) => setSession((s) => ({ ...s, condition: e.target.value }))}
            />
            <button className="btn shrink-0" disabled={busy !== null || condition.trim().length < 2}>
              {busy === "condition" ? "Looking…" : "List treatments"}
            </button>
          </div>
          <p id="condition-hint" className="hint mt-1">
            Just the name, like type 2 diabetes. Don&apos;t include anything personal.
          </p>
          <label className="mt-2 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-teal"
              checked={aiConsent}
              onChange={(e) => setSession((s) => ({ ...s, aiConsent: e.target.checked }))}
            />
            <span>
              I&apos;m 18 or older, and it&apos;s OK to send this condition to Google&apos;s AI (Gemini). Google may use it to improve its
              products, and its reviewers may read it. It isn&apos;t sent with your name or other answers. Skip this to add drugs by name.
            </span>
          </label>
        </form>
        <form onSubmit={add}>
          <label htmlFor="drug-name" className="label">
            Add a medication
          </label>
          <div className="flex gap-2">
            <input
              id="drug-name"
              className="field"
              value={name}
              maxLength={80}
              autoComplete="off"
              aria-describedby="drug-hint"
              onChange={(e) => setName(e.target.value)}
            />
            <button className="btn-quiet shrink-0" disabled={busy !== null}>
              {busy === "drug" ? "Adding…" : "Add"}
            </button>
          </div>
          <p id="drug-hint" className="hint mt-1">
            Brand or generic name, from your prescription label.
          </p>
        </form>
      </div>

      {error && (
        <Notice tone="warn" alert>
          {error}
        </Notice>
      )}
      <p role="status" className={status ? "font-medium text-ok" : "sr-only"}>
        {status}
      </p>

      {drugs.length > 0 && (
        <section aria-labelledby="drug-list">
          <h3 id="drug-list" className="text-lg font-bold">
            Your medication list
          </h3>
          <p className="hint">Common treatments – confirm with your doctor.</p>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {drugs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                <span className="min-w-48 flex-1 font-semibold text-navy">{d.label}</span>
                {matchProducts && d.options.length > 0 && (
                  <select
                    className="field max-w-full flex-[2] basis-72"
                    aria-label={`Exact product for ${d.name}`}
                    value={d.rxcui ?? ""}
                    onChange={(e) => choose(d.id, e.target.value)}
                  >
                    <option value="">Choose strength and form</option>
                    {d.options.map((o) => (
                      <option key={o.rxcui} value={o.rxcui}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
                {matchProducts && !d.options.length && <span className="hint flex-[2] basis-72">No match found. Coverage will show as unknown.</span>}
                <button type="button" className="link min-h-11 cursor-pointer px-1" onClick={() => remove(d.id)} aria-label={`Remove ${d.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {matchProducts && <p className="hint mt-2">Coverage can differ by strength and form. Pick the ones on your prescription labels.</p>}
        </section>
      )}
    </div>
  );
}
