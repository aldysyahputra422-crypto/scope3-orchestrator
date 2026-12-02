import { bodyGemini, ekstrakDariTeks, normalkan, teksGemini, type JenisDokumen } from "../engine/ai";
import type { Ekstraksi } from "../engine";

export const MODEL_GEMINI = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

export async function panggilGemini(body: unknown): Promise<unknown> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_GEMINI}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function teksPdf(data: Uint8Array, mime: string): Promise<string> {
  if (mime !== "application/pdf") return "";
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(data));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    return "";
  }
}

export async function ekstrakDokumen<J extends JenisDokumen>(
  jenis: J,
  data: Uint8Array,
  mime: string,
): Promise<{ hasil: Ekstraksi[J]; mesin: "gemini" | "teks" }> {
  if (process.env.GEMINI_API_KEY) {
    try {
      const resp = await panggilGemini(bodyGemini(jenis, mime, Buffer.from(data).toString("base64")));
      return { hasil: normalkan(jenis, teksGemini(resp)) as Ekstraksi[J], mesin: "gemini" };
    } catch (e) {
      console.error("Gemini gagal, pakai ekstraktor teks:", e);
    }
  }
  return { hasil: ekstrakDariTeks(jenis, await teksPdf(data, mime)) as Ekstraksi[J], mesin: "teks" };
}
