import { ASUMSI, FACTORS, KATEGORI, type Factor } from "./factors";

export { ASUMSI, FACTORS, KATEGORI };

export type Ekstraksi = {
  pln: { kwh: number | null; periode: string | null; pelanggan: string | null; keyakinan: number };
  bbm: { literSolar: number | null; literBensin: number | null; periode: string | null; keyakinan: number };
  manifes: { tonase: number | null; jarakKm: number | null; periode: string | null; keyakinan: number };
};

export type InputAudit = {
  vendor: { nama: string; kategori: string; wilayahGrid: string };
  /** Format YYYY-MM */
  periode: string;
  tonaseProduksi: number;
  ekstraksi: Ekstraksi;
  /** Intensitas (t CO2e/ton) dari kiriman terdahulu yang lolos audit. */
  riwayatIntensitas?: number[];
  /** Temuan dari luar engine: periksa silang lapisan teks PDF dan penilaian forensik AI. */
  temuanTambahan?: Anomali[];
};

export type Anomali = {
  kode: string;
  tingkat: "tinggi" | "sedang";
  pesan: string;
};

export type Grade = "A" | "B" | "C";

export type HasilAudit = {
  status: "flagged" | "graded";
  anomali: Anomali[];
  grade: Grade | null;
  scope1: number;
  scope2: number;
  scope3Transport: number;
  /** Bagian Scope 1+2 pemasok yang menjadi Scope 3 kategori 1 pembeli. */
  scope3Kategori1: number;
  totalScope3Pembeli: number;
  /** (Scope 1 + Scope 2) / ton produksi */
  intensitas: number;
  pangsaPembeli: number;
  kwhPerTon: number | null;
  faktor: Factor[];
  bonusTender: number;
};

const r = (n: number, d = 3) => {
  const p = 10 ** d;
  return Math.round((n + Number.EPSILON) * p) / p;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(pt|cv|tbk|persero)\b\.?/g, "")
    .replace(/[^a-z0-9]/g, "");

export function namaCocok(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  return x.includes(y) || y.includes(x);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function periksaAnomali(input: InputAudit, intensitas: number | null): Anomali[] {
  const out: Anomali[] = [];
  const { ekstraksi: e, vendor, periode, tonaseProduksi } = input;
  const kat = KATEGORI[vendor.kategori];

  const dok: [string, string, number][] = [
    ["tagihan PLN", "pln", e.pln.keyakinan],
    ["struk BBM", "bbm", e.bbm.keyakinan],
    ["manifes pengiriman", "manifes", e.manifes.keyakinan],
  ];
  for (const [label, kode, k] of dok) {
    if (k < ASUMSI.keyakinanMinimum) {
      out.push({
        kode: `DOK_TIDAK_TERBACA_${kode.toUpperCase()}`,
        tingkat: "tinggi",
        pesan: `Dokumen ${label} buram atau tidak terbaca (keyakinan ekstraksi ${Math.round(k * 100)}%).`,
      });
    }
  }

  if (e.pln.kwh == null) {
    out.push({ kode: "KWH_KOSONG", tingkat: "tinggi", pesan: "Angka kWh tidak ditemukan pada tagihan PLN." });
  }
  if (e.manifes.tonase == null || e.manifes.jarakKm == null) {
    out.push({ kode: "MANIFES_KOSONG", tingkat: "tinggi", pesan: "Tonase atau jarak angkut tidak ditemukan pada manifes." });
  }
  if (e.bbm.literSolar == null && e.bbm.literBensin == null) {
    out.push({ kode: "BBM_KOSONG", tingkat: "tinggi", pesan: "Volume BBM tidak ditemukan pada struk." });
  }

  const periodeDok: [string, string | null][] = [
    ["tagihan PLN", e.pln.periode],
    ["struk BBM", e.bbm.periode],
    ["manifes pengiriman", e.manifes.periode],
  ];
  for (const [label, p] of periodeDok) {
    if (p && p !== periode) {
      out.push({
        kode: "PERIODE_TIDAK_COCOK",
        tingkat: "tinggi",
        pesan: `Periode ${label} (${p}) tidak sama dengan periode laporan (${periode}).`,
      });
    }
  }

  if (e.pln.pelanggan && !namaCocok(e.pln.pelanggan, vendor.nama)) {
    out.push({
      kode: "PELANGGAN_TIDAK_COCOK",
      tingkat: "tinggi",
      pesan: `Nama pelanggan pada tagihan PLN ("${e.pln.pelanggan}") bukan ${vendor.nama}.`,
    });
  }

  if (kat && e.pln.kwh != null && tonaseProduksi > 0) {
    const kpt = e.pln.kwh / tonaseProduksi;
    const [min, max] = kat.kwhPerTon;
    if (kpt < min) {
      out.push({
        kode: "ENERGI_TERLALU_RENDAH",
        tingkat: "tinggi",
        pesan: `Listrik ${r(kpt, 0)} kWh/ton jauh di bawah rentang wajar ${kat.label} (${min}-${max} kWh/ton). Produksi ${tonaseProduksi} ton tidak sepadan dengan energi yang dilaporkan.`,
      });
    } else if (kpt > max) {
      out.push({
        kode: "ENERGI_TERLALU_TINGGI",
        tingkat: "sedang",
        pesan: `Listrik ${r(kpt, 0)} kWh/ton di atas rentang wajar ${kat.label} (${min}-${max} kWh/ton).`,
      });
    }
  }

  if (e.manifes.tonase != null && tonaseProduksi > 0 && e.manifes.tonase > tonaseProduksi * 1.1) {
    out.push({
      kode: "KIRIM_MELEBIHI_PRODUKSI",
      tingkat: "tinggi",
      pesan: `Tonase terkirim (${e.manifes.tonase} ton) melebihi produksi yang diisi (${tonaseProduksi} ton).`,
    });
  }

  const riwayat = input.riwayatIntensitas ?? [];
  if (intensitas != null && riwayat.length >= 2) {
    const med = median(riwayat);
    if (med > 0 && intensitas < med * (1 - ASUMSI.deviasiRiwayat)) {
      out.push({
        kode: "TURUN_TAJAM_DARI_RIWAYAT",
        tingkat: "tinggi",
        pesan: `Intensitas ${r(intensitas)} t CO2e/ton turun lebih dari ${ASUMSI.deviasiRiwayat * 100}% dari median riwayat (${r(med)}) tanpa bukti perubahan proses.`,
      });
    }
  }

  return out;
}

export function tentukanGrade(kategori: string, intensitas: number): Grade {
  const kat = KATEGORI[kategori];
  if (!kat) return "B";
  if (intensitas <= kat.ambangA) return "A";
  if (intensitas > kat.ambangC) return "C";
  return "B";
}

export function jalankanAudit(input: InputAudit): HasilAudit {
  const { ekstraksi: e, vendor, tonaseProduksi } = input;
  const grid = FACTORS[`grid_${vendor.wilayahGrid}`] ?? FACTORS.grid_jamali;

  const scope1 =
    ((e.bbm.literSolar ?? 0) * FACTORS.bbm_solar.nilai + (e.bbm.literBensin ?? 0) * FACTORS.bbm_bensin.nilai) / 1000;
  const scope2 = ((e.pln.kwh ?? 0) * grid.nilai) / 1000;
  const scope3Transport = ((e.manifes.tonase ?? 0) * (e.manifes.jarakKm ?? 0) * FACTORS.truk_tkm.nilai) / 1000;

  const adaProduksi = tonaseProduksi > 0;
  const intensitas = adaProduksi ? (scope1 + scope2) / tonaseProduksi : 0;
  const pangsaPembeli = adaProduksi ? Math.min(1, (e.manifes.tonase ?? 0) / tonaseProduksi) : 0;
  const scope3Kategori1 = (scope1 + scope2) * pangsaPembeli;

  const lengkap = e.pln.kwh != null && adaProduksi;
  const anomali = [...periksaAnomali(input, lengkap ? intensitas : null), ...(input.temuanTambahan ?? [])];
  const flagged = anomali.some((a) => a.tingkat === "tinggi");
  const grade = flagged ? null : tentukanGrade(vendor.kategori, intensitas);

  return {
    status: flagged ? "flagged" : "graded",
    anomali,
    grade,
    scope1: r(scope1),
    scope2: r(scope2),
    scope3Transport: r(scope3Transport),
    scope3Kategori1: r(scope3Kategori1),
    totalScope3Pembeli: r(scope3Kategori1 + scope3Transport),
    intensitas: r(intensitas, 4),
    pangsaPembeli: r(pangsaPembeli, 4),
    kwhPerTon: e.pln.kwh != null && adaProduksi ? r(e.pln.kwh / tonaseProduksi, 1) : null,
    faktor: [grid, FACTORS.bbm_solar, FACTORS.bbm_bensin, FACTORS.truk_tkm],
    bonusTender: grade === "A" ? ASUMSI.bonusTenderGradeA : 0,
  };
}
