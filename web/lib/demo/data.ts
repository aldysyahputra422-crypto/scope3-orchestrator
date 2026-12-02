import { createHash } from "node:crypto";

export const PERIODE_DEMO = "2026-11";
export const RIWAYAT_PERIODE = ["2026-08", "2026-09", "2026-10"];

export type VendorSeed = {
  kode: string; nama: string; kategori: string; wilayahGrid: string; kota: string;
  /** Angka dasar bulanan untuk riwayat sintetis. */
  dasar: { ton: number; kwh: number; solar: number; bensin: number; kirimTon: number; km: number };
  /** Kiriman periode demo sudah ada di seed (false = dikirim langsung saat demo). */
  sudahKirim: boolean;
};

export const VENDORS: VendorSeed[] = [
  { kode: "V-001", nama: "PT Kemas Hijau Nusantara", kategori: "kemasan_plastik", wilayahGrid: "jamali", kota: "Cikarang", dasar: { ton: 100, kwh: 52000, solar: 1100, bensin: 0, kirimTon: 80, km: 120 }, sudahKirim: false },
  { kode: "V-002", nama: "PT Karton Prima Sumatera", kategori: "karton", wilayahGrid: "sumatera", kota: "Medan", dasar: { ton: 200, kwh: 190000, solar: 3800, bensin: 200, kirimTon: 120, km: 1900 }, sudahKirim: false },
  { kode: "V-003", nama: "PT Sawit Lestari Abadi", kategori: "minyak_nabati", wilayahGrid: "sumatera", kota: "Dumai", dasar: { ton: 500, kwh: 95000, solar: 6000, bensin: 0, kirimTon: 300, km: 1400 }, sudahKirim: false },
  { kode: "V-004", nama: "PT Surfaktan Mitra Kimia", kategori: "bahan_kimia", wilayahGrid: "jamali", kota: "Cilegon", dasar: { ton: 300, kwh: 96000, solar: 2500, bensin: 300, kirimTon: 180, km: 110 }, sudahKirim: true },
  { kode: "V-005", nama: "PT Flexipack Jaya Abadi", kategori: "kemasan_plastik", wilayahGrid: "jamali", kota: "Tangerang", dasar: { ton: 150, kwh: 190000, solar: 2600, bensin: 0, kirimTon: 100, km: 60 }, sudahKirim: true },
  { kode: "V-006", nama: "PT Kertas Boks Celebes", kategori: "karton", wilayahGrid: "sulselbar", kota: "Makassar", dasar: { ton: 120, kwh: 88000, solar: 1500, bensin: 100, kirimTon: 70, km: 1500 }, sudahKirim: true },
  { kode: "V-007", nama: "PT Nabati Murni Sejahtera", kategori: "minyak_nabati", wilayahGrid: "jamali", kota: "Gresik", dasar: { ton: 800, kwh: 70000, solar: 6000, bensin: 0, kirimTon: 500, km: 780 }, sudahKirim: true },
  { kode: "V-008", nama: "PT Oleokimia Andalas", kategori: "bahan_kimia", wilayahGrid: "sumatera", kota: "Padang", dasar: { ton: 250, kwh: 60000, solar: 1500, bensin: 0, kirimTon: 150, km: 1300 }, sudahKirim: true },
];

/** Token tautan pemasok untuk demo: deterministik agar tautan di halaman depan stabil. */
export const tokenDemo = (kode: string) =>
  createHash("sha256").update(`scope3-demo:${kode}`).digest("hex").slice(0, 24);

export const emailDemo = (kode: string) => `esg.${kode.toLowerCase().replace("-", "")}@pemasok.example`;

export type Skenario = {
  kode: string; judul: string; harapan: string; folder: string; tonaseProduksi: number;
  pln: { kwh: number; periode: string; pelanggan: string };
  bbm: { solar: number; bensin: number; periode: string };
  manifes: { tonase: number; km: number; periode: string; tujuan: string };
};

/** Tiga kiriman yang dipakai video demo. Angka dipilih agar hasilnya A, C, dan Flagged. */
export const SKENARIO: Skenario[] = [
  {
    kode: "V-001", judul: "Patuh dan rendah emisi", harapan: "Grade A, sertifikat terbit", folder: "v001-grade-a", tonaseProduksi: 100,
    pln: { kwh: 50000, periode: PERIODE_DEMO, pelanggan: "PT KEMAS HIJAU NUSANTARA" },
    bbm: { solar: 1000, bensin: 0, periode: PERIODE_DEMO },
    manifes: { tonase: 80, km: 120, periode: PERIODE_DEMO, tujuan: "DC Cibitung" },
  },
  {
    kode: "V-002", judul: "Emisi tinggi", harapan: "Grade C, playbook dikirim", folder: "v002-grade-c", tonaseProduksi: 200,
    pln: { kwh: 230000, periode: PERIODE_DEMO, pelanggan: "PT KARTON PRIMA SUMATERA" },
    bbm: { solar: 4000, bensin: 250, periode: PERIODE_DEMO },
    manifes: { tonase: 120, km: 1900, periode: PERIODE_DEMO, tujuan: "DC Cibitung" },
  },
  {
    kode: "V-003", judul: "Data tidak konsisten", harapan: "Flagged, permintaan revisi", folder: "v003-flagged", tonaseProduksi: 500,
    pln: { kwh: 9000, periode: PERIODE_DEMO, pelanggan: "CV SAWIT MAKMUR SENTOSA" },
    bbm: { solar: 5800, bensin: 0, periode: PERIODE_DEMO },
    manifes: { tonase: 300, km: 1400, periode: "2026-09", tujuan: "DC Cibitung" },
  },
];
