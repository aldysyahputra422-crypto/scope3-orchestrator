import { PERIODE_DEMO } from "@/lib/demo/data";
import { kepatuhan } from "@/lib/queries";

export const dynamic = "force-dynamic";

const sel = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("periode") ?? "";
  const periode = /^\d{4}-\d{2}$/.test(p) ? p : PERIODE_DEMO;
  const baris = await kepatuhan(periode);
  const kepala = ["periode", "kode_vendor", "nama_vendor", "kategori", "wilayah_grid", "status", "grade", "produksi_ton",
    "scope1_tco2e", "scope2_tco2e", "intensitas_tco2e_per_ton", "scope3_kategori1_tco2e", "scope3_kategori4_transport_tco2e",
    "total_scope3_pembeli_tco2e", "anomali", "nomor_seri_sertifikat"];
  const isi = baris.map((b) => [periode, b.kode, b.nama, b.kategori, b.wilayah_grid, b.status ?? "belum_kirim", b.grade, b.tonase_produksi,
    b.scope1, b.scope2, b.intensitas, b.scope3_kategori1, b.scope3_transport, b.total_scope3_pembeli,
    (b.anomali ?? []).map((a) => a.kode).join("; "), b.nomor_seri].map(sel).join(","));
  return new Response([kepala.join(","), ...isi].join("\n") + "\n", {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="audit-scope3-${periode}.csv"` },
  });
}
