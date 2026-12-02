import { describe, expect, it } from "vitest";
import { jalankanAudit, namaCocok, type InputAudit } from "./index";

const dasar = (): InputAudit => ({
  vendor: { nama: "PT Kemas Hijau Nusantara", kategori: "kemasan_plastik", wilayahGrid: "jamali" },
  periode: "2026-10",
  tonaseProduksi: 100,
  ekstraksi: {
    pln: { kwh: 50000, periode: "2026-10", pelanggan: "PT KEMAS HIJAU NUSANTARA", keyakinan: 0.95 },
    bbm: { literSolar: 1000, literBensin: 0, periode: "2026-10", keyakinan: 0.95 },
    manifes: { tonase: 80, jarakKm: 120, periode: "2026-10", keyakinan: 0.95 },
  },
});

describe("carbon engine", () => {
  it("menghitung Scope 1, 2, 3 dalam ton CO2e", () => {
    const h = jalankanAudit(dasar());
    expect(h.scope1).toBe(2.676); // 1000 L x 2,676 kg
    expect(h.scope2).toBe(43.5); // 50.000 kWh x 0,87 kg
    expect(h.scope3Transport).toBe(0.936); // 80 t x 120 km x 0,09752 kg
    expect(h.pangsaPembeli).toBe(0.8);
    expect(h.scope3Kategori1).toBe(36.941); // (2,676 + 43,5) x 0,8
    expect(h.totalScope3Pembeli).toBe(37.877);
    expect(h.intensitas).toBe(0.4618);
    expect(h.status).toBe("graded");
    expect(h.grade).toBe("A");
    expect(h.bonusTender).toBe(5);
  });

  it("memberi Grade C untuk intensitas tinggi", () => {
    const i = dasar();
    i.ekstraksi.pln.kwh = 140000;
    const h = jalankanAudit(i);
    expect(h.grade).toBe("C");
    expect(h.bonusTender).toBe(0);
  });

  it("memakai faktor grid wilayah vendor", () => {
    const i = dasar();
    i.vendor.wilayahGrid = "sumatera";
    expect(jalankanAudit(i).scope2).toBe(47);
  });
});

describe("anti-greenwashing", () => {
  it("menandai energi yang terlalu rendah untuk volume produksi", () => {
    const i = dasar();
    i.ekstraksi.pln.kwh = 9000;
    const h = jalankanAudit(i);
    expect(h.status).toBe("flagged");
    expect(h.grade).toBeNull();
    expect(h.anomali.map((a) => a.kode)).toContain("ENERGI_TERLALU_RENDAH");
  });

  it("menandai dokumen buram", () => {
    const i = dasar();
    i.ekstraksi.bbm.keyakinan = 0.3;
    const h = jalankanAudit(i);
    expect(h.status).toBe("flagged");
    expect(h.anomali[0].kode).toBe("DOK_TIDAK_TERBACA_BBM");
  });

  it("menandai periode dan nama pelanggan yang tidak cocok", () => {
    const i = dasar();
    i.ekstraksi.pln.periode = "2026-08";
    i.ekstraksi.pln.pelanggan = "PT Lain Sendiri";
    const kode = jalankanAudit(i).anomali.map((a) => a.kode);
    expect(kode).toContain("PERIODE_TIDAK_COCOK");
    expect(kode).toContain("PELANGGAN_TIDAK_COCOK");
  });

  it("menandai tonase kirim yang melebihi produksi", () => {
    const i = dasar();
    i.ekstraksi.manifes.tonase = 150;
    expect(jalankanAudit(i).anomali.map((a) => a.kode)).toContain("KIRIM_MELEBIHI_PRODUKSI");
  });

  it("menandai penurunan tajam terhadap riwayat", () => {
    const i = dasar();
    i.riwayatIntensitas = [0.95, 1.0, 0.9];
    expect(jalankanAudit(i).anomali.map((a) => a.kode)).toContain("TURUN_TAJAM_DARI_RIWAYAT");
  });

  it("energi berlebih hanya peringatan, tidak menahan penilaian", () => {
    const i = dasar();
    i.ekstraksi.pln.kwh = 160000;
    const h = jalankanAudit(i);
    expect(h.status).toBe("graded");
    expect(h.anomali[0].tingkat).toBe("sedang");
  });

  it("mencocokkan nama tanpa bentuk badan usaha", () => {
    expect(namaCocok("PT. Kemas Hijau Nusantara Tbk", "kemas hijau nusantara")).toBe(true);
    expect(namaCocok("PT Lain", "PT Kemas Hijau")).toBe(false);
  });
});
