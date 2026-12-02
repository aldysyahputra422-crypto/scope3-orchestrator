import { after } from "next/server";
import { internalSah, tolak } from "@/lib/auth";
import { db } from "@/lib/db";
import { jalurCadangan } from "@/lib/pipeline/run";
import { catat } from "@/lib/pipeline/store";

export const maxDuration = 60;

/** Dipanggil workflow penangan galat n8n: catat kegagalan dan langsung ambil alih dengan jalur cadangan. */
export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const { executionId, node, pesan } = await req.json();
  const sql = db();
  const [s] = await sql`select id from submissions where n8n_execution_id = ${String(executionId)}`;
  if (!s) return Response.json({ ok: true, kiriman: null });
  await catat(s.id, "n8n gagal", `Node "${String(node ?? "?").slice(0, 80)}": ${String(pesan ?? "").slice(0, 180)}`);
  const klaim = await sql`update submissions set jalur = 'fallback'
    where id = ${s.id} and status = 'processing' and (jalur is null or jalur = 'n8n') returning id`;
  if (klaim.length) {
    await catat(s.id, "Diambil alih jalur cadangan", "Penangan galat n8n memicu engine di server aplikasi");
    after(() => jalurCadangan(s.id));
  }
  return Response.json({ ok: true, kiriman: s.id, diambilAlih: klaim.length > 0 });
}
