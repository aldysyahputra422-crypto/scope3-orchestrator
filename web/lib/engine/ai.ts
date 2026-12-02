import type { Anomali, Ekstraksi, HasilAudit } from "./index";

export type JenisDokumen = "pln" | "bbm" | "manifes";

export const LABEL_DOKUMEN: Record<JenisDokumen, string> = {
  pln: "Tagihan listrik PLN",
  bbm: "Struk BBM armada",
  manifes: "Manifes tonase pengiriman",
};

const SKEMA: Record<JenisDokumen, string> = {
  pln: '{"kwh": number|null, "periode": "YYYY-MM"|null, "pelanggan": string|null, "keyakinan": number}',
  bbm: '{"literSolar": number|null, "literBensin": number|null, "periode": "YYYY-MM"|null, "keyakinan": number}',
  manifes: '{"tonase": number|null, "jarakKm": number|null, "periode": "YYYY-MM"|null, "keyakinan": number}',
};

export function promptVision(jenis: JenisDokumen): string {
  return [
    `Anda auditor ESG. Dokumen terlampir seharusnya ${LABEL_DOKUMEN[jenis]} dari pemasok di Indonesia.`,
    "Ekstrak angka persis seperti tertulis. Angka Indonesia memakai titik sebagai pemisah ribuan dan koma sebagai desimal; kembalikan sebagai number biasa.",
    "Jangan menebak: isi null bila angka tidak terlihat.",
    "keyakinan adalah 0 sampai 1: seberapa jelas dokumen terbaca dan seberapa yakin dokumen ini asli dan sesuai jenisnya. Beri di bawah 0,6 bila buram, terpotong, bukan jenis dokumen yang diminta, atau tampak diubah.",
    "Label atau cap \"dokumen sintetis\" atau \"demo\" bukan tanda manipulasi dan tidak boleh menurunkan keyakinan.",
    `Balas hanya JSON dengan bentuk: ${SKEMA[jenis]}`,
  ].join("\n");
}

const BACA_ULANG = "Bacaan pertama dokumen ini kurang yakin. Baca ulang angka demi angka, perhatikan satuan, lalu nilai keyakinan sekali lagi.";

export function bodyGemini(jenis: JenisDokumen, mime: string, base64: string, bacaUlang = false) {
  const teks = bacaUlang ? `${promptVision(jenis)}\n${BACA_ULANG}` : promptVision(jenis);
  return {
    contents: [{ parts: [{ text: teks }, { inline_data: { mime_type: mime, data: base64 } }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  };
}

export function teksGemini(resp: unknown): string {
  const r = resp as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return r?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
}

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
const per = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}$/.test(v) ? v : null);
const key = (v: unknown): number => {
  const n = num(v);
  return n == null ? 0 : Math.max(0, Math.min(1, n));
};

/** Menormalkan keluaran model (atau ekstraktor teks) menjadi satu bagian Ekstraksi. */
export function normalkan(jenis: JenisDokumen, mentah: unknown): Ekstraksi[JenisDokumen] {
  let o: Record<string, unknown> = {};
  if (typeof mentah === "string") {
    try {
      o = JSON.parse(mentah.replace(/^```(?:json)?|```$/g, "").trim());
    } catch {
      o = {};
    }
  } else if (mentah && typeof mentah === "object") {
    o = mentah as Record<string, unknown>;
  }
  if (jenis === "pln") {
    return {
      kwh: num(o.kwh),
      periode: per(o.periode),
      pelanggan: typeof o.pelanggan === "string" ? o.pelanggan : null,
      keyakinan: key(o.keyakinan),
    };
  }
  if (jenis === "bbm") {
    return { literSolar: num(o.literSolar), literBensin: num(o.literBensin), periode: per(o.periode), keyakinan: key(o.keyakinan) };
  }
  return { tonase: num(o.tonase), jarakKm: num(o.jarakKm), periode: per(o.periode), keyakinan: key(o.keyakinan) };
}

const ANGKA: Record<JenisDokumen, [string, string][]> = {
  pln: [["kwh", "kWh"]],
  bbm: [["literSolar", "liter solar"], ["literBensin", "liter bensin"]],
  manifes: [["tonase", "ton"], ["jarakKm", "km"]],
};

/**
 * Membandingkan angka yang dibaca AI dari tampilan dokumen dengan lapisan teks PDF.
 * Selisih di atas 2% berarti tampilan dan isi berkas tidak sama: tanda dokumen disunting.
 */
export function periksaSilang(ai: Ekstraksi, teks: Partial<Ekstraksi>): Anomali[] {
  const out: Anomali[] = [];
  for (const jenis of Object.keys(ANGKA) as JenisDokumen[]) {
    const a = ai[jenis] as Record<string, unknown>;
    const t = teks[jenis] as Record<string, unknown> | undefined;
    if (!t) continue;
    for (const [kunci, satuan] of ANGKA[jenis]) {
      const x = a[kunci];
      const y = t[kunci];
      if (typeof x !== "number" || typeof y !== "number") continue;
      if (Math.abs(x - y) > 0.02 * Math.max(Math.abs(x), Math.abs(y))) {
        out.push({
          kode: `ANGKA_TIDAK_KONSISTEN_${jenis.toUpperCase()}`,
          tingkat: "tinggi",
          pesan: `Angka pada tampilan ${LABEL_DOKUMEN[jenis]} (${x.toLocaleString("id-ID")} ${satuan}) berbeda dari lapisan teks berkas (${y.toLocaleString("id-ID")} ${satuan}); dokumen diduga disunting.`,
        });
      }
    }
  }
  return out;
}

export function bodyForensik(dokumen: { jenis: JenisDokumen; mime: string; base64: string }[]) {
  const teks = [
    "Anda auditor forensik dokumen ESG. Tiga bukti terlampir berasal dari satu pemasok untuk satu periode: " + dokumen.map((d) => LABEL_DOKUMEN[d.jenis]).join(", ") + ".",
    "Cari tanda manipulasi: angka ditimpa atau ditempel, font atau perataan tidak seragam pada angka kunci, total tidak sama dengan rincian, tanggal atau nama yang saling bertentangan antar dokumen.",
    "Label \"dokumen sintetis\" atau \"demo\" bukan tanda manipulasi. Jangan menebak: bila tidak ada tanda yang jelas, risiko rendah dan tanda kosong.",
    'Balas hanya JSON: {"risiko": "rendah" | "sedang" | "tinggi", "tanda": string[]}',
  ].join("\n");
  return {
    contents: [{ parts: [{ text: teks }, ...dokumen.map((d) => ({ inline_data: { mime_type: d.mime, data: d.base64 } }))] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  };
}

/** Penilaian AI tidak menggugurkan kiriman sendirian: tingkat "sedang" mengirimnya ke tinjauan manual. */
export function temuanForensik(resp: unknown): { risiko: string; anomali: Anomali[] } {
  let o: { risiko?: unknown; tanda?: unknown } = {};
  try {
    o = JSON.parse(teksGemini(resp).replace(/^```(?:json)?|```$/g, "").trim());
  } catch {}
  const risiko = typeof o.risiko === "string" ? o.risiko : "tidak dinilai";
  const tanda = Array.isArray(o.tanda) ? o.tanda.filter((t): t is string => typeof t === "string").slice(0, 3) : [];
  if (risiko !== "tinggi" || !tanda.length) return { risiko, anomali: [] };
  return { risiko, anomali: [{ kode: "INDIKASI_MANIPULASI_AI", tingkat: "sedang", pesan: `Forensik AI menilai risiko manipulasi tinggi: ${tanda.join("; ")}` }] };
}

/** Kiriman yang butuh keputusan manusia, bukan hanya balasan otomatis ke pemasok. */
export function alasanEskalasi(hasil: HasilAudit): string[] {
  const out: string[] = [];
  const kode = hasil.anomali.map((a) => a.kode);
  if (kode.some((k) => k.startsWith("ANGKA_TIDAK_KONSISTEN"))) out.push("Angka pada tampilan dokumen berbeda dari lapisan teks berkas.");
  if (kode.includes("INDIKASI_MANIPULASI_AI")) out.push("Forensik AI menilai risiko manipulasi dokumen tinggi.");
  if (hasil.anomali.filter((a) => a.tingkat === "tinggi").length >= 3) out.push("Tiga atau lebih anomali tingkat tinggi dalam satu kiriman.");
  if (hasil.grade === "C") out.push("Grade C: intensitas emisi di atas ambang kategori, perlu rencana perbaikan sebelum tender berikutnya.");
  return out;
}

const BULAN: Record<string, string> = {
  januari: "01", februari: "02", maret: "03", april: "04", mei: "05", juni: "06",
  juli: "07", agustus: "08", september: "09", oktober: "10", november: "11", desember: "12",
};

/** Ekstraktor cadangan tanpa AI: membaca lapisan teks PDF. Dokumen tanpa teks dianggap tidak terbaca. */
export function ekstrakDariTeks(jenis: JenisDokumen, teks: string): Ekstraksi[JenisDokumen] {
  const t = teks.replace(/\s+/g, " ");
  const angka = (re: RegExp) => {
    const m = t.match(re);
    return m ? num(m[1]) : null;
  };
  let periode: string | null = t.match(/\b(20\d{2}-\d{2})\b/)?.[1] ?? null;
  if (!periode) {
    const m = t.toLowerCase().match(/(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(20\d{2})/);
    if (m) periode = `${m[2]}-${BULAN[m[1]]}`;
  }
  if (jenis === "pln") {
    // Baris total didahulukan agar rincian per tarif (LWBP/WBP) tidak terbaca sebagai total.
    const kwh = angka(/(?:total|jumlah)\s+pemakaian[^0-9]{0,30}([\d.,]+)\s*kwh/i) ?? angka(/pemakaian[^0-9]{0,30}([\d.,]+)\s*kwh/i);
    const pelanggan = t.match(/nama pelanggan\s*:?\s*(.+?)\s+(?:id pelanggan|tarif|alamat|periode)/i)?.[1] ?? null;
    return { kwh, periode, pelanggan, keyakinan: kwh != null ? 0.9 : 0.2 };
  }
  if (jenis === "bbm") {
    const literSolar = angka(/total solar[^0-9]{0,20}([\d.,]+)\s*l/i);
    const literBensin = angka(/total bensin[^0-9]{0,20}([\d.,]+)\s*l/i);
    return { literSolar, literBensin, periode, keyakinan: literSolar != null || literBensin != null ? 0.9 : 0.2 };
  }
  const tonase = angka(/total tonase[^0-9]{0,20}([\d.,]+)\s*ton/i);
  const jarakKm = angka(/jarak[^0-9]{0,30}([\d.,]+)\s*km/i);
  return { tonase, jarakKm, periode, keyakinan: tonase != null && jarakKm != null ? 0.9 : 0.2 };
}

export type KonteksPesan = {
  vendor: { nama: string; kode: string; kategori: string };
  periode: string;
  hasil: HasilAudit;
  tautanPortal: string;
};

const f = (n: number, d = 2) => n.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

export function pesanRevisi(k: KonteksPesan): { subjek: string; isi: string } {
  const butir = k.hasil.anomali.map((a, i) => `${i + 1}. ${a.pesan}`).join("\n");
  return {
    subjek: `[Perlu revisi] Data emisi ${k.periode} - ${k.vendor.nama}`,
    isi: `Yth. Tim ${k.vendor.nama} (${k.vendor.kode}),

Kiriman data emisi periode ${k.periode} belum dapat kami terima. Pemeriksaan konsistensi otomatis menemukan hal berikut:

${butir}

Mohon unggah ulang bukti yang benar dan terbaca melalui portal pemasok:
${k.tautanPortal}

Kiriman ini belum masuk perhitungan Scope 3 dan belum memengaruhi skor tender Anda.

Hormat kami,
ESG & Strategic Procurement`,
  };
}

export function promptPlaybook(k: KonteksPesan): string {
  const h = k.hasil;
  return `Anda konsultan dekarbonisasi industri. Susun Decarbonization Playbook berbahasa Indonesia untuk pemasok berikut. Pakai hanya angka yang diberikan; jangan mengarang angka penghematan atau biaya.

Pemasok: ${k.vendor.nama} (kategori ${k.vendor.kategori})
Periode: ${k.periode}
Scope 1 (BBM): ${h.scope1} t CO2e
Scope 2 (listrik): ${h.scope2} t CO2e
Transportasi hulu: ${h.scope3Transport} t CO2e
Intensitas: ${h.intensitas} t CO2e per ton produk (Grade C)
Listrik per ton produk: ${h.kwhPerTon} kWh

Format: teks polos tanpa markdown. Mulai dengan satu kalimat diagnosis sumber emisi terbesar. Lalu 4 sampai 5 langkah bernomor, diurutkan dari sumber emisi terbesar, masing-masing satu sampai dua kalimat yang konkret untuk pabrik kategori ini. Tutup dengan satu kalimat tentang bukti yang harus diunggah bulan depan. Maksimal 220 kata.`;
}

/** Playbook cadangan tanpa AI: aturan deterministik berdasarkan sumber emisi terbesar. */
export function playbookCadangan(k: KonteksPesan): string {
  const h = k.hasil;
  const total = h.scope1 + h.scope2;
  const porsiListrik = total > 0 ? Math.round((h.scope2 / total) * 100) : 0;
  const listrikDominan = h.scope2 >= h.scope1;
  const langkahListrik = [
    "Audit energi tingkat mesin: pasang sub-meter pada tiga beban terbesar (motor, kompresor, pemanas) untuk menemukan pemborosan saat idle.",
    "Pasang variable speed drive pada motor dan kompresor yang bekerja dengan beban berubah-ubah, dan perbaiki kebocoran udara tekan.",
    "Ajukan PLTS atap atau sertifikat energi terbarukan (REC) PLN untuk sebagian pemakaian listrik.",
  ];
  const langkahBbm = [
    "Catat konsumsi BBM per kendaraan dan per genset; hentikan pemakaian genset saat pasokan PLN tersedia.",
    "Ganti forklift dan kendaraan dalam pabrik berbahan bakar solar dengan unit listrik saat peremajaan.",
  ];
  const langkah = listrikDominan ? [...langkahListrik, ...langkahBbm.slice(0, 1)] : [...langkahBbm, ...langkahListrik.slice(0, 2)];
  langkah.push("Konsolidasikan muatan pengiriman agar truk berangkat penuh dan kurangi perjalanan kosong.");
  return `Diagnosis: ${listrikDominan ? "listrik" : "BBM"} adalah sumber emisi terbesar (${listrikDominan ? porsiListrik : 100 - porsiListrik}% dari Scope 1 dan 2), dengan intensitas ${f(h.intensitas, 3)} t CO2e per ton produk.

${langkah.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Bulan depan, unggah tagihan PLN, struk BBM, dan manifes terbaru agar penurunan intensitas dapat diverifikasi.`;
}

export function pesanPlaybook(k: KonteksPesan, playbook: string): { subjek: string; isi: string } {
  return {
    subjek: `[Grade C] Decarbonization Playbook ${k.periode} - ${k.vendor.nama}`,
    isi: `Yth. Tim ${k.vendor.nama} (${k.vendor.kode}),

Data emisi periode ${k.periode} sudah terverifikasi. Intensitas Anda ${f(k.hasil.intensitas, 3)} t CO2e per ton produk, masuk Grade C (emisi tinggi).

DECARBONIZATION PLAYBOOK

${playbook.trim()}

Status audit dapat dilihat di portal pemasok:
${k.tautanPortal}

Hormat kami,
ESG & Strategic Procurement`,
  };
}

export function pesanSertifikat(k: KonteksPesan, nomorSeri: string, tautanPdf: string): { subjek: string; isi: string } {
  return {
    subjek: `[Grade A] Green Vendor Certificate ${nomorSeri} - ${k.vendor.nama}`,
    isi: `Yth. Tim ${k.vendor.nama} (${k.vendor.kode}),

Selamat. Data emisi periode ${k.periode} terverifikasi dengan intensitas ${f(k.hasil.intensitas, 3)} t CO2e per ton produk, masuk Grade A.

Digital Green Vendor Certificate telah diterbitkan.
Nomor seri audit: ${nomorSeri}
Bonus skor tender: +${k.hasil.bonusTender} poin pada periode pengadaan berikutnya
Unduh sertifikat: ${tautanPdf}

Hormat kami,
ESG & Strategic Procurement`,
  };
}

export function pesanEskalasi(k: KonteksPesan, alasan: string[]): { subjek: string; isi: string } {
  const h = k.hasil;
  const status = h.status === "flagged" ? "Perlu revisi (ditahan dari perhitungan Scope 3)" : `Grade ${h.grade}`;
  const temuan = h.anomali.length ? h.anomali.map((a, i) => `${i + 1}. [${a.tingkat}] ${a.pesan}`).join("\n") : "Tidak ada anomali.";
  return {
    subjek: `[Tinjauan manual] ${k.vendor.nama} - ${k.periode}`,
    isi: `Yth. Manajer Pengadaan,

Kiriman ${k.vendor.nama} (${k.vendor.kode}) periode ${k.periode} masuk antrean tinjauan manual.

Status otomatis: ${status}
Intensitas: ${f(h.intensitas, 3)} t CO2e per ton produk
Scope 3 pembeli: ${f(h.totalScope3Pembeli)} t CO2e

Alasan eskalasi:
${alasan.map((a) => `- ${a}`).join("\n")}

Temuan pemeriksaan:
${temuan}

Pemasok sudah menerima balasan otomatis. Keputusan tender atau audit lapangan tetap di tangan tim pengadaan.

ESG Scope 3 Orchestrator`,
  };
}

export function pesanPengingat(v: { nama: string; kode: string }, periode: string, tautanPortal: string): { subjek: string; isi: string } {
  return {
    subjek: `[Pengingat] Data emisi ${periode} belum kami terima - ${v.nama}`,
    isi: `Yth. Tim ${v.nama} (${v.kode}),

Kami belum menerima data emisi periode ${periode}. Mohon unggah tagihan listrik PLN, struk BBM armada, dan manifes tonase pengiriman melalui portal pemasok:
${tautanPortal}

Pemasok tanpa data teraudit tidak memperoleh bobot skor hijau pada tender periode berikutnya.

Hormat kami,
ESG & Strategic Procurement`,
  };
}
