import { Judul, Kartu } from "@/components/ui";
import { REFERENSI } from "@/lib/research";

const ANGKA = [
  ["≥ 75%", "porsi Scope 3 dari total emisi di banyak perusahaan", "Hettler & Graf-Vlachy (2024)"],
  ["22%", "rata-rata bagian Scope 3 yang dilaporkan perusahaan AS", "Blanco dkk. (2016), data CDP 2013"],
  ["± 85%", "jejak karbon produk Tesco yang berada di hulu", "dikutip dalam Blanco dkk. (2016)"],
];

export default function StudiKasus() {
  return (
    <div>
      <Judul sub="Angka di halaman ini adalah data sekunder dari jurnal, bukan hasil sistem ini.">
        Studi kasus: mengapa audit Scope 3 harus dimulai dari bukti pemasok
      </Judul>

      <div className="grid gap-4 md:grid-cols-3">
        {ANGKA.map(([n, d, s]) => (
          <Kartu key={n}>
            <div className="text-4xl font-semibold text-emerald-800">{n}</div>
            <div className="mt-1 text-sm">{d}</div>
            <div className="mt-2 text-xs text-slate-500">{s}</div>
          </Kartu>
        ))}
      </div>

      <Kartu className="mt-5">
        <h2 className="font-semibold">Masalah</h2>
        <p className="mt-2 max-w-3xl text-sm text-slate-700">
          Sebagian besar emisi perusahaan barang konsumsi berada di pemasok, tetapi data pemasok biasanya dikumpulkan
          lewat kuesioner dan spreadsheet yang diisi sendiri. Angkanya sulit dibandingkan, jarang disertai bukti, dan
          tidak ada yang memeriksa apakah konsumsi energi masuk akal untuk volume produksi yang dilaporkan.
        </p>
        <h2 className="mt-5 font-semibold">Pendekatan</h2>
        <p className="mt-2 max-w-3xl text-sm text-slate-700">
          Sistem ini meminta bukti primer, membaca angkanya dengan AI Vision, lalu menghitung emisi dengan rumus
          deterministik. AI hanya membaca dokumen dan menulis playbook; AI tidak menentukan angka emisi atau grade.
        </p>
      </Kartu>

      <div className="mt-5 space-y-4">
        {REFERENSI.map((r) => (
          <Kartu key={r.url}>
            <div className="text-xs font-medium tracking-wide text-emerald-700 uppercase">{r.pilar}</div>
            <h3 className="mt-1 font-semibold">{r.judul}</h3>
            <div className="text-sm text-slate-600">{r.penulis} ({r.tahun}). <i>{r.jurnal}</i>. <a className="underline" href={r.url}>{r.url.replace("https://doi.org/", "doi:")}</a></div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {r.temuan.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <p className="mt-3 text-sm text-slate-700"><span className="font-medium">Dipakai untuk:</span> {r.dipakai}</p>
          </Kartu>
        ))}
      </div>
    </div>
  );
}
