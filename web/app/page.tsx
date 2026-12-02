import Link from "next/link";
import { Kartu } from "@/components/ui";
import { SKENARIO, VENDORS, tokenDemo } from "@/lib/demo/data";
import { PEMBELI } from "@/lib/site";

const ALUR = [
  ["1. Portal pemasok", "Pemasok membuka tautan unik, mengunggah tagihan PLN, struk BBM, dan manifes, lalu mengisi tonase produksi."],
  ["2. n8n + AI Vision", "Webhook n8n menerima kiriman. AI Vision membaca kWh, liter, ton, dan km dari tiap dokumen."],
  ["3. Pemeriksaan konsistensi", "Aturan deterministik menandai dokumen tidak terbaca, periode atau nama tidak cocok, dan energi yang tidak wajar untuk volume produksi."],
  ["4. Carbon engine", "Scope 1, Scope 2, dan Scope 3 dihitung dalam t CO2e dengan faktor emisi yang bersumber."],
  ["5. Tindakan pengadaan", "Flagged: permintaan revisi. Grade C: Decarbonization Playbook. Grade A: sertifikat PDF dan bonus skor tender."],
];

export default function Beranda() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-emerald-700">{PEMBELI.nama} · ESG &amp; Strategic Procurement</p>
        <h1 className="mt-2 max-w-3xl text-4xl font-semibold tracking-tight text-emerald-950">
          Audit emisi Scope 3 pemasok dari bukti primer, bukan dari spreadsheet.
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Pemasok mengunggah tiga dokumen. Sistem membaca angkanya, memeriksa konsistensinya, menghitung emisi, lalu
          menjalankan tindakan pengadaan secara otomatis.
        </p>
        <div className="mt-5 flex gap-3">
          <Link href="/command-center" className="rounded bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">
            Buka Command Center
          </Link>
          <Link href="/studi-kasus" className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">
            Baca studi kasus
          </Link>
        </div>
      </div>

      <Kartu>
        <h2 className="font-semibold">Coba sebagai pemasok</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tiga tautan pemasok ini memakai dokumen contoh yang bisa diunduh di halaman portal. Tiap skenario berakhir berbeda.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {SKENARIO.map((s) => {
            const v = VENDORS.find((x) => x.kode === s.kode)!;
            return (
              <Link key={s.kode} href={`/portal/${tokenDemo(s.kode)}`} className="rounded border border-slate-200 p-4 hover:border-emerald-600">
                <div className="text-xs text-slate-500">{v.kode} · {v.kota}</div>
                <div className="font-medium">{v.nama}</div>
                <div className="mt-2 text-sm text-slate-600">{s.judul}</div>
                <div className="text-sm text-emerald-800">{s.harapan}</div>
              </Link>
            );
          })}
        </div>
      </Kartu>

      <div className="grid gap-3 md:grid-cols-5">
        {ALUR.map(([j, d]) => (
          <Kartu key={j} className="!p-4">
            <div className="text-sm font-semibold text-emerald-900">{j}</div>
            <p className="mt-1 text-sm text-slate-600">{d}</p>
          </Kartu>
        ))}
      </div>
    </div>
  );
}
