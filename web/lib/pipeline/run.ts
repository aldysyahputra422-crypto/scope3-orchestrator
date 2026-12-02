import { db } from "../db";
import { jalankanAudit, type Ekstraksi, type HasilAudit } from "../engine";
import {
  ekstrakDariTeks, periksaSilang, pesanPlaybook, pesanRevisi, pesanSertifikat, playbookCadangan, promptPlaybook, teksGemini,
  type JenisDokumen, type KonteksPesan,
} from "../engine/ai";
import { appUrl } from "../site";
import { ambilBenchmark } from "./benchmark";
import { buatSertifikat } from "./certificate";
import { ekstrakDokumen, panggilGemini, teksPdf } from "./extract";
import { kirimEmail } from "./mail";
import { catat, nomorSeriBaru, riwayatIntensitas, simpanAksi, simpanHasil, type Vendor } from "./store";

type Sub = { id: string; vendor_id: string; periode: string; tonase_produksi: string };

export async function muat(submissionId: string) {
  const sql = db();
  const [sub] = await sql<Sub[]>`select id, vendor_id, periode, tonase_produksi from submissions where id = ${submissionId}`;
  if (!sub) throw new Error("Kiriman tidak ditemukan");
  const [vendor] = await sql<Vendor[]>`select * from vendors where id = ${sub.vendor_id}`;
  return { sub, vendor };
}

export const konteks = (vendor: Vendor, periode: string, hasil: HasilAudit): KonteksPesan => ({
  vendor: { nama: vendor.nama, kode: vendor.kode, kategori: vendor.kategori },
  periode,
  hasil,
  tautanPortal: `${appUrl()}/portal/${vendor.token}`,
});

export async function terbitkanSertifikat(submissionId: string, vendor: Vendor, periode: string, hasil: HasilAudit) {
  const nomorSeri = await nomorSeriBaru(periode, vendor.kode);
  const tautanPdf = `${appUrl()}/api/certificates/${nomorSeri}`;
  const pdf = await buatSertifikat({ nomorSeri, vendor, periode, hasil, tautanVerifikasi: tautanPdf });
  const pesan = pesanSertifikat(konteks(vendor, periode, hasil), nomorSeri, tautanPdf);
  return { nomorSeri, tautanPdf, pdf, pesan };
}

/** Payload untuk webhook n8n. Dokumen diunduh n8n lewat URL bertanda rahasia. */
export async function payloadN8n(submissionId: string) {
  const { sub, vendor } = await muat(submissionId);
  const docs = await db()<{ id: string; jenis: JenisDokumen; mime: string }[]>`
    select id, jenis, mime from documents where submission_id = ${submissionId}`;
  const base = (process.env.APP_URL_INTERNAL || appUrl()).replace(/\/$/, "");
  return {
    submissionId,
    appUrl: base,
    appUrlPublik: appUrl(),
    vendor: { nama: vendor.nama, kode: vendor.kode, kategori: vendor.kategori, wilayahGrid: vendor.wilayah_grid, email: vendor.email, kota: vendor.kota, token: vendor.token },
    periode: sub.periode,
    tonaseProduksi: Number(sub.tonase_produksi),
    riwayatIntensitas: await riwayatIntensitas(vendor.id, sub.periode),
    dokumen: docs.map((d) => ({ jenis: d.jenis, mime: d.mime, url: `${base}/api/internal/documents/${d.id}` })),
  };
}

export async function jalurCadangan(submissionId: string) {
  try {
    const { sub, vendor } = await muat(submissionId);
    const docs = await db()<{ jenis: JenisDokumen; mime: string; data: Uint8Array }[]>`
      select jenis, mime, data from documents where submission_id = ${submissionId}`;
    const kosong: Ekstraksi = {
      pln: { kwh: null, periode: null, pelanggan: null, keyakinan: 0 },
      bbm: { literSolar: null, literBensin: null, periode: null, keyakinan: 0 },
      manifes: { tonase: null, jarakKm: null, periode: null, keyakinan: 0 },
    };
    const ekstraksi: Ekstraksi = { ...kosong };
    const lapisanTeks: Partial<Ekstraksi> = {};
    for (const d of docs) {
      const { hasil, mesin } = await ekstrakDokumen(d.jenis, d.data, d.mime);
      (ekstraksi as Record<string, unknown>)[d.jenis] = hasil;
      if (mesin === "gemini") (lapisanTeks as Record<string, unknown>)[d.jenis] = ekstrakDariTeks(d.jenis, await teksPdf(d.data, d.mime));
      await catat(submissionId, `Ekstraksi ${d.jenis.toUpperCase()}`, `${mesin === "gemini" ? "AI Vision" : "Ekstraktor teks"}; keyakinan ${Math.round(hasil.keyakinan * 100)}%`);
    }
    const benchmark = await ambilBenchmark();
    const hasil = jalankanAudit({
      vendor: { nama: vendor.nama, kategori: vendor.kategori, wilayahGrid: vendor.wilayah_grid },
      periode: sub.periode,
      tonaseProduksi: Number(sub.tonase_produksi),
      ekstraksi,
      riwayatIntensitas: await riwayatIntensitas(vendor.id, sub.periode),
      temuanTambahan: periksaSilang(ekstraksi, lapisanTeks),
    });
    await catat(submissionId, "Carbon engine selesai", hasil.status === "flagged" ? `${hasil.anomali.length} anomali` : `Grade ${hasil.grade}`);
    await simpanHasil(submissionId, "fallback", hasil, ekstraksi, benchmark);

    const k = konteks(vendor, sub.periode, hasil);
    if (hasil.status === "flagged") {
      const p = pesanRevisi(k);
      const ok = await kirimEmail({ to: vendor.email, subject: p.subjek, text: p.isi });
      await simpanAksi({ submissionId, jenis: "revisi", subjek: p.subjek, isi: p.isi, emailTerkirim: ok });
      await catat(submissionId, "Permintaan revisi dibuat", ok ? `Email ke ${vendor.email}` : "Email tidak dikonfigurasi");
    } else if (hasil.grade === "C") {
      let playbook = playbookCadangan(k);
      if (process.env.GEMINI_API_KEY) {
        try {
          const t = teksGemini(await panggilGemini({ contents: [{ parts: [{ text: promptPlaybook(k) }] }] }));
          if (t.trim()) playbook = t;
        } catch {}
      }
      const p = pesanPlaybook(k, playbook);
      const ok = await kirimEmail({ to: vendor.email, subject: p.subjek, text: p.isi });
      await simpanAksi({ submissionId, jenis: "playbook", subjek: p.subjek, isi: p.isi, emailTerkirim: ok });
      await catat(submissionId, "Decarbonization Playbook dibuat", ok ? `Email ke ${vendor.email}` : "Email tidak dikonfigurasi");
    } else if (hasil.grade === "A") {
      const s = await terbitkanSertifikat(submissionId, vendor, sub.periode, hasil);
      const ok = await kirimEmail({ to: vendor.email, subject: s.pesan.subjek, text: s.pesan.isi, attachment: { filename: `${s.nomorSeri}.pdf`, content: s.pdf } });
      await simpanAksi({ submissionId, jenis: "sertifikat", subjek: s.pesan.subjek, isi: s.pesan.isi, nomorSeri: s.nomorSeri, pdf: s.pdf, emailTerkirim: ok });
      await catat(submissionId, "Green Vendor Certificate terbit", s.nomorSeri);
    }
  } catch (e) {
    console.error(e);
    await db()`update submissions set status = 'error', processed_at = now() where id = ${submissionId}`;
    await catat(submissionId, "Pipeline gagal", String((e as Error).message).slice(0, 200));
  }
}
