import Cetak from "@/components/Cetak";
import { Judul, Kartu, Lencana, fmt, periodeLabel, statusKey } from "@/components/ui";
import { PERIODE_DEMO } from "@/lib/demo/data";
import { ASUMSI, FACTORS } from "@/lib/engine";
import { daftarPeriode, kepatuhan, ringkasan } from "@/lib/queries";
import { REFERENSI } from "@/lib/research";
import { PEMBELI } from "@/lib/site";
import { hitungRingkasan } from "@/lib/summary";

export const dynamic = "force-dynamic";

export default async function Laporan({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sp = await searchParams;
  const semua = await daftarPeriode();
  const periode = sp.periode && semua.includes(sp.periode) ? sp.periode : PERIODE_DEMO;
  const [baris, ring] = await Promise.all([kepatuhan(periode), ringkasan()]);
  const r = hitungRingkasan(baris, ring.diproses);
  const cakupan = r.totalVendor ? Math.round((r.teraudit / r.totalVendor) * 100) : 0;

  const gri: [string, string, string][] = [
    ["GRI 305-3", "Emisi GRK tidak langsung lainnya (Scope 3)", `${fmt(r.totalScope3, 1)} t CO2e dari ${r.teraudit} pemasok teraudit`],
    ["GRI 305-3 (d)", "Kategori yang dicakup", `Kategori 1 barang dan jasa yang dibeli: ${fmt(r.scope3Kategori1, 1)} t; kategori 4 transportasi hulu: ${fmt(r.scope3Transport, 1)} t`],
    ["GRI 305-3 (f)", "Sumber faktor emisi", "Ditjen Ketenagalistrikan ESDM 2019 (grid), IPCC 2006 (BBM), UK Government 2024 (truk)"],
    ["GRI 308-2", "Dampak lingkungan negatif di rantai pasok dan tindakan", `${r.perGrade.C} pemasok Grade C menerima Decarbonization Playbook; ${r.flagged} pemasok diminta merevisi data`],
    ["IFRS S2 29(a)(i)(3)", "Emisi GRK Scope 3 absolut", `${fmt(r.totalScope3, 1)} t CO2e (sebagian: ${cakupan}% pemasok dalam cakupan sudah teraudit)`],
    ["IFRS S2 29(a)(vi)", "Kategori Scope 3 yang termasuk", "Kategori 1 dan 4 menurut GHG Protocol Corporate Value Chain Standard"],
    ["IFRS S2 B38-B57", "Kerangka pengukuran Scope 3", "Data primer pemasok (tagihan, struk, manifes) diprioritaskan; alokasi berdasarkan pangsa tonase yang dikirim ke pembeli"],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Judul sub={`${PEMBELI.nama} · periode ${periodeLabel(periode)}`}>Ringkasan Audit Scope 3 Pemasok</Judul>
        <div className="no-print mb-6 flex gap-2">
          <a href={`/api/report?periode=${periode}`} className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-neutral-50">Unduh CSV</a>
          <Cetak />
        </div>
      </div>

      <div className="space-y-5">
        <Kartu>
          <h2 className="font-semibold">Indeks pengungkapan GRI 305 dan IFRS S2</h2>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {gri.map(([k, n, v]) => (
                <tr key={k} className="border-t border-neutral-100 align-top">
                  <td className="py-2 pr-3 font-medium whitespace-nowrap">{k}</td>
                  <td className="py-2 pr-3 text-neutral-600">{n}</td>
                  <td className="py-2">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-neutral-500">
            Ringkasan ini memetakan hasil audit ke butir pengungkapan. Ini bukan laporan keberlanjutan lengkap dan belum melalui assurance pihak ketiga.
          </p>
        </Kartu>

        <Kartu>
          <h2 className="font-semibold">Hasil per pemasok</h2>
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-xs text-neutral-500">
                <tr><th className="py-2 font-medium">Pemasok</th><th className="font-medium">Status</th><th className="text-right font-medium">Scope 1</th><th className="text-right font-medium">Scope 2</th><th className="text-right font-medium">Intensitas</th><th className="text-right font-medium">Kategori 1</th><th className="text-right font-medium">Kategori 4</th><th className="text-right font-medium">Total Scope 3</th></tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.kode} className="border-t border-neutral-100 align-top">
                    <td className="py-2">{b.kode} {b.nama}
                      {b.status === "flagged" && <ul className="list-disc pl-5 text-xs text-rose-700">{(b.anomali ?? []).map((a, i) => <li key={i}>{a.pesan}</li>)}</ul>}
                    </td>
                    <td><Lencana k={statusKey(b.status, b.grade)} /></td>
                    {b.status === "graded"
                      ? [b.scope1, b.scope2, b.intensitas, b.scope3_kategori1, b.scope3_transport, b.total_scope3_pembeli].map((v, i) => <td key={i} className="text-right tabular-nums">{fmt(v, i === 2 ? 3 : 2)}</td>)
                      : <td colSpan={6} className="text-right text-neutral-500">tidak dihitung</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-500">Satuan t CO2e; intensitas dalam t CO2e per ton produk. Kiriman berstatus perlu revisi tidak masuk total.</p>
        </Kartu>

        <Kartu>
          <h2 className="font-semibold">Metode dan faktor emisi</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">
            <li>Scope 1 pemasok = liter BBM × faktor BBM. Scope 2 pemasok = kWh × faktor grid wilayah.</li>
            <li>Scope 3 kategori 1 pembeli = (Scope 1 + Scope 2 pemasok) × pangsa tonase yang dikirim ke pembeli.</li>
            <li>Scope 3 kategori 4 = tonase × jarak × faktor truk.</li>
          </ul>
          <table className="mt-3 w-full text-sm">
            <tbody>
              {Object.values(FACTORS).map((f) => (
                <tr key={f.kode} className="border-t border-neutral-100 align-top">
                  <td className="py-2 pr-3">{f.label}</td>
                  <td className="pr-3 whitespace-nowrap tabular-nums">{fmt(f.nilai, 3)} {f.satuan}</td>
                  <td className="text-neutral-600"><a className="underline" href={f.url}>{f.sumber}</a> ({f.tahun}){f.catatan ? `. ${f.catatan}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-neutral-500">
            Asumsi: ambang grade dan rentang kWh per ton tiap kategori adalah nilai demo, bukan baku industri. Jam admin dihemat memakai {ASUMSI.menitManualPerKiriman} menit per kiriman.
          </p>
        </Kartu>

        <Kartu>
          <h2 className="font-semibold">Landasan literatur</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {REFERENSI.map((x) => (
              <li key={x.url}>
                {x.temuan.join(" ")}{" "}
                <a className="text-aksen underline" href={x.url}>{x.penulis.split(",")[0]} dkk. ({x.tahun}), {x.jurnal}</a>
              </li>
            ))}
          </ul>
        </Kartu>
      </div>
    </div>
  );
}
