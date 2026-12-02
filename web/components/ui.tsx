import type { ReactNode } from "react";

export const fmt = (n: number | string | null | undefined, d = 2) =>
  n == null ? "-" : Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const periodeLabel = (p: string) => `${BULAN[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;

export type StatusKey = "A" | "B" | "C" | "flagged" | "processing" | "belum" | "error";

const GAYA: Record<StatusKey, [string, string]> = {
  A: ["Grade A", "bg-emerald-600 text-white"],
  B: ["Grade B", "bg-amber-400 text-amber-950"],
  C: ["Grade C", "bg-orange-600 text-white"],
  flagged: ["Perlu revisi", "bg-rose-600 text-white"],
  processing: ["Diproses", "bg-sky-600 text-white"],
  error: ["Gagal", "bg-slate-700 text-white"],
  belum: ["Belum kirim", "bg-slate-200 text-slate-600"],
};

export function statusKey(status?: string | null, grade?: string | null): StatusKey {
  if (!status) return "belum";
  if (status === "graded" && grade) return grade as StatusKey;
  if (status === "flagged") return "flagged";
  if (status === "error") return "error";
  return "processing";
}

export function Lencana({ k }: { k: StatusKey }) {
  const [label, cls] = GAYA[k];
  return <span data-status={k} className={`inline-block rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}>{label}</span>;
}

export function Kartu({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-slate-200 bg-white p-5 ${className}`}>{children}</section>;
}

export function Judul({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-emerald-950">{children}</h1>
      {sub && <p className="mt-1 max-w-3xl text-sm text-slate-600">{sub}</p>}
    </div>
  );
}
