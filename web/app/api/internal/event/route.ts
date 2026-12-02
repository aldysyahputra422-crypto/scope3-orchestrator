import { internalSah, tolak } from "@/lib/auth";
import { catat } from "@/lib/pipeline/store";

export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const { submissionId, langkah, detail } = await req.json();
  await catat(String(submissionId), String(langkah).slice(0, 120), String(detail ?? "").slice(0, 300));
  return Response.json({ ok: true });
}
