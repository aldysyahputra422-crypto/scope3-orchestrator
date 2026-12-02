export type Factor = {
  kode: string;
  label: string;
  nilai: number;
  satuan: string;
  sumber: string;
  tahun: number;
  url: string;
  catatan?: string;
};

const DJK_2019 =
  "Ditjen Ketenagalistrikan ESDM, Faktor Emisi GRK Sistem Ketenagalistrikan Tahun 2019 (combined margin ex-post, OM 0,5 / BM 0,5)";
const DJK_URL = "https://gatrik.esdm.go.id/frontend/download_index?kode_category=emisi_pl";
const IPCC =
  "IPCC 2006 Guidelines Vol. 2 (faktor emisi CO2 dan nilai kalor bersih default); massa jenis adalah asumsi";
const IPCC_URL = "https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html";

export const FACTORS: Record<string, Factor> = {
  grid_jamali: {
    kode: "grid_jamali",
    label: "Listrik grid Jawa-Madura-Bali",
    nilai: 0.87,
    satuan: "kg CO2/kWh",
    sumber: DJK_2019,
    tahun: 2019,
    url: DJK_URL,
  },
  grid_sumatera: {
    kode: "grid_sumatera",
    label: "Listrik grid Sumatera",
    nilai: 0.94,
    satuan: "kg CO2/kWh",
    sumber: DJK_2019,
    tahun: 2019,
    url: DJK_URL,
  },
  grid_sulselbar: {
    kode: "grid_sulselbar",
    label: "Listrik grid Sulselbar",
    nilai: 0.78,
    satuan: "kg CO2/kWh",
    sumber: DJK_2019,
    tahun: 2019,
    url: DJK_URL,
  },
  bbm_solar: {
    kode: "bbm_solar",
    label: "Solar (diesel)",
    // 0,84 kg/L x 43,0 MJ/kg x 74,1 g CO2/MJ
    nilai: 2.676,
    satuan: "kg CO2/liter",
    sumber: IPCC,
    tahun: 2006,
    url: IPCC_URL,
    catatan: "74,1 t CO2/TJ x 43,0 TJ/Gg x 0,84 kg/L. Hanya CO2.",
  },
  bbm_bensin: {
    kode: "bbm_bensin",
    label: "Bensin",
    // 0,74 kg/L x 44,3 MJ/kg x 69,3 g CO2/MJ
    nilai: 2.272,
    satuan: "kg CO2/liter",
    sumber: IPCC,
    tahun: 2006,
    url: IPCC_URL,
    catatan: "69,3 t CO2/TJ x 44,3 TJ/Gg x 0,74 kg/L. Hanya CO2.",
  },
  truk_tkm: {
    kode: "truk_tkm",
    label: "Angkutan truk (semua HGV, muatan rata-rata)",
    nilai: 0.09752,
    satuan: "kg CO2e/ton.km",
    sumber: "UK Government GHG Conversion Factors 2024, Freighting goods",
    tahun: 2024,
    url: "https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2024",
    catatan: "Faktor Inggris dipakai karena belum ada faktor ton.km resmi Indonesia.",
  },
};

export type Kategori = {
  kode: string;
  label: string;
  /** Rentang wajar konsumsi listrik per ton produk (kWh/ton). Asumsi demo. */
  kwhPerTon: [number, number];
  /** Ambang intensitas (t CO2e/ton): <= a = Grade A, > c = Grade C. Kebijakan internal demo. */
  ambangA: number;
  ambangC: number;
};

export const KATEGORI: Record<string, Kategori> = {
  kemasan_plastik: { kode: "kemasan_plastik", label: "Kemasan plastik", kwhPerTon: [400, 1500], ambangA: 0.6, ambangC: 1.1 },
  karton: { kode: "karton", label: "Kertas & karton", kwhPerTon: [300, 1200], ambangA: 0.5, ambangC: 0.95 },
  minyak_nabati: { kode: "minyak_nabati", label: "Minyak nabati olahan", kwhPerTon: [60, 400], ambangA: 0.12, ambangC: 0.3 },
  bahan_kimia: { kode: "bahan_kimia", label: "Bahan kimia & surfaktan", kwhPerTon: [150, 900], ambangA: 0.3, ambangC: 0.7 },
};

export const ASUMSI = {
  /** Menit kerja admin per kiriman bila diolah manual di spreadsheet. Asumsi, dapat diubah. */
  menitManualPerKiriman: 45,
  /** Bonus skor tender untuk pemegang sertifikat Grade A. Kebijakan demo. */
  bonusTenderGradeA: 5,
  keyakinanMinimum: 0.6,
  deviasiRiwayat: 0.4,
};
