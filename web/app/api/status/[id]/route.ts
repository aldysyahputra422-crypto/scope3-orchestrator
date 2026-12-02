import { after } from "next/server";
import { db } from "@/lib/db";
import { jalurCadangan } from "@/lib/pipeline/run";
import { catat } from "@/lib/pipeline/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "tidak ditemukan" }, { status: 404 });
  const sql = db();
  const [s] = await sql`select id, status, jalur, periode from submissions where id = ${id}`;
  if (!s) return Response.json({ error: "tidak ditemukan" }, { status: 404 });
  // n8n menerima kiriman tetapi tidak mengirim hasil: ambil alih dengan jalur cadangan (klaim atomik).
  if (s.status === "processing") {
    const klaim = await sql`update submissions set jalur = 'fallback'
      where id = ${id} and status = 'processing' and (jalur is null or jalur = 'n8n') and created_at < now() - interval '45 seconds' returning id`;
    if (klaim.length) {
      await catat(id, "n8n tidak mengirim hasil", "Diambil alih jalur cadangan di server aplikasi");
      after(() => jalurCadangan(id));
    }
  }
  const events = await sql`select langkah, detail, created_at from pipeline_events where submission_id = ${id} order by id`;
  const [hasil] = await sql`select grade, intensitas, scope1, scope2, scope3_transport, total_scope3_pembeli, anomali from audit_results where submission_id = ${id}`;
  const aksi = await sql`select jenis, subjek, isi, nomor_seri from actions where submission_id = ${id} order by created_at desc limit 1`;
  return Response.json({ ...s, events, hasil: hasil ?? null, aksi: aksi[0] ?? null });
}
