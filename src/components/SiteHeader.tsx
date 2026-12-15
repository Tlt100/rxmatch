import Link from "next/link";

const links = [
  { href: "/marketplace", label: "Buy my own" },
  { href: "/work", label: "Work plans" },
  { href: "/second-plan", label: "Second plan" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
        <Link href="/" className="text-xl font-bold text-navy">
          Rx<span className="text-teal">Match</span>
        </Link>
        <nav aria-label="Main">
          <ul className="-mx-1.5 flex flex-wrap sm:-mx-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center px-1.5 text-sm font-medium text-navy hover:text-teal sm:px-2 sm:text-base">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
