import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { SKENARIO, VENDORS } from "../lib/demo/data";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaPeriode = (p: string) => `${BULAN[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;
const id = (n: number) => n.toLocaleString("id-ID");

async function dokumen(judul: string, penerbit: string, baris: [string, string][], warna: [number, number, number]) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawRectangle({ x: 0, y: 762, width: 595, height: 80, color: rgb(...warna) });
  page.drawText(penerbit, { x: 40, y: 808, size: 12, font: bold, color: rgb(1, 1, 1) });
  page.drawText(judul, { x: 40, y: 782, size: 18, font: bold, color: rgb(1, 1, 1) });
  let y = 720;
  for (const [k, v] of baris) {
    page.drawText(k, { x: 40, y, size: 11, font: reg, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(`: ${v}`, { x: 220, y, size: 11, font: bold });
    y -= 26;
  }
  page.drawText("DOKUMEN SINTETIS UNTUK DEMO - bukan dokumen resmi.", { x: 40, y: 60, size: 9, font: reg, color: rgb(0.7, 0.1, 0.1) });
  return pdf.save();
}

async function main() {
  const root = join(__dirname, "..", "public", "demo");
  for (const s of SKENARIO) {
    const v = VENDORS.find((x) => x.kode === s.kode)!;
    const dir = join(root, s.folder);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "tagihan-pln.pdf"), await dokumen("TAGIHAN LISTRIK", "PLN (contoh sintetis)", [
      ["Nama Pelanggan", s.pln.pelanggan],
      ["ID Pelanggan", `5371${s.kode.replace(/\D/g, "")}20451`],
      ["Tarif / Daya", "I-3 / 555 kVA"],
      ["Alamat", `Kawasan Industri ${v.kota}`],
      ["Periode Tagihan", namaPeriode(s.pln.periode)],
      ["Total Pemakaian", `${id(s.pln.kwh)} kWh`],
    ], [0.0, 0.42, 0.62]));
    writeFileSync(join(dir, "struk-bbm.pdf"), await dokumen("REKAP STRUK BBM ARMADA", "SPBU Mitra (contoh sintetis)", [
      ["Pemilik Armada", v.nama],
      ["Periode Rekap", namaPeriode(s.bbm.periode)],
      ["Jumlah Transaksi", String(18 + Number(s.kode.slice(-1)) * 3)],
      ["Total Solar", `${id(s.bbm.solar)} L`],
      ["Total Bensin", `${id(s.bbm.bensin)} L`],
    ], [0.75, 0.15, 0.12]));
    writeFileSync(join(dir, "manifes-pengiriman.pdf"), await dokumen("MANIFES TONASE PENGIRIMAN", `${v.nama} (contoh sintetis)`, [
      ["Pengirim", v.nama],
      ["Asal", v.kota],
      ["Tujuan", s.manifes.tujuan],
      ["Periode Pengiriman", namaPeriode(s.manifes.periode)],
      ["Moda", "Truk"],
      ["Total Tonase", `${id(s.manifes.tonase)} ton`],
      ["Jarak Tempuh Rata-rata", `${id(s.manifes.km)} km`],
    ], [0.2, 0.3, 0.35]));
    console.log("ok", s.folder);
  }
}
main();
