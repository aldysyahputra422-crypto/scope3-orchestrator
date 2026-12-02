import postgres from "postgres";
import { jalankanAudit, type Ekstraksi } from "../lib/engine";
import { pesanPlaybook, pesanRevisi, playbookCadangan } from "../lib/engine/ai";
import { PERIODE_DEMO, RIWAYAT_PERIODE, VENDORS, emailDemo, tokenDemo } from "../lib/demo/data";
import { konteks, terbitkanSertifikat } from "../lib/pipeline/run";
import { simpanAksi, simpanHasil, type Vendor } from "../lib/pipeline/store";

// Variasi deterministik agar seed selalu menghasilkan data yang sama.
const variasi = (kode: string, i: number) => 1 + (((Number(kode.slice(-1)) * 7 + i * 13) % 9) - 4) / 100;

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, onnotice: () => {} });
  await sql`truncate vendors cascade`;
  for (const v of VENDORS) {
    const [row] = await sql<Vendor[]>`
      insert into vendors (kode, nama, kategori, wilayah_grid, kota, email, token)
      values (${v.kode}, ${v.nama}, ${v.kategori}, ${v.wilayahGrid}, ${v.kota}, ${emailDemo(v.kode)}, ${tokenDemo(v.kode)}) returning *`;
    const periode = v.sudahKirim ? [...RIWAYAT_PERIODE, PERIODE_DEMO] : RIWAYAT_PERIODE;
    const riwayat: number[] = [];
    for (const [i, p] of periode.entries()) {
      const k = variasi(v.kode, i);
      const d = v.dasar;
      const e: Ekstraksi = {
        pln: { kwh: Math.round(d.kwh * k), periode: p, pelanggan: v.nama.toUpperCase(), keyakinan: 0.95 },
        bbm: { literSolar: Math.round(d.solar * k), literBensin: d.bensin, periode: p, keyakinan: 0.93 },
        manifes: { tonase: d.kirimTon, jarakKm: d.km, periode: p, keyakinan: 0.94 },
      };
      const hasil = jalankanAudit({
        vendor: { nama: v.nama, kategori: v.kategori, wilayahGrid: v.wilayahGrid },
        periode: p, tonaseProduksi: d.ton, ekstraksi: e, riwayatIntensitas: [...riwayat].reverse(),
      });
      const tgl = `${p}-28T09:${10 + i}:00+07:00`;
      const [sub] = await sql<{ id: string }[]>`
        insert into submissions (vendor_id, periode, tonase_produksi, created_at) values (${row.id}, ${p}, ${d.ton}, ${tgl}) returning id`;
      await simpanHasil(sub.id, "seed", hasil, e, {});
      await sql`update submissions set processed_at = ${tgl} where id = ${sub.id}`;
      if (hasil.status === "graded") riwayat.push(hasil.intensitas);
      if (p !== periode[periode.length - 1]) continue;
      const kx = konteks(row, p, hasil);
      if (hasil.status === "flagged") {
        const m = pesanRevisi(kx);
        await simpanAksi({ submissionId: sub.id, jenis: "revisi", subjek: m.subjek, isi: m.isi, emailTerkirim: false });
      } else if (hasil.grade === "C") {
        const m = pesanPlaybook(kx, playbookCadangan(kx));
        await simpanAksi({ submissionId: sub.id, jenis: "playbook", subjek: m.subjek, isi: m.isi, emailTerkirim: false });
      } else if (hasil.grade === "A") {
        const s = await terbitkanSertifikat(sub.id, row, p, hasil);
        await simpanAksi({ submissionId: sub.id, jenis: "sertifikat", subjek: s.pesan.subjek, isi: s.pesan.isi, nomorSeri: s.nomorSeri, pdf: s.pdf, emailTerkirim: false });
      }
      console.log(v.kode, p, hasil.status, hasil.grade, hasil.intensitas);
    }
  }
  await sql.end();
  process.exit(0);
}
main();
