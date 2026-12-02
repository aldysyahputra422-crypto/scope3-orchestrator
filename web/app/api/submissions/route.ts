import { after } from "next/server";
import { db } from "@/lib/db";
import { jalurCadangan, payloadN8n } from "@/lib/pipeline/run";
import { catat, vendorByToken } from "@/lib/pipeline/store";

export const maxDuration = 60;
const JENIS = ["pln", "bbm", "manifes"] as const;
const MIME = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const MAKS = 1.3 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData();
  const vendor = await vendorByToken(String(form.get("token") ?? ""));
  if (!vendor) return Response.json({ error: "Tautan pemasok tidak dikenal." }, { status: 401 });

  const periode = String(form.get("periode") ?? "");
  const tonase = Number(String(form.get("tonase") ?? "").replace(",", "."));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return Response.json({ error: "Periode tidak valid." }, { status: 400 });
  if (!Number.isFinite(tonase) || tonase <= 0 || tonase > 1e6) return Response.json({ error: "Tonase produksi harus lebih dari 0." }, { status: 400 });

  const files: { jenis: (typeof JENIS)[number]; f: File }[] = [];
  for (const jenis of JENIS) {
    const f = form.get(jenis);
    if (!(f instanceof File) || f.size === 0) return Response.json({ error: `Dokumen ${jenis.toUpperCase()} belum diunggah.` }, { status: 400 });
    if (!MIME.includes(f.type)) return Response.json({ error: `Dokumen ${jenis.toUpperCase()} harus PDF, PNG, JPG, atau WebP.` }, { status: 400 });
    if (f.size > MAKS) return Response.json({ error: `Dokumen ${jenis.toUpperCase()} melebihi 1,3 MB.` }, { status: 400 });
    files.push({ jenis, f });
  }

  const sql = db();
  const [sub] = await sql<{ id: string }[]>`
    insert into submissions (vendor_id, periode, tonase_produksi) values (${vendor.id}, ${periode}, ${tonase}) returning id`;
  for (const { jenis, f } of files) {
    await sql`insert into documents (submission_id, jenis, nama_file, mime, data)
      values (${sub.id}, ${jenis}, ${f.name.slice(0, 120)}, ${f.type}, ${Buffer.from(await f.arrayBuffer())})`;
  }
  await catat(sub.id, "Kiriman diterima portal", `3 dokumen, produksi ${tonase} ton`);
  await sql`update submissions set status = 'processing' where id = ${sub.id}`;

  let jalur: "n8n" | "fallback" = "fallback";
  const url = process.env.N8N_WEBHOOK_URL;
  if (url) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-callback-secret": process.env.N8N_CALLBACK_SECRET ?? "" },
        body: JSON.stringify(await payloadN8n(sub.id)),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        jalur = "n8n";
        await catat(sub.id, "Webhook n8n menerima kiriman", "Workflow esg_scope3_orchestrator berjalan");
      } else await catat(sub.id, "n8n menolak kiriman", `HTTP ${res.status}; memakai jalur cadangan`);
    } catch {
      await catat(sub.id, "n8n tidak terjangkau", "Memakai jalur cadangan di server aplikasi");
    }
  }
  if (jalur === "fallback") after(() => jalurCadangan(sub.id));
  return Response.json({ id: sub.id, jalur });
}
