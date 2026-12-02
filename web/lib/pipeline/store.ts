import { randomBytes } from "node:crypto";
import { db } from "../db";
import type { Ekstraksi, HasilAudit } from "../engine";

export type Vendor = {
  id: string; kode: string; nama: string; kategori: string; wilayah_grid: string; kota: string; email: string; token: string;
};

export async function vendorByToken(token: string): Promise<Vendor | null> {
  const r = await db()<Vendor[]>`select * from vendors where token = ${token}`;
  return r[0] ?? null;
}

export async function catat(submissionId: string, langkah: string, detail = "") {
  await db()`insert into pipeline_events (submission_id, langkah, detail) values (${submissionId}, ${langkah}, ${detail})`;
}

/** n8n mengklaim kiriman sebelum menulis; gagal bila jalur cadangan sudah mengambil alih. */
export async function klaimN8n(submissionId: string): Promise<boolean> {
  const r = await db()`update submissions set jalur = 'n8n'
    where id = ${submissionId} and status = 'processing' and (jalur is null or jalur = 'n8n') returning id`;
  return r.length > 0;
}

export async function riwayatIntensitas(vendorId: string, sebelumPeriode: string): Promise<number[]> {
  const r = await db()<{ intensitas: string }[]>`
    select a.intensitas from submissions s join audit_results a on a.submission_id = s.id
    where s.vendor_id = ${vendorId} and s.status = 'graded' and s.periode < ${sebelumPeriode}
    order by s.periode desc limit 6`;
  return r.map((x) => Number(x.intensitas));
}

export async function simpanHasil(
  submissionId: string,
  jalur: "n8n" | "fallback" | "seed",
  hasil: HasilAudit,
  ekstraksi: Ekstraksi,
  benchmark: unknown,
) {
  const sql = db();
  await sql`
    insert into audit_results (submission_id, scope1, scope2, scope3_transport, scope3_kategori1, total_scope3_pembeli,
      intensitas, pangsa_pembeli, grade, anomali, faktor, ekstraksi, benchmark)
    values (${submissionId}, ${hasil.scope1}, ${hasil.scope2}, ${hasil.scope3Transport}, ${hasil.scope3Kategori1},
      ${hasil.totalScope3Pembeli}, ${hasil.intensitas}, ${hasil.pangsaPembeli}, ${hasil.grade},
      ${sql.json(hasil.anomali)}, ${sql.json(hasil.faktor)}, ${sql.json(ekstraksi)}, ${sql.json((benchmark ?? {}) as object)})
    on conflict (submission_id) do update set scope1 = excluded.scope1, scope2 = excluded.scope2,
      scope3_transport = excluded.scope3_transport, scope3_kategori1 = excluded.scope3_kategori1,
      total_scope3_pembeli = excluded.total_scope3_pembeli, intensitas = excluded.intensitas,
      pangsa_pembeli = excluded.pangsa_pembeli, grade = excluded.grade, anomali = excluded.anomali,
      faktor = excluded.faktor, ekstraksi = excluded.ekstraksi, benchmark = excluded.benchmark`;
  await sql`update submissions set status = ${hasil.status}, jalur = ${jalur}, processed_at = now() where id = ${submissionId}`;
}

export async function nomorSeriBaru(periode: string, kodeVendor: string): Promise<string> {
  return `GVC-${periode.replace("-", "")}-${kodeVendor}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function simpanAksi(a: {
  submissionId: string; jenis: "revisi" | "playbook" | "sertifikat"; subjek: string; isi: string;
  nomorSeri?: string | null; pdf?: Uint8Array | null; emailTerkirim: boolean;
}): Promise<string> {
  const r = await db()<{ id: string }[]>`
    insert into actions (submission_id, jenis, subjek, isi, nomor_seri, pdf, email_terkirim)
    values (${a.submissionId}, ${a.jenis}, ${a.subjek}, ${a.isi}, ${a.nomorSeri ?? null},
      ${a.pdf ? Buffer.from(a.pdf) : null}, ${a.emailTerkirim})
    returning id`;
  return r[0].id;
}
