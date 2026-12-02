import { db } from "./db";
import type { Anomali } from "./engine";

export type BarisVendor = {
  vendor_id: string; kode: string; nama: string; kategori: string; kota: string; wilayah_grid: string; token: string;
  submission_id: string | null; periode: string | null; status: string | null; jalur: string | null; tonase_produksi: string | null;
  grade: string | null; intensitas: string | null; scope1: string | null; scope2: string | null;
  scope3_transport: string | null; scope3_kategori1: string | null; total_scope3_pembeli: string | null;
  anomali: Anomali[] | null; nomor_seri: string | null; aksi: string | null;
};

/** Kiriman terakhir tiap vendor pada satu periode (vendor tanpa kiriman tetap muncul). */
export async function kepatuhan(periode: string): Promise<BarisVendor[]> {
  return db()<BarisVendor[]>`
    select v.id as vendor_id, v.kode, v.nama, v.kategori, v.kota, v.wilayah_grid, v.token,
      s.id as submission_id, s.periode, s.status, s.jalur, s.tonase_produksi,
      a.grade, a.intensitas, a.scope1, a.scope2, a.scope3_transport, a.scope3_kategori1, a.total_scope3_pembeli, a.anomali,
      x.nomor_seri, x.jenis as aksi
    from vendors v
    left join lateral (
      select * from submissions where vendor_id = v.id and periode = ${periode} order by created_at desc limit 1
    ) s on true
    left join audit_results a on a.submission_id = s.id
    left join lateral (
      select nomor_seri, jenis from actions where submission_id = s.id order by created_at desc limit 1
    ) x on true
    order by v.kode`;
}

export async function daftarPeriode(): Promise<string[]> {
  const r = await db()<{ periode: string }[]>`select distinct periode from submissions order by periode`;
  return r.map((x) => x.periode);
}

export type Sel = { kode: string; periode: string; status: string; grade: string | null; intensitas: string | null };

/** Status terakhir per vendor per periode, untuk peta kepatuhan. */
export async function matriks(): Promise<Sel[]> {
  return db()<Sel[]>`
    select distinct on (v.kode, s.periode) v.kode, s.periode, s.status, a.grade, a.intensitas
    from submissions s join vendors v on v.id = s.vendor_id
    left join audit_results a on a.submission_id = s.id
    order by v.kode, s.periode, s.created_at desc`;
}

export async function ringkasan() {
  const [r] = await db()<{ diproses: number; via_n8n: number }[]>`
    select count(*) filter (where status in ('graded','flagged'))::int as diproses,
           count(*) filter (where jalur = 'n8n')::int as via_n8n
    from submissions`;
  return r;
}

export async function aktivitas(limit = 12) {
  return db()<{ id: number; langkah: string; detail: string; created_at: Date; kode: string; nama: string }[]>`
    select e.id, e.langkah, e.detail, e.created_at, v.kode, v.nama
    from pipeline_events e join submissions s on s.id = e.submission_id join vendors v on v.id = s.vendor_id
    order by e.id desc limit ${limit}`;
}

export async function tindakan(limit = 8) {
  return db()<{ id: string; jenis: string; subjek: string; nomor_seri: string | null; email_terkirim: boolean; created_at: Date; kode: string; nama: string }[]>`
    select x.id, x.jenis, x.subjek, x.nomor_seri, x.email_terkirim, x.created_at, v.kode, v.nama
    from actions x join submissions s on s.id = x.submission_id join vendors v on v.id = s.vendor_id
    order by x.created_at desc limit ${limit}`;
}

export async function benchmarkTerakhir() {
  const [r] = await db()<{ benchmark: { ukLive?: { gPerKwh: number; indeks: string; waktu: string }; emberIndonesia?: { gPerKwh: number; tahun: number } } }[]>`
    select a.benchmark from audit_results a join submissions s on s.id = a.submission_id
    where a.benchmark <> '{}'::jsonb order by s.processed_at desc nulls last limit 1`;
  return r?.benchmark ?? null;
}
