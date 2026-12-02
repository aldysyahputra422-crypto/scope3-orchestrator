"use client";

import { useEffect, useState } from "react";
import { Kartu, Lencana, fmt, statusKey } from "@/components/ui";

type Status = {
  id: string; status: string; jalur: string | null;
  events: { langkah: string; detail: string; created_at: string }[];
  hasil: { grade: string | null; intensitas: string; scope1: string; scope2: string; scope3_transport: string; total_scope3_pembeli: string; anomali: { pesan: string; tingkat: string }[] } | null;
  aksi: { jenis: string; subjek: string; isi: string; nomor_seri: string | null } | null;
};

const DOKUMEN = [
  ["pln", "Tagihan listrik PLN"],
  ["bbm", "Struk BBM armada"],
  ["manifes", "Manifes tonase pengiriman"],
] as const;

const SELESAI = ["graded", "flagged", "error"];

export default function FormKiriman({ token, periodeAwal, tonaseAwal }: { token: string; periodeAwal: string; tonaseAwal: number | null }) {
  const [id, setId] = useState<string | null>(null);
  const [st, setSt] = useState<Status | null>(null);
  const [galat, setGalat] = useState("");
  const [kirim, setKirim] = useState(false);

  useEffect(() => {
    if (!id) return;
    let hidup = true;
    const tarik = async () => {
      const r = await fetch(`/api/status/${id}`, { cache: "no-store" });
      if (!r.ok || !hidup) return;
      const j: Status = await r.json();
      setSt(j);
      if (SELESAI.includes(j.status) && (j.aksi || j.hasil?.grade === "B" || j.status === "error")) clearInterval(t);
    };
    const t = setInterval(tarik, 1200);
    tarik();
    return () => { hidup = false; clearInterval(t); };
  }, [id]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat("");
    setKirim(true);
    try {
      const r = await fetch("/api/submissions", { method: "POST", body: new FormData(e.currentTarget) });
      const j = await r.json();
      if (!r.ok) setGalat(j.error ?? "Kiriman gagal.");
      else setId(j.id);
    } catch {
      setGalat("Tidak dapat menghubungi server.");
    } finally {
      setKirim(false);
    }
  }

  if (id) {
    const selesai = st && SELESAI.includes(st.status);
    return (
      <Kartu>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Status audit</h2>
          {st && <Lencana k={statusKey(st.status, st.hasil?.grade)} />}
        </div>
        <ol className="mt-4 space-y-2 text-sm" data-testid="timeline">
          {(st?.events ?? []).map((ev, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-aksen" />
              <span><span className="font-medium">{ev.langkah}</span>{ev.detail && <span className="text-neutral-600"> · {ev.detail}</span>}</span>
            </li>
          ))}
          {!selesai && <li className="text-neutral-500">Memproses…</li>}
        </ol>

        {st?.hasil && (
          <div className="mt-5 border-t border-neutral-100 pt-4" data-testid="hasil">
            {st.status === "flagged" ? (
              <>
                <h3 className="font-semibold text-rose-700">Kiriman perlu direvisi</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {st.hasil.anomali.map((a, i) => <li key={i}>{a.pesan}</li>)}
                </ul>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                {[["Intensitas", `${fmt(st.hasil.intensitas, 3)} t CO2e/ton`], ["Scope 1", `${fmt(st.hasil.scope1)} t`], ["Scope 2", `${fmt(st.hasil.scope2)} t`], ["Transportasi hulu", `${fmt(st.hasil.scope3_transport)} t`]].map(([k, v]) => (
                  <div key={k}><div className="text-neutral-500">{k}</div><div className="font-semibold">{v}</div></div>
                ))}
              </div>
            )}
          </div>
        )}

        {st?.aksi && (
          <div className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm" data-testid="aksi">
            <div className="font-semibold">{st.aksi.subjek}</div>
            {st.aksi.nomor_seri && (
              <a className="mt-2 inline-block rounded-xl bg-aksen px-3 py-1.5 font-medium text-white" href={`/api/certificates/${st.aksi.nomor_seri}`} target="_blank">
                Unduh sertifikat {st.aksi.nomor_seri}
              </a>
            )}
            <pre className="mt-3 max-h-72 overflow-auto font-sans whitespace-pre-wrap text-neutral-700">{st.aksi.isi}</pre>
          </div>
        )}

        {selesai && (
          <button onClick={() => { setId(null); setSt(null); }} className="mt-5 rounded-xl border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50">
            Kirim data lain
          </button>
        )}
      </Kartu>
    );
  }

  return (
    <Kartu>
      <h2 className="font-semibold">Kirim data emisi bulanan</h2>
      <form onSubmit={onSubmit} className="mt-4 space-y-4 text-sm">
        <input type="hidden" name="token" value={token} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="font-medium">Periode</span>
            <input type="month" name="periode" defaultValue={periodeAwal} required className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-medium">Produksi bulan ini (ton)</span>
            <input type="number" name="tonase" min="0.01" step="0.01" defaultValue={tonaseAwal ?? undefined} required className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2" />
          </label>
        </div>
        {DOKUMEN.map(([n, l]) => (
          <label key={n} className="block">
            <span className="font-medium">{l}</span>
            <input type="file" name={n} accept="application/pdf,image/png,image/jpeg,image/webp" required className="mt-1 block w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 file:mr-3 file:rounded-xl file:border-0 file:bg-tinta file:px-3 file:py-1 file:text-white" />
          </label>
        ))}
        <p className="text-neutral-500">PDF, PNG, JPG, atau WebP. Maksimal 1,3 MB per dokumen.</p>
        {galat && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-rose-700">{galat}</p>}
        <button disabled={kirim} className="rounded-xl bg-aksen px-4 py-2 font-medium text-white hover:bg-aksen disabled:opacity-60">
          {kirim ? "Mengirim…" : "Kirim untuk diaudit"}
        </button>
      </form>
    </Kartu>
  );
}
