import { internalSah, tolak } from "@/lib/auth";
import type { HasilAudit } from "@/lib/engine";
import { muat, terbitkanSertifikat } from "@/lib/pipeline/run";
import { klaimN8n } from "@/lib/pipeline/store";

/** Dipanggil n8n untuk Grade A: membuat nomor seri dan PDF sertifikat. */
export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const { submissionId, hasil } = (await req.json()) as { submissionId: string; hasil: HasilAudit };
  if (hasil?.grade !== "A") return Response.json({ error: "Sertifikat hanya untuk Grade A" }, { status: 400 });
  if (!(await klaimN8n(submissionId))) return Response.json({ error: "Kiriman sudah diproses jalur lain" }, { status: 409 });
  const { sub, vendor } = await muat(submissionId);
  const s = await terbitkanSertifikat(submissionId, vendor, sub.periode, hasil);
  return Response.json({
    nomorSeri: s.nomorSeri,
    tautanPdf: s.tautanPdf,
    subjek: s.pesan.subjek,
    isi: s.pesan.isi,
    pdfBase64: Buffer.from(s.pdf).toString("base64"),
  });
}
