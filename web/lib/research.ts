export type Referensi = {
  pilar: string; penulis: string; tahun: number; judul: string; jurnal: string; url: string; temuan: string[]; dipakai: string;
};

/** Data sekunder: temuan dikutip dari jurnal, bukan hasil sistem ini. */
export const REFERENSI: Referensi[] = [
  {
    pilar: "Emisi Scope 3 rantai pasok",
    penulis: "Hettler, M. & Graf-Vlachy, L.",
    tahun: 2024,
    judul: "Corporate scope 3 carbon emission reporting as an enabler of supply chain decarbonization: A systematic review and comprehensive research agenda",
    jurnal: "Business Strategy and the Environment, 33(2), 263-282",
    url: "https://doi.org/10.1002/bse.3486",
    temuan: [
      "Di banyak perusahaan, Scope 3 mencapai 75% atau lebih dari total emisi.",
      "Pelaporan Scope 3 belum umum, dan datanya lemah dalam kelengkapan, keterbandingan, dan konsistensi.",
    ],
    dipakai: "Alasan audit dimulai dari pemasok, dengan bukti primer per pemasok.",
  },
  {
    pilar: "Celah pelaporan",
    penulis: "Blanco, C., Caro, F. & Corbett, C. J.",
    tahun: 2016,
    judul: "The state of supply chain carbon footprinting: analysis of CDP disclosures by US firms",
    jurnal: "Journal of Cleaner Production, 135, 1189-1197",
    url: "https://doi.org/10.1016/j.jclepro.2016.06.132",
    temuan: [
      "Perusahaan AS rata-rata hanya melaporkan 22% dari Scope 3 penuh mereka (data CDP 2013).",
      "Tesco memperkirakan sekitar 85% jejak karbon produknya berada di hulu.",
    ],
    dipakai: "Dasar metrik cakupan: berapa pemasok yang sudah teraudit pada tiap periode.",
  },
  {
    pilar: "Verifikasi anti-greenwashing",
    penulis: "Gipper, B., Sequeira, F. & Shi, S. X.",
    tahun: 2026,
    judul: "Carbon accounting quality: Measurement and the role of assurance",
    jurnal: "Journal of Accounting and Economics, 81(2)",
    url: "https://doi.org/10.1016/j.jacceco.2025.101849",
    temuan: [
      "Assurance berkaitan dengan kualitas akuntansi karbon yang lebih tinggi, lebih sedikit kelalaian, dan lebih banyak revisi pengungkapan.",
    ],
    dipakai: "Dasar pemeriksaan konsistensi: angka terlapor dibandingkan dengan nilai yang wajar untuk volume produksi.",
  },
  {
    pilar: "Green procurement",
    penulis: "Hsu, C.-W., Kuo, T.-C., Chen, S.-H. & Hu, A. H.",
    tahun: 2013,
    judul: "Using DEMATEL to develop a carbon management model of supplier selection in green supply chain management",
    jurnal: "Journal of Cleaner Production, 56, 164-172",
    url: "https://doi.org/10.1016/j.jclepro.2011.09.012",
    temuan: ["Manajemen karbon dalam seleksi pemasok penting untuk mengurangi risiko karbon dan mendorong kolaborasi pemasok."],
    dipakai: "Dasar bonus skor tender bagi pemasok Grade A.",
  },
];
