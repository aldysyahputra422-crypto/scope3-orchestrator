import Link from "next/link";

const MENU = [
  ["/command-center", "Command Center"],
  ["/laporan", "Laporan Audit"],
  ["/studi-kasus", "Studi Kasus"],
];

export default function Nav() {
  return (
    <header className="no-print border-b border-emerald-900/10 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link href="/" className="font-semibold tracking-tight text-emerald-900">
          Scope 3 Orchestrator
        </Link>
        <nav className="flex gap-5 text-sm text-slate-600">
          {MENU.map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-emerald-800">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
