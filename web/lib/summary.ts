import { ASUMSI } from "./engine";
import type { BarisVendor } from "./queries";

export function hitungRingkasan(baris: BarisVendor[], diproses: number) {
  const graded = baris.filter((b) => b.status === "graded");
  const jumlah = (f: (b: BarisVendor) => string | null) => graded.reduce((s, b) => s + Number(f(b) ?? 0), 0);
  return {
    totalVendor: baris.length,
    teraudit: graded.length,
    flagged: baris.filter((b) => b.status === "flagged").length,
    belum: baris.filter((b) => !b.status).length,
    perGrade: { A: graded.filter((b) => b.grade === "A").length, B: graded.filter((b) => b.grade === "B").length, C: graded.filter((b) => b.grade === "C").length },
    scope3Kategori1: jumlah((b) => b.scope3_kategori1),
    scope3Transport: jumlah((b) => b.scope3_transport),
    totalScope3: jumlah((b) => b.total_scope3_pembeli),
    scope1Pemasok: jumlah((b) => b.scope1),
    scope2Pemasok: jumlah((b) => b.scope2),
    jamDihemat: (diproses * ASUMSI.menitManualPerKiriman) / 60,
  };
}
