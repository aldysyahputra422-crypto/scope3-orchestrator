import { internalSah, tolak } from "@/lib/auth";
import { ekstrakDariTeks, type JenisDokumen } from "@/lib/engine/ai";
import { teksPdf } from "@/lib/pipeline/extract";

/** Ekstraktor teks cadangan untuk n8n saat kunci AI Vision tidak tersedia. */
export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const { jenis, mime, base64 } = (await req.json()) as { jenis: JenisDokumen; mime: string; base64: string };
  const teks = await teksPdf(Buffer.from(base64, "base64"), mime);
  return Response.json(ekstrakDariTeks(jenis, teks));
}
