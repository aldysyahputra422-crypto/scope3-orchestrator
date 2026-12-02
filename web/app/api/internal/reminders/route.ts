import { internalSah, tolak } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Dipanggil workflow pengingat n8n: pemasok tanpa kiriman pada periode berjalan. */
export async function GET(req: Request) {
  if (!internalSah(req)) return tolak();
  const sql = db();
  // Periode berjalan = bulan lalu (WIB), atau periode kiriman terbaru bila lebih baru.
  const [{ periode }] = await sql<{ periode: string }[]>`
    select greatest(to_char((now() at time zone 'Asia/Jakarta') - interval '1 month', 'YYYY-MM'),
      coalesce(max(periode), '')) as periode from submissions`;
  const baris = await sql<{ kode: string; nama: string; email: string; token: string }[]>`
    select v.kode, v.nama, v.email, v.token from vendors v
    where not exists (select 1 from submissions s where s.vendor_id = v.id and s.periode = ${periode})
    order by v.kode`;
  return Response.json({
    periode,
    pemasok: baris.map((v) => ({ kode: v.kode, nama: v.nama, email: v.email, tautanPortal: `${appUrl()}/portal/${v.token}?periode=${periode}` })),
  });
}
