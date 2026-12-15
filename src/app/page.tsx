import Link from "next/link";

const modes = [
  {
    href: "/marketplace",
    title: "Buying my own plan",
    text: "Compare Marketplace plans in your ZIP code against your medications and doctors.",
  },
  {
    href: "/work",
    title: "Choosing my work plan",
    text: "Put 2 to 4 employer plan PDFs side by side and check your drug list.",
  },
  {
    href: "/second-plan",
    title: "Second Plan Check",
    text: "See if joining a spouse's or parent's plan would fill gaps and be worth the cost.",
  },
];

export default function Home() {
  return (
    <>
      <section className="max-w-3xl">
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Find a plan that covers your treatment without a fight</h1>
        <p className="mt-4 text-lg">
          Start with your condition and medications. RxMatch shows which plans cover them, where you may need insurer approval
          first, and what each plan could cost you.
        </p>
      </section>
      <section aria-labelledby="start" className="mt-10">
        <h2 id="start" className="text-2xl font-bold">
          What are you deciding?
        </h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {modes.map((m) => (
            <li key={m.href}>
              <Link
                href={m.href}
                className="flex h-full flex-col rounded-lg border-2 border-line p-6 hover:border-teal hover:bg-mist"
              >
                <span className="text-xl font-bold text-navy">{m.title}</span>
                <span className="mt-2 flex-1">{m.text}</span>
                <span className="mt-5 font-semibold text-teal">Start</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="terms" className="mt-12 rounded-lg bg-mist p-6">
        <h2 id="terms" className="text-xl font-bold">
          Two rules that can delay treatment
        </h2>
        <dl className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <dt className="font-bold text-navy">Prior authorization</dt>
            <dd className="mt-1">Your insurer must approve a drug before it will pay for it.</dd>
          </div>
          <div>
            <dt className="font-bold text-navy">Step therapy</dt>
            <dd className="mt-1">You must try one or more other drugs first, before the plan covers the one prescribed.</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
