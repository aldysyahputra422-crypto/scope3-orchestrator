import { internalSah, tolak } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!internalSah(req)) return tolak();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "tidak ditemukan" }, { status: 404 });
  const [d] = await db()<{ mime: string; data: Uint8Array }[]>`select mime, data from documents where id = ${id}`;
  if (!d) return Response.json({ error: "tidak ditemukan" }, { status: 404 });
  return new Response(Buffer.from(d.data), { headers: { "content-type": d.mime } });
}
