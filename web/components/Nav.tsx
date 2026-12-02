"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  ["/command-center", "Command Center"],
  ["/laporan", "Laporan Audit"],
  ["/studi-kasus", "Studi Kasus"],
];

export default function Nav() {
  const path = usePathname();
  return (
    <header className="no-print flex flex-wrap items-center gap-4 pb-6">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-tinta text-xs text-white">S3</span>
        scope3
      </Link>
      <nav className="flex gap-1 rounded-full bg-kartu p-1 text-sm">
        {MENU.map(([href, label]) => (
          <Link key={href} href={href} className={`rounded-full px-4 py-1.5 ${path.startsWith(href) ? "bg-white font-medium text-aksen" : "text-neutral-500 hover:text-tinta"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <span className="ml-auto rounded-full bg-kartu px-3 py-1.5 text-xs text-neutral-500">Demo · data fiktif</span>
    </header>
  );
}
