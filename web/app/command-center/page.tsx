import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import { Judul, Kartu, Lencana, fmt, periodeLabel, statusKey } from "@/components/ui";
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

  return (
    <div>
      <AutoRefresh />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Judul sub={`${PEMBELI.nama} · periode ${periodeLabel(periode)} · diperbarui otomatis tiap 3 detik`}>Executive ESG Command Center</Judul>
        <div className="mb-6 flex gap-1 text-sm">
          {semua.map((p) => (
            <Link key={p} href={`/command-center?periode=${p}`} className={`rounded px-2.5 py-1 ${p === periode ? "bg-emerald-700 text-white" : "border border-slate-300 bg-white"}`}>
              {periodeLabel(p)}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Kartu>
          <div className="text-sm text-slate-500">Scope 3 teraudit</div>
          <div className="mt-1 text-3xl font-semibold" data-testid="total-scope3">{fmt(r.totalScope3, 1)}</div>
          <div className="text-sm text-slate-600">t CO2e · kategori 1: {fmt(r.scope3Kategori1, 1)} · transportasi hulu: {fmt(r.scope3Transport, 1)}</div>
        </Kartu>
        <Kartu>
          <div className="text-sm text-slate-500">Pemasok teraudit</div>
          <div className="mt-1 text-3xl font-semibold" data-testid="teraudit">{r.teraudit} / {r.totalVendor}</div>
          <div className="text-sm text-slate-600">A: {r.perGrade.A} · B: {r.perGrade.B} · C: {r.perGrade.C}</div>
        </Kartu>
        <Kartu>
          <div className="text-sm text-slate-500">Perlu tindak lanjut</div>
          <div className="mt-1 text-3xl font-semibold">{r.flagged + r.belum}</div>
          <div className="text-sm text-slate-600">Perlu revisi: {r.flagged} · belum kirim: {r.belum}</div>
        </Kartu>
        <Kartu>
          <div className="text-sm text-slate-500">Jam admin dihemat</div>
          <div className="mt-1 text-3xl font-semibold">{fmt(r.jamDihemat, 1)}</div>
          <div className="text-sm text-slate-600">{ring.diproses} kiriman × {ASUMSI.menitManualPerKiriman} menit (asumsi)</div>
        </Kartu>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Kartu className="lg:col-span-2">
          <h2 className="font-semibold">Peta kepatuhan pemasok</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm" data-testid="peta">
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="py-2 font-medium">Pemasok</th>
                  {semua.map((p) => <th key={p} className="px-1 font-medium">{periodeLabel(p)}</th>)}
                  <th className="text-right font-medium">Intensitas</th>
                  <th className="text-right font-medium">Scope 3 pembeli</th>
                </tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.kode} data-vendor={b.kode} className="border-t border-slate-100">
                    <td className="py-2">
                      <div className="font-medium">{b.nama}</div>
                      <div className="text-xs text-slate-500">{b.kode} · {KATEGORI[b.kategori]?.label} · {b.kota}</div>
                    </td>
                    {semua.map((p) => {
                      const s = cari(b.kode, p);
                      return <td key={p} className="px-1"><Lencana k={statusKey(s?.status, s?.grade)} /></td>;
                    })}
                    <td className="text-right tabular-nums">{b.status === "graded" ? fmt(b.intensitas, 3) : "-"}</td>
                    <td className="text-right tabular-nums">
                      {b.status === "graded" ? `${fmt(b.total_scope3_pembeli, 1)} t` : "-"}
                      {b.nomor_seri && <div><a className="text-xs text-emerald-800 underline" href={`/api/certificates/${b.nomor_seri}`} target="_blank">{b.nomor_seri}</a></div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Intensitas dalam t CO2e per ton produk (Scope 1 + Scope 2 pemasok).</p>
        </Kartu>

        <div className="space-y-5">
          <Kartu>
            <h2 className="font-semibold">Tindakan pengadaan terbaru</h2>
            <ul className="mt-3 space-y-2 text-sm" data-testid="tindakan">
              {tin.map((t) => (
                <li key={t.id} className="border-t border-slate-100 pt-2">
                  <div className="font-medium">{JENIS[t.jenis]}</div>
                  <div className="text-slate-600">{t.nama}{t.nomor_seri ? ` · ${t.nomor_seri}` : ""}</div>
                  <div className="text-xs text-slate-500">{jam(t.created_at)} · {t.email_terkirim ? "email terkirim" : "email tidak dikirim"}</div>
                </li>
              ))}
            </ul>
          </Kartu>
          <Kartu>
            <h2 className="font-semibold">Aktivitas pipeline</h2>
            <ul className="mt-3 space-y-1.5 text-sm" data-testid="aktivitas">
              {akt.length === 0 && <li className="text-slate-500">Belum ada kiriman langsung.</li>}
              {akt.map((e) => (
                <li key={e.id}>
                  <span className="text-xs text-slate-500">{jam(e.created_at)} · {e.kode}</span>
                  <div>{e.langkah}{e.detail && <span className="text-slate-600"> · {e.detail}</span>}</div>
                </li>
              ))}
            </ul>
          </Kartu>
          <Kartu>
            <h2 className="font-semibold">Pembanding grid global</h2>
            {bench?.ukLive || bench?.emberIndonesia ? (
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {bench.emberIndonesia && <li>Indonesia {bench.emberIndonesia.tahun} (Ember): {fmt(bench.emberIndonesia.gPerKwh, 0)} g CO2/kWh</li>}
                {bench.ukLive && <li>Inggris Raya saat audit terakhir (Carbon Intensity API): {fmt(bench.ukLive.gPerKwh, 0)} g CO2/kWh</li>}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Muncul setelah kiriman langsung pertama diproses.</p>
            )}
            <p className="mt-2 text-xs text-slate-500">Hanya pembanding. Perhitungan memakai faktor grid ESDM per wilayah.</p>
          </Kartu>
        </div>
      </div>
    </div>
  );
}
