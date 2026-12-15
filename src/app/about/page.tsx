import type { Metadata } from "next";
import { WEIGHTS } from "@/lib/score";

export const metadata: Metadata = { title: "About RxMatch" };

function External({ href, children }: { href: string; children: string }) {
  return (
    <a className="link" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export default function Page() {
  return (
    <div className="max-w-3xl space-y-10">
      <div>
        <h1 className="text-3xl font-bold">About RxMatch</h1>
        <p className="mt-3 text-lg">
          RxMatch helps you compare health plans by the treatments you need. It is an educational tool. It doesn&apos;t sell
          insurance, and plans can&apos;t pay to appear or rank higher.
        </p>
      </div>

      <section aria-labelledby="sources">
        <h2 id="sources" className="text-2xl font-bold">
          Where the information comes from
        </h2>
        <dl className="mt-4 space-y-4">
          <Item term="Marketplace plans, prices, doctors and drug coverage">
            The <External href="https://developer.cms.gov/marketplace-api/">CMS Marketplace API</External>, the federal
            government&apos;s data for HealthCare.gov plans. Lookups are kept for up to 24 hours.
          </Item>
          <Item term="Work and family plans">
            The PDFs you add and the details you type. Values read from a PDF can be wrong, so every one can be edited.
          </Item>
          <Item term="Treatment suggestions">
            An AI model (Gemini, by Google) lists drugs commonly used for a condition. It can be wrong or miss drugs, and it is never
            asked whether a plan covers them.
          </Item>
          <Item term="Demo data">
            When the yellow &ldquo;DEMO DATA&rdquo; banner is showing, Marketplace plans, prices and doctors are invented samples.
          </Item>
        </dl>
      </section>

      <section aria-labelledby="score">
        <h2 id="score" className="text-2xl font-bold">
          How the Access Score works
        </h2>
        <p className="mt-3">Each Marketplace plan gets a score from 0 to 100, made of three parts:</p>
        <table className="mt-4 w-full text-left">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th scope="col" className="py-2 pr-4">Part</th>
              <th scope="col" className="py-2 pr-4">Weight</th>
              <th scope="col" className="py-2">How it is worked out</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line align-top">
            <Row part="Treatments covered" weight={WEIGHTS.coverage}>Share of your drugs the plan covers</Row>
            <Row part="No prior authorization or step therapy" weight={WEIGHTS.noFight}>Share of covered drugs with neither rule</Row>
            <Row part="Yearly cost" weight={WEIGHTS.cost}>
              The lowest worst-case cost in your results, divided by this plan&apos;s. Worst case is 12 premiums plus the
              out-of-pocket maximum.
            </Row>
          </tbody>
        </table>
        <p className="mt-4">
          Anything unknown is left out, not counted against the plan. If a whole part is unknown, the other parts are scaled up to
          100 and the score is labeled &ldquo;Partial.&rdquo;
        </p>
      </section>

      <section aria-labelledby="limits">
        <h2 id="limits" className="text-2xl font-bold">
          What it can&apos;t tell you
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            <strong>Prior authorization, step therapy, quantity limits and drug tiers are not in the Marketplace API.</strong> With
            live data they show as Unknown. Each plan links to its own drug list, where you can look them up and record what you find.
          </li>
          <li>Unknown does not mean &ldquo;not covered.&rdquo;</li>
          <li>Drug lists and doctor networks change during the year. Confirm with the insurer before you enroll.</li>
          <li>States that run their own marketplace aren&apos;t included. We link to the official site instead.</li>
          <li>
            Scanned PDFs can&apos;t be read, and unusual layouts may be misread. If a drug isn&apos;t found in a PDF, it may still be
            covered.
          </li>
          <li>Second Plan Check uses simplified math. Plans differ in how they work together, and only they can confirm it.</li>
        </ul>
      </section>

      <section aria-labelledby="privacy">
        <h2 id="privacy" className="text-2xl font-bold">
          Your privacy
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>There are no accounts and no database. What you enter stays in this browser tab and is gone when you refresh or close it.</li>
          <li>PDFs are read on your device. They are never uploaded.</li>
          <li>
            To find plans, our server sends your ZIP code, ages, income, tobacco use and doctor searches to CMS. Drug names you add
            are looked up with CMS too. Your name is never asked for. Recent results stay in our server&apos;s memory for up to 24
            hours.
          </li>
          <li>
            If you tick the box to use treatment suggestions, the condition you type is sent to Google&apos;s Gemini API on its free
            tier. Google may use it to improve its products, and human reviewers may read it. We send only the condition, not your
            name, location or other answers. You can skip this and add drugs by name.
          </li>
          <li>We don&apos;t log conditions, medications or files.</li>
        </ul>
      </section>
    </div>
  );
}

function Item({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-bold text-navy">{term}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function Row({ part, weight, children }: { part: string; weight: number; children: React.ReactNode }) {
  return (
    <tr>
      <th scope="row" className="py-3 pr-4 font-semibold text-navy">{part}</th>
      <td className="py-3 pr-4">{weight}%</td>
      <td className="py-3">{children}</td>
    </tr>
  );
}
