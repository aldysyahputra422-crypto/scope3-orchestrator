export const PEMBELI = {
  nama: "PT Nusantara Consumer Goods",
  catatan: "Perusahaan dan pemasok dalam demo ini fiktif. Dokumen bukti adalah dokumen sintetis.",
};

export const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
