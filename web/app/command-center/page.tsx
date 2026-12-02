import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import { Kartu, Pil, WARNA_SEL, fmt, labelStatus, periodeLabel, statusKey } from "@/components/ui";
import { PERIODE_DEMO } from "@/lib/demo/data";
import { ASUMSI, KATEGORI } from "@/lib/engine";
import { aktivitas, benchmarkTerakhir, daftarPeriode, kepatuhan, matriks, ringkasan, tindakan } from "@/lib/queries";
import { PEMBELI } from "@/lib/site";
import { hitungRingkasan } from "@/lib/summary";

export const dynamic = "force-dynamic";

const jam = (d: Date) => new Date(d).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const JENIS: Record<string, string> = { revisi: "Permintaan revisi", playbook: "Decarbonization Playbook", sertifikat: "Green Vendor Certificate" };

export default async function CommandCenter({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const semua = await daftarPeriode();
  const periode = sp.periode && semua.includes(sp.periode) ? sp.periode : semua.includes(PERIODE_DEMO) ? PERIODE_DEMO : semua[semua.length - 1] ?? PERIODE_DEMO;
  const [baris, sel, ring, akt, tin, bench] = await Promise.all([kepatuhan(periode), matriks(), ringkasan(), aktivitas(), tindakan(), benchmarkTerakhir()]);
  const r = hitungRingkasan(baris, ring.diproses);
  const cari = (kode: string, p: string) => sel.find((s) => s.kode === kode && s.periode === p);

  const pct = (n: number) => (r.totalVendor ? Math.round((n / r.totalVendor) * 100) : 0);
  const sebaran: [string, number, string][] = [
    ["Grade A", r.perGrade.A, "bg-tinta"],
    ["Grade B", r.perGrade.B, "bg-aksen-muda"],
    ["Grade C", r.perGrade.C, "bg-aksen"],
    ["Perlu revisi", r.flagged, "bg-rose-300"],
    ["Belum kirim", r.belum, "bg-sel"],
  ];
  const ikon = (t: string) => <span className="grid h-7 w-7 place-items-center rounded-lg bg-tinta text-[10px] font-semibold text-white">{t}</span>;

  return (
    <div>
      <AutoRefresh />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-medium tracking-tight">Overview</h1>
        <Pil>{PEMBELI.nama} · {periodeLabel(periode)} · diperbarui tiap 3 detik</Pil>
        <div className="ml-auto flex gap-1 rounded-full bg-kartu p-1 text-sm">
          {semua.map((p) => (
            <Link key={p} href={`/command-center?periode=${p}`} className={`rounded-full px-3 py-1 ${p === periode ? "bg-white font-medium text-aksen" : "text-neutral-500"}`}>
              {periodeLabel(p)}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <section className="kartu-hero flex min-h-40 flex-col justify-end rounded-3xl p-5 text-white">
              <div className="mb-auto self-end rounded-full bg-white/20 px-2 py-0.5 text-[11px]">t CO2e</div>
              <div className="text-sm text-white/80">Scope 3 teraudit</div>
              <div className="mt-1 text-4xl font-semibold tabular-nums" data-testid="total-scope3">{fmt(r.totalScope3, 1)}</div>
              <div className="mt-1 text-xs text-white/70">Kategori 1: {fmt(r.scope3Kategori1, 1)} · transportasi hulu: {fmt(r.scope3Transport, 1)}</div>
            </section>
            <Kartu className="flex min-h-40 flex-col justify-end">
              <div className="mb-auto">{ikon("PM")}</div>
              <div className="text-sm text-neutral-500">Pemasok teraudit</div>
              <div className="mt-1 text-4xl font-semibold tabular-nums" data-testid="teraudit">{r.teraudit} / {r.totalVendor}</div>
              <div className="mt-1 text-xs text-neutral-500">A: {r.perGrade.A} · B: {r.perGrade.B} · C: {r.perGrade.C}</div>
            </Kartu>
            <Kartu className="flex min-h-40 flex-col justify-end">
              <div className="mb-auto">{ikon("!")}</div>
              <div className="text-sm text-neutral-500">Perlu tindak lanjut</div>
              <div className="mt-1 text-4xl font-semibold tabular-nums">{r.flagged + r.belum}</div>
              <div className="mt-1 text-xs text-neutral-500">Perlu revisi: {r.flagged} · belum kirim: {r.belum}</div>
            </Kartu>
            <Kartu className="flex min-h-40 flex-col justify-end">
              <div className="mb-auto">{ikon("JAM")}</div>
              <div className="text-sm text-neutral-500">Jam admin dihemat</div>
              <div className="mt-1 text-4xl font-semibold tabular-nums">{fmt(r.jamDihemat, 1)}</div>
              <div className="mt-1 text-xs text-neutral-500">{ring.diproses} kiriman × {ASUMSI.menitManualPerKiriman} menit (asumsi)</div>
            </Kartu>
          </div>

          <Kartu>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-medium">Peta kepatuhan pemasok</h2>
              <div className="flex flex-wrap gap-3 text-xs text-neutral-500">
                {(["A", "B", "C", "flagged", "belum"] as const).map((k) => (
                  <span key={k} className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${WARNA_SEL[k]}`} />{labelStatus(k)}</span>
                ))}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm" data-testid="peta">
                <thead className="text-left text-xs text-neutral-500">
                  <tr>
                    <th className="pb-2 font-normal">Pemasok</th>
                    {semua.map((p) => <th key={p} className="px-1 pb-2 text-center font-normal">{periodeLabel(p)}</th>)}
                    <th className="pb-2 text-right font-normal">Intensitas</th>
                    <th className="pb-2 text-right font-normal">Scope 3 pembeli</th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((b) => (
                    <tr key={b.kode} data-vendor={b.kode}>
                      <td className="py-1.5 pr-3">
                        <div className="font-medium">{b.nama}</div>
                        <div className="text-xs text-neutral-500">{b.kode} · {KATEGORI[b.kategori]?.label} · {b.kota}</div>
                      </td>
                      {semua.map((p) => {
                        const s = cari(b.kode, p);
                        const k = statusKey(s?.status, s?.grade);
                        return (
                          <td key={p} className="px-1 py-1.5">
                            <div data-status={k} title={`${periodeLabel(p)}: ${labelStatus(k)}`} className={`mx-auto h-9 w-full min-w-14 rounded-xl ${WARNA_SEL[k]} ${p === periode ? "ring-2 ring-white" : ""}`} />
                          </td>
                        );
                      })}
                      <td className="text-right tabular-nums">{b.status === "graded" ? fmt(b.intensitas, 3) : "-"}</td>
                      <td className="text-right tabular-nums">
                        {b.status === "graded" ? `${fmt(b.total_scope3_pembeli, 1)} t` : "-"}
                        {b.nomor_seri && <div><a className="text-xs text-aksen underline" href={`/api/certificates/${b.nomor_seri}`} target="_blank">{b.nomor_seri}</a></div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-neutral-500">Intensitas dalam t CO2e per ton produk (Scope 1 + Scope 2 pemasok).</p>
          </Kartu>

          <Kartu>
            <h2 className="text-lg font-medium">Aktivitas pipeline</h2>
            <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm md:grid-cols-2" data-testid="aktivitas">
              {akt.length === 0 && <li className="text-neutral-500">Belum ada kiriman langsung.</li>}
              {akt.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-aksen" />
                  <div>
                    <div>{e.langkah}{e.detail && <span className="text-neutral-500"> · {e.detail}</span>}</div>
                    <div className="text-xs text-neutral-500">{jam(e.created_at)} · {e.kode}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Kartu>
        </div>

        <div className="space-y-4">
          <Kartu>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-medium">Sebaran status</h2>
              <span className="text-xl font-semibold tabular-nums">{pct(r.teraudit)}%</span>
            </div>
            <div className="mt-4 flex gap-1.5">
              {sebaran.filter(([, n]) => n > 0).map(([label, n, cls]) => (
                <div key={label} style={{ flexGrow: n }} className="min-w-10 basis-0">
                  <div className="mb-1 text-xs font-semibold tabular-nums">{pct(n)}%</div>
                  <div className={`h-11 rounded-xl ${cls}`} title={`${label}: ${n}`} />
                  <div className="mt-1 truncate text-[11px] text-neutral-500">{label}</div>
                </div>
              ))}
            </div>
          </Kartu>

          <Kartu gelap>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium">Tindakan pengadaan</h2>
              <span className="rounded-full bg-aksen px-2 py-0.5 text-xs">{tin.length}</span>
            </div>
            <ul className="mt-4 space-y-3 text-sm" data-testid="tindakan">
              {tin.map((t) => (
                <li key={t.id} className="flex items-start justify-between gap-3">
                  <div>
                    <div>{JENIS[t.jenis]}</div>
                    <div className="text-xs text-white/50">{t.nama}{t.nomor_seri ? ` · ${t.nomor_seri}` : ""}</div>
                    <div className="text-xs text-white/50">{jam(t.created_at)} · {t.email_terkirim ? "email terkirim" : "email tidak dikirim"}</div>
                  </div>
                  <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full ${t.email_terkirim ? "bg-aksen" : "bg-white/20"}`} />
                </li>
              ))}
            </ul>
          </Kartu>

          <Kartu>
            <h2 className="text-lg font-medium">Pembanding grid global</h2>
            {bench?.ukLive || bench?.emberIndonesia ? (
              <ul className="mt-2 space-y-1 text-sm">
                {bench.emberIndonesia && <li>Indonesia {bench.emberIndonesia.tahun} (Ember): {fmt(bench.emberIndonesia.gPerKwh, 0)} g CO2/kWh</li>}
                {bench.ukLive && <li>Inggris Raya saat audit terakhir (Carbon Intensity API): {fmt(bench.ukLive.gPerKwh, 0)} g CO2/kWh</li>}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-neutral-500">Muncul setelah kiriman langsung pertama diproses.</p>
            )}
            <p className="mt-2 text-xs text-neutral-500">Hanya pembanding. Perhitungan memakai faktor grid ESDM per wilayah.</p>
          </Kartu>
        </div>
      </div>
    </div>
  );
}
