"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/Notice";
import { useSession } from "@/components/SessionProvider";
import { messageOf, post } from "@/lib/post";
import type { NetworkMap, NetworkStatus, Plan, Provider } from "@/lib/types";

const NETWORK: Record<NetworkStatus, { text: string; className: string; order: number }> = {
  in: { text: "In network", className: "bg-ok-bg text-ok", order: 0 },
  unknown: { text: "Unknown", className: "bg-[#eceff1] text-ink", order: 1 },
  out: { text: "Not in network", className: "bg-no-bg text-no", order: 2 },
};

/** plans arrive in the order the Plans tab shows them. */
export function DoctorCheck({ plans }: { plans: Plan[] }) {
  const [{ household }] = useSession();
  const [type, setType] = useState<Provider["type"]>("Individual");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Provider[] | null>(null);
  const [picked, setPicked] = useState<Provider | null>(null);
  const [network, setNetwork] = useState<NetworkMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function search(e: FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return setError("Type at least 3 letters of the name.");
    setPicked(null);
    setNetwork(null);
    void run(async () => {
      const { providers } = await post<{ providers: Provider[] }>("/api/providers", { q, type, zip: household!.zip });
      setFound(providers);
    });
  }

  function check(p: Provider) {
    setPicked(p);
    setNetwork(null);
    void run(async () => {
      const r = await post<{ network: NetworkMap }>("/api/provider-coverage", { planIds: plans.map((x) => x.id), npis: [p.npi] });
      setNetwork(r.network);
    });
  }

  const rows =
    network && picked
      ? plans
          .map((plan) => ({ plan, status: network[plan.id]?.[picked.npi] ?? ("unknown" as const) }))
          .sort((a, b) => NETWORK[a.status].order - NETWORK[b.status].order)
      : [];
  const inNetwork = rows.filter((r) => r.status === "in").length;

  return (
    <div className="space-y-5">
      <form onSubmit={search} className="flex max-w-3xl flex-wrap items-end gap-3">
        <div>
          <label htmlFor="provider-type" className="label">
            Looking for
          </label>
          <select id="provider-type" className="field" value={type} onChange={(e) => setType(e.target.value as Provider["type"])}>
            <option value="Individual">A doctor</option>
            <option value="Facility">A hospital or clinic</option>
          </select>
        </div>
        <div className="min-w-56 flex-1">
          <label htmlFor="provider-name" className="label">
            Name
          </label>
          <input id="provider-name" className="field" autoComplete="off" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn" disabled={busy}>
          {busy ? "Checking…" : "Search"}
        </button>
      </form>

      {error && (
        <Notice tone="error" alert>
          {error}
        </Notice>
      )}

      <div aria-live="polite" className="space-y-5">
        {found && !picked && (
          <section aria-labelledby="matches">
            <h3 id="matches" className="text-lg font-bold">
              {found.length ? `Matches near ${household?.zip}` : "No matches"}
            </h3>
            {!found.length && <p className="mt-1">Check the spelling, or try only the last name.</p>}
            <ul className="mt-2 divide-y divide-line">
              {found.map((p) => (
                <li key={p.npi} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span>
                    <span className="font-semibold text-navy">{p.name}</span>
                    <span className="hint block">{p.detail}</span>
                  </span>
                  <button type="button" className="btn-quiet" onClick={() => check(p)} aria-label={`Check plans for ${p.name}`}>
                    Check plans
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {picked && network && (
          <section aria-labelledby="network">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="network" className="text-lg font-bold">
                {picked.name}: in network for {inNetwork} of {rows.length} plans
              </h3>
              <button type="button" className="link min-h-11 cursor-pointer" onClick={() => setPicked(null)}>
                Back to matches
              </button>
            </div>
            <table className="mt-2 w-full text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th scope="col" className="py-2 pr-4">Plan</th>
                  <th scope="col" className="py-2">Network status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ plan, status }) => (
                  <tr key={plan.id}>
                    <th scope="row" className="py-2 pr-4 font-semibold text-navy">
                      {plan.name}
                      <span className="hint block font-normal">
                        {plan.issuer} · {plan.metal} · {plan.type}
                      </span>
                    </th>
                    <td className="py-2">
                      <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${NETWORK[status].className}`}>{NETWORK[status].text}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
      <p className="hint">Network lists can be out of date. Call the doctor&apos;s office and the insurer before you enroll.</p>
    </div>
  );
}
