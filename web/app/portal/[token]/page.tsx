import { notFound } from "next/navigation";
import { Judul, Kartu, Lencana, fmt, periodeLabel, statusKey } from "@/components/ui";
import { db } from "@/lib/db";
import { PERIODE_DEMO, SKENARIO } from "@/lib/demo/data";
import { KATEGORI } from "@/lib/engine";
import { vendorByToken } from "@/lib/pipeline/store";
import FormKiriman from "./FormKiriman";

export const dynamic = "force-dynamic";

export default async function Portal({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ periode?: string }> }) {
  const { token } = await params;
  const diminta = (await searchParams).periode;
  const periodeAwal = diminta && /^\d{4}-(0[1-9]|1[0-2])$/.test(diminta) ? diminta : PERIODE_DEMO;
  const vendor = await vendorByToken(token);
  if (!vendor) notFound();
  const riwayat = await db()<{ id: string; periode: string; status: string; grade: string | null; intensitas: string | null; created_at: Date }[]>`
    select s.id, s.periode, s.status, a.grade, a.intensitas, s.created_at
    from submissions s left join audit_results a on a.submission_id = s.id
    where s.vendor_id = ${vendor.id} order by s.created_at desc limit 8`;
  const contoh = SKENARIO.find((s) => s.kode === vendor.kode);

  return (
    <div>
      <Judul sub={`${vendor.kode} · ${KATEGORI[vendor.kategori]?.label ?? vendor.kategori} · ${vendor.kota} · grid ${vendor.wilayah_grid}`}>
        Portal Pemasok: {vendor.nama}
      </Judul>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FormKiriman token={token} periodeAwal={periodeAwal} tonaseAwal={contoh?.tonaseProduksi ?? null} />
        </div>
        <div className="space-y-5">
          {contoh && (
            <Kartu>
              <h2 className="font-semibold">Dokumen contoh</h2>
              <p className="mt-1 text-sm text-neutral-600">
                Dokumen sintetis untuk mencoba portal ini. Skenario: {contoh.judul.toLowerCase()}.
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {[["tagihan-pln.pdf", "Tagihan listrik PLN"], ["struk-bbm.pdf", "Struk BBM armada"], ["manifes-pengiriman.pdf", "Manifes pengiriman"]].map(([f, l]) => (
                  <li key={f}>
                    <a className="text-aksen underline" href={`/demo/${contoh.folder}/${f}`} download>{l}</a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-neutral-600">Tonase produksi untuk skenario ini: {fmt(contoh.tonaseProduksi, 0)} ton.</p>
            </Kartu>
          )}
          <Kartu>
            <h2 className="font-semibold">Riwayat kiriman</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {riwayat.map((r) => (
                  <tr key={r.id} className="border-t border-neutral-100">
                    <td className="py-1.5">{periodeLabel(r.periode)}</td>
                    <td className="text-right text-neutral-600">{r.intensitas ? `${fmt(r.intensitas, 3)} t/ton` : ""}</td>
                    <td className="text-right"><Lencana k={statusKey(r.status, r.grade)} /></td>
                  </tr>
                ))}
                {riwayat.length === 0 && <tr><td className="text-neutral-500">Belum ada kiriman.</td></tr>}
              </tbody>
            </table>
          </Kartu>
        </div>
      </div>
    </div>
  );
}
