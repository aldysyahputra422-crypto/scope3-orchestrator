import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { KATEGORI, type HasilAudit } from "../engine";
import { PEMBELI } from "../site";

export async function buatSertifikat(p: {
  nomorSeri: string; vendor: { nama: string; kode: string; kategori: string; kota: string };
  periode: string; hasil: HasilAudit; tautanVerifikasi: string;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Green Vendor Certificate ${p.nomorSeri}`);
  const page = pdf.addPage([842, 595]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const hijau = rgb(0.06, 0.36, 0.25);
  const abu = rgb(0.35, 0.38, 0.4);
  const { width: w, height: h } = page.getSize();

  page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(0.97, 0.98, 0.96) });
  page.drawRectangle({ x: 24, y: 24, width: w - 48, height: h - 48, borderColor: hijau, borderWidth: 3 });
  page.drawRectangle({ x: 34, y: 34, width: w - 68, height: h - 68, borderColor: hijau, borderWidth: 0.7 });

  const tengah = (t: string, y: number, size: number, font = reg, color = rgb(0.1, 0.12, 0.13)) =>
    page.drawText(t, { x: (w - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color });

  tengah(PEMBELI.nama.toUpperCase(), h - 86, 11, bold, abu);
  tengah("DIGITAL GREEN VENDOR CERTIFICATE", h - 132, 28, bold, hijau);
  tengah("Diberikan kepada", h - 176, 12, reg, abu);
  tengah(p.vendor.nama, h - 216, 30, bold);
  tengah(`${p.vendor.kode}  |  ${KATEGORI[p.vendor.kategori]?.label ?? p.vendor.kategori}  |  ${p.vendor.kota}`, h - 240, 11, reg, abu);
  tengah(`atas data emisi periode ${p.periode} yang lolos verifikasi bukti primer dan masuk`, h - 282, 13);
  tengah("GRADE A", h - 326, 34, bold, hijau);

  const kol = [
    ["Intensitas", `${p.hasil.intensitas.toFixed(3)} t CO2e/ton`],
    ["Scope 1", `${p.hasil.scope1.toFixed(2)} t CO2e`],
    ["Scope 2", `${p.hasil.scope2.toFixed(2)} t CO2e`],
    ["Bonus skor tender", `+${p.hasil.bonusTender} poin`],
  ];
  const lebar = (w - 160) / kol.length;
  kol.forEach(([k, v], i) => {
    const x = 80 + i * lebar;
    page.drawText(k, { x, y: 196, size: 9, font: reg, color: abu });
    page.drawText(v, { x, y: 176, size: 15, font: bold });
  });

  page.drawLine({ start: { x: 80, y: 150 }, end: { x: w - 80, y: 150 }, thickness: 0.5, color: abu });
  page.drawText(`Nomor seri audit: ${p.nomorSeri}`, { x: 80, y: 124, size: 12, font: bold });
  page.drawText(`Diterbitkan: ${new Date().toISOString().slice(0, 10)}`, { x: 80, y: 106, size: 10, font: reg, color: abu });
  page.drawText(`Verifikasi: ${p.tautanVerifikasi}`, { x: 80, y: 90, size: 9, font: reg, color: abu });
  page.drawText(
    "Metode: GHG Protocol; faktor grid Ditjen Ketenagalistrikan ESDM 2019; faktor BBM IPCC 2006. Dokumen demo, pembeli dan pemasok fiktif.",
    { x: 80, y: 64, size: 8, font: reg, color: abu },
  );
  return pdf.save();
}
