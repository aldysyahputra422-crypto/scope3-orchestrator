import { timingSafeEqual } from "node:crypto";

const sama = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Titik akhir internal hanya untuk n8n: wajib header x-callback-secret. */
export function internalSah(req: Request): boolean {
  const s = process.env.N8N_CALLBACK_SECRET;
  return !!s && sama(req.headers.get("x-callback-secret") ?? "", s);
}

export const tolak = () => Response.json({ error: "tidak sah" }, { status: 401 });
