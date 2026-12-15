"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Notice } from "@/components/Notice";
import { parseMoney } from "@/lib/format";
import { messageOf, post } from "@/lib/post";
import type { County, Exchange, Household } from "@/lib/types";

type Person = { age: string; tobacco: boolean };

export function HouseholdForm({ initial, onDone }: { initial: Household | null; onDone: (h: Household) => void }) {
  const [zip, setZip] = useState(initial?.zip ?? "");
  const [counties, setCounties] = useState<County[]>(initial ? [initial.county] : []);
  const [fips, setFips] = useState(initial?.county.fips ?? "");
  const [people, setPeople] = useState<Person[]>(
    initial?.people.map((p) => ({ age: String(p.age), tobacco: p.tobacco })) ?? [{ age: "", tobacco: false }],
  );
  const [income, setIncome] = useState(initial ? String(initial.income) : "");
  const [size, setSize] = useState(initial ? String(initial.householdSize) : "1");
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (i: number, change: Partial<Person>) => setPeople((all) => all.map((p, j) => (i === j ? { ...p, ...change } : p)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setExchange(null);
    const ages = people.map((p) => (/^\d{1,3}$/.test(p.age.trim()) ? Number(p.age) : NaN));
    const dollars = parseMoney(income);
    const householdSize = Number(size);
    if (!/^\d{5}$/.test(zip)) return setError("Enter a 5-digit ZIP code.");
    if (ages.some((a) => Number.isNaN(a) || a > 120)) return setError("Enter an age in years for each person.");
    if (dollars === null) return setError("Enter your yearly household income as a number, like 52000.");
    if (!Number.isInteger(householdSize) || householdSize < people.length || householdSize > 15)
      return setError("Household size must be at least the number of people who need coverage, and no more than 15.");

    setBusy(true);
    try {
      let list = counties;
      if (!list.length) {
        const found = await post<{ counties: County[]; exchange: Exchange | null }>("/api/counties", { zip });
        if (found.exchange) return setExchange(found.exchange);
        list = found.counties;
        setCounties(list);
        if (list.length > 1) return setError("That ZIP code covers more than one county. Choose yours, then continue.");
      }
      const county = list.length === 1 ? list[0] : list.find((c) => c.fips === fips);
      if (!county) return setError("Choose your county.");
      onDone({ zip, county, income: dollars, householdSize, people: people.map((p, i) => ({ age: ages[i], tobacco: p.tobacco })) });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="zip" className="label">
            ZIP code
          </label>
          <input
            id="zip"
            className="field"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={zip}
            onChange={(e) => {
              setZip(e.target.value.trim());
              setCounties([]);
              setFips("");
              setExchange(null);
            }}
          />
        </div>
        {counties.length > 1 && (
          <div>
            <label htmlFor="county" className="label">
              County
            </label>
            <select id="county" className="field" value={fips} onChange={(e) => setFips(e.target.value)}>
              <option value="">Choose your county</option>
              {counties.map((c) => (
                <option key={c.fips} value={c.fips}>
                  {c.name}, {c.state}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <fieldset>
        <legend className="label">Who needs coverage?</legend>
        <ul className="space-y-3">
          {people.map((p, i) => (
            <li key={i} className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2">
                Age
                <input className="field w-20" inputMode="numeric" maxLength={3} value={p.age} onChange={(e) => update(i, { age: e.target.value })} />
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5 accent-teal" checked={p.tobacco} onChange={(e) => update(i, { tobacco: e.target.checked })} />
                Uses tobacco
              </label>
              {people.length > 1 && (
                <button type="button" className="link min-h-11 cursor-pointer" aria-label={`Remove person ${i + 1}`} onClick={() => setPeople((a) => a.filter((_, j) => j !== i))}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        {people.length < 10 && (
          <button
            type="button"
            className="btn-quiet mt-3"
            onClick={() => {
              setPeople((a) => [...a, { age: "", tobacco: false }]);
              setSize((s) => String(Math.max(Number(s) || 1, people.length + 1)));
            }}
          >
            Add a person
          </button>
        )}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="income" className="label">
            Yearly household income
          </label>
          <input id="income" className="field" inputMode="decimal" autoComplete="off" aria-describedby="income-hint" value={income} onChange={(e) => setIncome(e.target.value)} />
          <p id="income-hint" className="hint mt-1">
            Before taxes. Used to estimate your tax credit.
          </p>
        </div>
        <div>
          <label htmlFor="size" className="label">
            Household size
          </label>
          <input id="size" className="field" inputMode="numeric" maxLength={2} aria-describedby="size-hint" value={size} onChange={(e) => setSize(e.target.value)} />
          <p id="size-hint" className="hint mt-1">
            Everyone on your tax return, even if they don&apos;t need coverage.
          </p>
        </div>
      </div>

      {exchange && <ExchangeNotice exchange={exchange} />}
      {error && (
        <Notice tone="error" alert>
          {error}
        </Notice>
      )}
      <button className="btn" disabled={busy}>
        {busy ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}

export function ExchangeNotice({ exchange }: { exchange: Exchange }) {
  return (
    <Notice alert>
      <p className="font-semibold">Your state runs its own marketplace, so live plan data isn&apos;t available here yet.</p>
      <p className="mt-2">
        See real plans at{" "}
        <a className="link" href={exchange.url} target="_blank" rel="noreferrer">
          {exchange.name}
        </a>
        . You can still upload plan PDFs from there in our{" "}
        <Link className="link" href="/work">
          plan comparison
        </Link>
        .
      </p>
    </Notice>
  );
}
