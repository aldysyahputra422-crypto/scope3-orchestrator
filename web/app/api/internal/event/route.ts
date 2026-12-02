import { internalSah, tolak } from "@/lib/auth";
import { db } from "@/lib/db";
import { catat } from "@/lib/pipeline/store";

export async function POST(req: Request) {
  if (!internalSah(req)) return tolak();
  const { submissionId, langkah, detail, executionId } = await req.json();
  if (executionId) await db()`update submissions set n8n_execution_id = ${String(executionId)} where id = ${String(submissionId)}`;
  await catat(String(submissionId), String(langkah).slice(0, 120), String(detail ?? "").slice(0, 300));
  return Response.json({ ok: true });
}
