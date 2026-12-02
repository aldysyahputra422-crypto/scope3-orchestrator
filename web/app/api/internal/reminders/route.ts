import { internalSah, tolak } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Dipanggil workflow pengingat n8n: pemasok tanpa kiriman pada periode berjalan. */
export async function GET(req: Request) {
  if (!internalSah(req)) return tolak();
  const sql = db();
  const [{ periode }] = await sql<{ periode: string | null }[]>`select max(periode) as periode from submissions`;
  if (!periode) return Response.json({ periode: null, pemasok: [] });
  const baris = await sql<{ kode: string; nama: string; email: string; token: string }[]>`
    select v.kode, v.nama, v.email, v.token from vendors v
    where not exists (select 1 from submissions s where s.vendor_id = v.id and s.periode = ${periode})
    order by v.kode`;
  return Response.json({
    periode,
    pemasok: baris.map((v) => ({ kode: v.kode, nama: v.nama, email: v.email, tautanPortal: `${appUrl()}/portal/${v.token}` })),
  });
}
