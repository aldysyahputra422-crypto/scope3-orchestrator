import { internalSah, tolak } from "@/lib/auth";
import type { Ekstraksi, HasilAudit } from "@/lib/engine";
import { db } from "@/lib/db";
import { catat, klaimN8n, simpanAksi, simpanHasil } from "@/lib/pipeline/store";

type Body = {
  submissionId: string;
  hasil: HasilAudit;
  ekstraksi: Ekstraksi;
  benchmark?: unknown;
  aksi?: { jenis: "revisi" | "playbook" | "sertifikat"; subjek: string; isi: string; nomorSeri?: string; pdfBase64?: string; emailTerkirim?: boolean } | null;
};

export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const b = (await req.json()) as Body;
  if (!(await klaimN8n(b.submissionId))) return Response.json({ error: "Kiriman sudah diproses jalur lain" }, { status: 409 });
  // Tindakan disimpan sebelum status akhir agar percobaan ulang n8n masih diterima bila langkah ini gagal.
  await db()`delete from actions where submission_id = ${b.submissionId}`;
  if (b.aksi) {
    await simpanAksi({
      submissionId: b.submissionId,
      jenis: b.aksi.jenis,
      subjek: b.aksi.subjek,
      isi: b.aksi.isi,
      nomorSeri: b.aksi.nomorSeri ?? null,
      pdf: b.aksi.pdfBase64 ? Buffer.from(b.aksi.pdfBase64, "base64") : null,
      emailTerkirim: !!b.aksi.emailTerkirim,
    });
  }
  await simpanHasil(b.submissionId, "n8n", b.hasil, b.ekstraksi, b.benchmark);
  await catat(b.submissionId, "Hasil audit tersimpan di Command Center", b.hasil.status === "flagged" ? "Status: perlu revisi" : `Grade ${b.hasil.grade}`);
  return Response.json({ ok: true });
}
