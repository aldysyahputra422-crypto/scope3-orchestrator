import type { ReactNode } from "react";

export const fmt = (n: number | string | null | undefined, d = 2) =>
  n == null ? "-" : Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const periodeLabel = (p: string) => `${BULAN[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;

export type StatusKey = "A" | "B" | "C" | "flagged" | "processing" | "belum" | "error";

const GAYA: Record<StatusKey, [string, string]> = {
  A: ["Grade A", "bg-tinta text-white"],
  B: ["Grade B", "bg-aksen-muda text-tinta"],
  C: ["Grade C", "bg-aksen text-white"],
  flagged: ["Perlu revisi", "bg-rose-300 text-rose-950"],
  processing: ["Diproses", "bg-aksen-pucat text-tinta"],
  error: ["Gagal", "bg-neutral-500 text-white"],
  belum: ["Belum kirim", "bg-sel text-neutral-500"],
};

/** Warna sel heatmap peta kepatuhan. */
export const WARNA_SEL: Record<StatusKey, string> = {
  A: "bg-tinta", B: "bg-aksen-muda", C: "bg-aksen", flagged: "bg-rose-300", processing: "bg-aksen-pucat", error: "bg-neutral-500", belum: "bg-sel",
};
export const labelStatus = (k: StatusKey) => GAYA[k][0];

export function statusKey(status?: string | null, grade?: string | null): StatusKey {
  if (!status) return "belum";
  if (status === "graded" && grade) return grade as StatusKey;
  if (status === "flagged") return "flagged";
  if (status === "error") return "error";
  return "processing";
}

export function Lencana({ k }: { k: StatusKey }) {
  const [label, cls] = GAYA[k];
  return <span data-status={k} className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cls}`}>{label}</span>;
}

export function Kartu({ children, className = "", gelap = false }: { children: ReactNode; className?: string; gelap?: boolean }) {
  return <section className={`rounded-3xl p-5 ${gelap ? "bg-tinta text-white" : "bg-kartu"} ${className}`}>{children}</section>;
}

export function Pil({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-block rounded-full bg-white px-2.5 py-1 text-xs text-neutral-500 ${className}`}>{children}</span>;
}

export function Judul({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="text-3xl font-medium tracking-tight">{children}</h1>
      {sub && <p className="mt-2 max-w-3xl text-sm text-neutral-500">{sub}</p>}
    </div>
  );
}
