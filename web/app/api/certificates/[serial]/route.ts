import { db } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  const [a] = await db()<{ pdf: Uint8Array | null }[]>`select pdf from actions where nomor_seri = ${serial} and jenis = 'sertifikat'`;
  if (!a?.pdf) return new Response("Sertifikat tidak ditemukan", { status: 404 });
  return new Response(Buffer.from(a.pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${serial}.pdf"` },
  });
}
