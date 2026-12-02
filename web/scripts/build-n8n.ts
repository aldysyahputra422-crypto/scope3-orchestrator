/**
 * Membangun tiga workflow di n8n/: orkestrator utama, pengingat pemasok, dan penangan galat.
 * Carbon engine dibundel dari lib/engine agar n8n dan jalur cadangan memakai kode yang sama.
 */
import { buildSync } from "esbuild";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const EKSPOR = [
  "jalankanAudit", "bodyGemini", "normalkan", "teksGemini", "pesanRevisi", "promptPlaybook", "playbookCadangan", "pesanPlaybook",
  "periksaSilang", "bodyForensik", "temuanForensik", "alasanEskalasi", "pesanEskalasi", "pesanPengingat",
];
// Sandbox Code node n8n tidak meneruskan getter ekspor esbuild, jadi ekspor dikembalikan sebagai objek biasa.
const bundel = buildSync({
  entryPoints: [join(__dirname, "..", "lib", "engine", "n8n-entry.ts")],
  bundle: true, format: "iife", globalName: "E", target: "es2020", write: false, minify: false, legalComments: "none",
}).outputFiles[0].text.replace("return __toCommonJS(n8n_entry_exports);", `return { ${EKSPOR.join(", ")} };`);
if (!bundel.includes(`return { ${EKSPOR[0]}`)) throw new Error("Bundel engine berubah bentuk; periksa build-n8n.ts");

const denganEngine = (kode: string) => `// --- Engine dibundel dari web/lib/engine (jangan disunting di sini) ---\n${bundel}\n// --- Logika node ---\n${kode.trim()}\n`;

const RAHASIA = { name: "x-callback-secret", value: "={{ $env.N8N_CALLBACK_SECRET }}" };
const GEMINI_URL = "=https://generativelanguage.googleapis.com/v1beta/models/{{ $env.GEMINI_MODEL || 'gemini-3.5-flash-lite' }}:generateContent";
const KUNCI_GEMINI = [{ name: "x-goog-api-key", value: "={{ $env.GEMINI_API_KEY }}" }];
const SMTP = { smtp: { id: "scope3smtp0000001", name: "SMTP Pemasok" } };
const DARI = "ESG Procurement <esg@nusantara-cg.example>";
const MANAJER = "={{ $env.PROCUREMENT_MANAGER_EMAIL || 'manajer.pengadaan@nusantara-cg.example' }}";
const APP = "={{ $env.APP_URL_INTERNAL || 'http://host.docker.internal:3000' }}";
const ID_GALAT = "scope3errorhandl";

type Sambungan = { node: string; type: string; index: number };
type Node = { name: string; [k: string]: unknown };

function alur(id: string, name: string, settings: object = {}) {
  const nodes: Node[] = [];
  const connections: Record<string, { main: Sambungan[][] }> = {};
  const node = (name: string, type: string, typeVersion: number, x: number, y: number, parameters: object, extra: object = {}) => {
    nodes.push({ id: `${id.slice(0, 10)}-${String(nodes.length + 1).padStart(2, "0")}`, name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters, ...extra });
    return name;
  };
  const code = (name: string, x: number, y: number, js: string, engine = false) =>
    node(name, "code", 2, x, y, { jsCode: engine ? denganEngine(js) : js.trim() + "\n" });
  const post = (name: string, x: number, y: number, url: string, body: string, headers: object[], extra: object = {}) =>
    node(name, "httpRequest", 4.2, x, y, {
      method: "POST", url, sendHeaders: true, headerParameters: { parameters: headers },
      sendBody: true, specifyBody: "json", jsonBody: body, options: { timeout: 60000 },
    }, extra);
  const jika = (name: string, x: number, y: number, kiri: string) =>
    node(name, "if", 2.2, x, y, {
      conditions: {
        options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
        conditions: [{ id: "c1", leftValue: kiri, rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }],
        combinator: "and",
      },
      options: {},
    });
  const email = (name: string, x: number, y: number, kepada: string, lampiran = false) =>
    node(name, "emailSend", 2.1, x, y, {
      fromEmail: DARI, toEmail: kepada, subject: "={{ $json.subjek }}", emailFormat: "text", text: "={{ $json.isi }}",
      options: { appendAttribution: false, ...(lampiran ? { attachments: "sertifikat" } : {}) },
    }, { credentials: SMTP, onError: "continueRegularOutput" });
  const catatan = (x: number, y: number, width: number, height: number, content: string, color = 7) =>
    node(`Catatan ${nodes.length + 1}`, "stickyNote", 1, x, y, { width, height, content, color });
  /** Menyambung keluaran `dari` (indeks `keluar`) ke masukan `ke` (indeks `masuk`). */
  const sambung = (dari: string, ke: string, keluar = 0, masuk = 0) => {
    const m = (connections[dari] ??= { main: [] }).main;
    while (m.length <= keluar) m.push([]);
    m[keluar].push({ node: ke, type: "main", index: masuk });
  };
  const rantai = (...nama: string[]) => nama.forEach((n, i) => i && sambung(nama[i - 1], n));
  const tulis = (berkas: string) => {
    const workflow = {
      id, name, active: false, nodes, connections,
      settings: { executionOrder: "v1", saveDataSuccessExecution: "all", saveManualExecutions: true, ...settings },
      pinData: {},
    };
    const out = join(__dirname, "..", "..", "n8n", berkas);
    writeFileSync(out, JSON.stringify(workflow, null, 2) + "\n");
    console.log("ok", berkas, `${nodes.filter((n) => n.type !== "n8n-nodes-base.stickyNote").length} node`);
  };
  return { node, code, post, jika, email, catatan, sambung, rantai, tulis };
}

// ---------------------------------------------------------------------------------------------
// 1. Orkestrator utama
// ---------------------------------------------------------------------------------------------
{
  const { node, code, post, jika, email, catatan, sambung, rantai, tulis } = alur("scope3orchestrat", "ESG Scope 3 Orchestrator", { errorWorkflow: ID_GALAT });
  const Y = 300;
  const BODY = `$('Webhook Kiriman Pemasok').first().json.body`;
  const peristiwa = (name: string, x: number, y: number, langkah: string, detail: string, ekstra = "") =>
    post(name, x, y, `={{ ${BODY}.appUrl }}/api/internal/event`,
      `={{ JSON.stringify({ submissionId: ${BODY}.submissionId, langkah: ${langkah}, detail: ${detail}${ekstra} }) }}`, [RAHASIA], { onError: "continueRegularOutput" });

  // --- Tahap 1: gerbang masuk ---
  catatan(-60, 40, 1060, 480, "## 1. Gerbang masuk\nHanya portal yang boleh memicu workflow (rahasia bersama). Kiriman tanpa tiga dokumen, tonase, atau periode yang sah dihentikan di sini dan dicatat ke portal.", 4);
  const WEBHOOK = node("Webhook Kiriman Pemasok", "webhook", 2, 0, Y, { httpMethod: "POST", path: "scope3-intake", responseMode: "onReceived", options: {} }, { webhookId: "scope3-intake" });
  const GERBANG = code("Gerbang Keamanan + Kelengkapan", 220, Y, `
const masuk = $input.first().json;
const b = masuk.body;
// Hanya portal yang boleh memicu workflow: tanpa ini, URL dokumen milik pihak lain akan menerima rahasia callback.
// Berhenti senyap (tanpa galat) agar permintaan tak dikenal tidak memicu penangan galat dan email ke manajer.
if (!$env.N8N_CALLBACK_SECRET || masuk.headers['x-callback-secret'] !== $env.N8N_CALLBACK_SECRET) return [];
const alasan = [];
const jenis = (b.dokumen || []).map((d) => d.jenis);
for (const j of ['pln', 'bbm', 'manifes']) if (!jenis.includes(j)) alasan.push('dokumen ' + j + ' tidak ada');
for (const d of b.dokumen || []) if (!/^(application\\/pdf|image\\/(png|jpeg|webp))$/.test(d.mime)) alasan.push('format ' + d.jenis + ' tidak didukung');
if (!(b.tonaseProduksi > 0)) alasan.push('tonase produksi kosong');
if (!/^\\d{4}-\\d{2}$/.test(b.periode || '')) alasan.push('periode tidak sah');
return [{ json: { lengkap: alasan.length === 0, alasan: alasan.join('; '), executionId: $execution.id } }];`);
  const LENGKAP = jika("Kiriman Lengkap?", 440, Y, "={{ $json.lengkap }}");
  const TOLAK = peristiwa("Catat Penolakan ke Portal", 680, 420, "'n8n: kiriman ditolak gerbang validasi'", "$json.alasan");
  const MULAI = peristiwa("Catat: Lolos Gerbang Validasi", 680, 200, "'n8n: lolos gerbang validasi'", "'Eksekusi #' + $json.executionId + '; 3 dokumen lengkap'", ", executionId: $json.executionId");
  rantai(WEBHOOK, GERBANG, LENGKAP, MULAI);
  sambung(LENGKAP, TOLAK, 1);

  // --- Tahap 2: ekstraksi ---
  catatan(1040, 40, 2080, 480, "## 2. Ekstraksi multimodal\nAI Vision membaca tiap dokumen. Bila kunci AI tidak ada atau panggilan gagal, ekstraktor teks mengambil alih. Bacaan dengan keyakinan di bawah 60% dibaca ulang sekali; bacaan terbaik yang dipakai.", 5);
  const PECAH = code("Pecah per Dokumen", 1100, Y, `
const b = ${BODY};
return b.dokumen.map((d) => ({ json: { jenis: d.jenis, mime: d.mime, url: d.url, submissionId: b.submissionId } }));`);
  const UNDUH = node("Unduh Bukti dari Portal", "httpRequest", 4.2, 1300, Y, {
    url: "={{ $json.url }}", sendHeaders: true, headerParameters: { parameters: [RAHASIA] },
    options: { response: { response: { responseFormat: "file", outputPropertyName: "data" } } },
  }, { retryOnFail: true, maxTries: 3, waitBetweenTries: 1000 });
  const B64 = node("Dokumen ke Base64", "extractFromFile", 1, 1500, Y, { operation: "binaryToPropery", binaryPropertyName: "data", destinationKey: "base64", options: {} });
  const SIAP = code("Siapkan Permintaan AI Vision", 1700, Y, `
const meta = $('${PECAH}').all();
return $input.all().map((item, i) => {
  const m = meta[i].json;
  return {
    json: { jenis: m.jenis, mime: m.mime, base64: item.json.base64, geminiBody: E.bodyGemini(m.jenis, m.mime, item.json.base64), adaKunci: !!$env.GEMINI_API_KEY },
    pairedItem: { item: i },
  };
});`, true);
  const ADAKUNCI = jika("Kunci AI Vision Tersedia?", 1900, Y, "={{ $json.adaKunci }}");
  const VISION = post("AI Vision: Ekstrak Angka (Gemini)", 2120, 200, GEMINI_URL, "={{ JSON.stringify($json.geminiBody) }}", KUNCI_GEMINI,
    { onError: "continueErrorOutput", retryOnFail: true, maxTries: 2, waitBetweenTries: 2000 });
  const TEKS = post("Ekstraktor Teks Cadangan", 2120, 420, `={{ ${BODY}.appUrl }}/api/internal/extract`,
    `={{ JSON.stringify({ jenis: $('${SIAP}').item.json.jenis, mime: $('${SIAP}').item.json.mime, base64: $('${SIAP}').item.json.base64 }) }}`, [RAHASIA]);
  const GABUNG = node("Gabung Hasil Ekstraksi", "merge", 3, 2340, Y, { mode: "append" });
  const NORMAL = code("Normalkan Ekstraksi", 2540, Y, `
const ekstraksi = {};
const mesin = {};
$input.all().forEach((item, i) => {
  const jenis = $('${SIAP}').itemMatching(i).json.jenis;
  const dariAI = Array.isArray(item.json.candidates);
  ekstraksi[jenis] = E.normalkan(jenis, dariAI ? E.teksGemini(item.json) : item.json);
  mesin[jenis] = dariAI ? 'AI Vision' : 'ekstraktor teks';
});
for (const j of ['pln', 'bbm', 'manifes']) {
  if (!ekstraksi[j]) { ekstraksi[j] = E.normalkan(j, {}); mesin[j] = 'tidak terbaca'; }
}
const ulang = Object.keys(ekstraksi).filter((j) => mesin[j] === 'AI Vision' && ekstraksi[j].keyakinan < 0.6);
return [{ json: { ekstraksi, mesin, ulang, bacaUlang: 0 } }];`, true);
  const PERLUULANG = jika("Ada Bacaan Kurang Yakin?", 2740, Y, "={{ $json.ulang.length > 0 }}");
  const SIAPULANG = code("Siapkan Baca Ulang", 2940, 160, `
const dok = $('${SIAP}').all().map((i) => i.json);
return $input.first().json.ulang.map((jenis) => {
  const d = dok.find((x) => x.jenis === jenis);
  return { json: { jenis, geminiBody: E.bodyGemini(jenis, d.mime, d.base64, true) } };
});`, true);
  const VISION2 = post("AI Vision: Baca Ulang", 3140, 160, GEMINI_URL, "={{ JSON.stringify($json.geminiBody) }}", KUNCI_GEMINI, { onError: "continueRegularOutput" });
  const TERBAIK = code("Ambil Bacaan Terbaik", 3340, 160, `
const awal = $('${NORMAL}').first().json;
const ekstraksi = { ...awal.ekstraksi };
const diminta = $('${SIAPULANG}').all();
$input.all().forEach((item, i) => {
  if (!Array.isArray(item.json.candidates)) return;
  const jenis = diminta[i].json.jenis;
  const baru = E.normalkan(jenis, E.teksGemini(item.json));
  if (baru.keyakinan > ekstraksi[jenis].keyakinan) ekstraksi[jenis] = baru;
});
return [{ json: { ekstraksi, mesin: awal.mesin, bacaUlang: diminta.length } }];`, true);
  rantai(MULAI, PECAH, UNDUH, B64, SIAP, ADAKUNCI, VISION, GABUNG, NORMAL, PERLUULANG, SIAPULANG, VISION2, TERBAIK);
  sambung(ADAKUNCI, TEKS, 1);
  sambung(VISION, TEKS, 1);
  sambung(TEKS, GABUNG, 0, 1);

  // --- Tahap 3: anti-greenwashing ---
  catatan(3540, 40, 1700, 480, "## 3. Verifikasi anti-greenwashing\nBukti kedua: angka dari tampilan dokumen dibandingkan dengan lapisan teks berkas PDF. Forensik AI menilai tanda manipulasi di ketiga dokumen sekaligus. Penilaian AI tidak menggugurkan kiriman sendirian; ia mengirimnya ke tinjauan manual.", 3);
  const SIAPSILANG = code("Siapkan Periksa Silang", 3600, Y, `
const h = $input.first().json;
return $('${SIAP}').all().map((i) => ({ json: { jenis: i.json.jenis, mime: i.json.mime, base64: i.json.base64, ekstraksi: h.ekstraksi, mesin: h.mesin, bacaUlang: h.bacaUlang } }));`);
  const LAPISAN = post("Lapisan Teks PDF (Bukti Kedua)", 3800, Y, `={{ ${BODY}.appUrl }}/api/internal/extract`,
    "={{ JSON.stringify({ jenis: $json.jenis, mime: $json.mime, base64: $json.base64 }) }}", [RAHASIA], { onError: "continueRegularOutput" });
  const SILANG = code("Periksa Silang AI vs Lapisan Teks", 4000, Y, `
const dok = $('${SIAPSILANG}').all().map((i) => i.json);
const { ekstraksi, mesin, bacaUlang } = dok[0];
const teks = {};
$input.all().forEach((item, i) => {
  // Hanya bacaan AI yang punya bukti kedua; ekstraktor teks sudah membaca lapisan yang sama.
  if (!item.json.error && mesin[dok[i].jenis] === 'AI Vision') teks[dok[i].jenis] = item.json;
});
const temuanSilang = E.periksaSilang(ekstraksi, teks);
const adaKunci = !!$env.GEMINI_API_KEY;
return [{ json: {
  ekstraksi, mesin, bacaUlang, temuanSilang, dibandingkan: Object.keys(teks).length, adaKunci,
  forensikBody: adaKunci ? E.bodyForensik(dok.map((d) => ({ jenis: d.jenis, mime: d.mime, base64: d.base64 }))) : null,
} }];`, true);
  const ADAFORENSIK = jika("Forensik AI Aktif?", 4200, Y, "={{ $json.adaKunci }}");
  const FORENSIK = post("AI Forensik Dokumen (Gemini)", 4420, 200, GEMINI_URL, "={{ JSON.stringify($json.forensikBody) }}", KUNCI_GEMINI, { onError: "continueRegularOutput" });
  const RANGKUM = code("Rangkum Temuan Verifikasi", 4640, Y, `
const s = $('${SILANG}').first().json;
const f = $('${FORENSIK}').isExecuted ? E.temuanForensik($('${FORENSIK}').first().json) : { risiko: 'tidak dinilai', anomali: [] };
return [{ json: {
  ekstraksi: s.ekstraksi, mesin: s.mesin, bacaUlang: s.bacaUlang,
  temuanTambahan: [...s.temuanSilang, ...f.anomali],
  verifikasi: { dibandingkan: s.dibandingkan, selisih: s.temuanSilang.length, risikoForensik: f.risiko },
} }];`, true);
  const CATATVERIF = peristiwa("Catat Hasil Verifikasi", 4840, Y, "'n8n: verifikasi anti-greenwashing'",
    "$json.verifikasi.dibandingkan + ' dokumen dibandingkan dengan lapisan teks, ' + $json.verifikasi.selisih + ' selisih; forensik AI: risiko ' + $json.verifikasi.risikoForensik + ($json.bacaUlang ? '; ' + $json.bacaUlang + ' dokumen dibaca ulang' : '')");
  sambung(PERLUULANG, SIAPSILANG, 1);
  rantai(TERBAIK, SIAPSILANG, LAPISAN, SILANG, ADAFORENSIK, FORENSIK, RANGKUM, CATATVERIF);
  sambung(ADAFORENSIK, RANGKUM, 1);

  // --- Tahap 4: data global + carbon engine ---
  catatan(5260, 40, 1120, 480, "## 4. Data karbon global + carbon engine\nIntensitas grid Inggris (live) dan Indonesia (Ember) hanya pembanding; kegagalan API tidak menghentikan audit. Perhitungan memakai faktor ESDM/IPCC yang dikunci di engine, sama dengan yang diuji unit test.", 6);
  const UK = node("API Karbon Global (UK Grid Live)", "httpRequest", 4.2, 5320, Y, { url: "https://api.carbonintensity.org.uk/intensity", options: { timeout: 8000 } }, { onError: "continueRegularOutput" });
  const EMBER = node("Ember: Intensitas Grid Indonesia", "httpRequest", 4.2, 5520, Y, {
    url: "https://api.ember-energy.org/v1/carbon-intensity/yearly",
    sendQuery: true, queryParameters: { parameters: [{ name: "entity_code", value: "IDN" }, { name: "api_key", value: "={{ $env.EMBER_API_KEY || '' }}" }] },
    options: { timeout: 8000 },
  }, { onError: "continueRegularOutput" });
  const ENGINE = code("Carbon Engine + Anti-Greenwashing Check", 5720, Y, `
const b = ${BODY};
const v = $('${RANGKUM}').first().json;

// Data karbon global hanya pembanding; kegagalan API tidak menghentikan audit.
const benchmark = {};
const uk = $('${UK}').first().json.data?.[0];
if (uk?.intensity) benchmark.ukLive = { gPerKwh: uk.intensity.actual ?? uk.intensity.forecast, indeks: uk.intensity.index, waktu: uk.from };
const ember = $input.first().json.data;
const x = Array.isArray(ember) ? ember[ember.length - 1] : null;
if (x?.emissions_intensity_gco2_per_kwh) benchmark.emberIndonesia = { gPerKwh: x.emissions_intensity_gco2_per_kwh, tahun: Number(String(x.date).slice(0, 4)) };

const hasil = E.jalankanAudit({
  vendor: { nama: b.vendor.nama, kategori: b.vendor.kategori, wilayahGrid: b.vendor.wilayahGrid },
  periode: b.periode,
  tonaseProduksi: b.tonaseProduksi,
  ekstraksi: v.ekstraksi,
  riwayatIntensitas: b.riwayatIntensitas,
  temuanTambahan: v.temuanTambahan,
});
const cabang = hasil.status === 'flagged' ? 'revisi' : hasil.grade === 'C' ? 'playbook' : hasil.grade === 'A' ? 'sertifikat' : 'tanpa_aksi';
const konteks = {
  vendor: { nama: b.vendor.nama, kode: b.vendor.kode, kategori: b.vendor.kategori },
  periode: b.periode,
  hasil,
  tautanPortal: b.appUrlPublik + '/portal/' + b.vendor.token,
};
const alasan = E.alasanEskalasi(hasil);
const ringkas = [...new Set(Object.values(v.mesin))].join(' + ');
return [{ json: {
  submissionId: b.submissionId, appUrl: b.appUrl, email: b.vendor.email, hasil, ekstraksi: v.ekstraksi, benchmark, cabang, konteks,
  eskalasi: { perlu: alasan.length > 0, alasan },
  progres: { langkah: 'n8n: ekstraksi dan carbon engine selesai', detail: 'Ekstraksi: ' + ringkas + '; ' + (hasil.status === 'flagged' ? hasil.anomali.length + ' anomali' : 'Grade ' + hasil.grade) },
} }];`, true);
  const PROGRES = post("Catat Progres ke Portal", 5920, Y, `={{ $json.appUrl }}/api/internal/event`,
    "={{ JSON.stringify({ submissionId: $json.submissionId, langkah: $json.progres.langkah, detail: $json.progres.detail }) }}", [RAHASIA], { onError: "continueRegularOutput" });
  rantai(CATATVERIF, UK, EMBER, ENGINE, PROGRES);

  // --- Tahap 5: tindakan pengadaan ---
  catatan(6400, -100, 1240, 760, "## 5. Tindakan pengadaan tertutup\nPerlu revisi: pesan revisi berisi temuan. Grade C: Decarbonization Playbook dari AI (cadangan: aturan). Grade A: sertifikat PDF bernomor seri. Grade B: tanpa tindakan.", 4);
  const M = `$('${ENGINE}').first().json`;
  const aturan = (nilai: string, i: number) => ({
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [{ id: `r${i}`, leftValue: `={{ ${M}.cabang }}`, rightValue: nilai, operator: { type: "string", operation: "equals" } }],
      combinator: "and",
    },
    renameOutput: true,
    outputKey: nilai,
  });
  const CABANG = node("Cabang Tindakan Pengadaan", "switch", 3.2, 6460, Y, { rules: { values: ["revisi", "playbook", "sertifikat", "tanpa_aksi"].map(aturan) }, options: {} });
  const REVISI = code("Susun Permintaan Revisi", 6700, 40, `
const m = ${M};
const p = E.pesanRevisi(m.konteks);
return [{ json: { email: m.email, subjek: p.subjek, isi: p.isi, aksi: { jenis: 'revisi', subjek: p.subjek, isi: p.isi } } }];`, true);
  const PROMPT = code("Siapkan Prompt Playbook", 6700, 240, `
const m = ${M};
return [{ json: { body: { contents: [{ parts: [{ text: E.promptPlaybook(m.konteks) }] }] } } }];`, true);
  const AIPLAY = post("AI Susun Decarbonization Playbook", 6900, 240, GEMINI_URL, "={{ JSON.stringify($json.body) }}", KUNCI_GEMINI, { onError: "continueRegularOutput" });
  const PLAYBOOK = code("Susun Email Playbook", 7100, 240, `
const m = ${M};
// Bila AI tidak tersedia atau gagal, pakai playbook berbasis aturan.
const dariAI = E.teksGemini($input.first().json).trim();
const p = E.pesanPlaybook(m.konteks, dariAI || E.playbookCadangan(m.konteks));
return [{ json: { email: m.email, subjek: p.subjek, isi: p.isi, aksi: { jenis: 'playbook', subjek: p.subjek, isi: p.isi } } }];`, true);
  const SERT = post("Terbitkan Green Vendor Certificate", 6700, 460, `={{ ${M}.appUrl }}/api/internal/certificate`,
    `={{ JSON.stringify({ submissionId: ${M}.submissionId, hasil: ${M}.hasil }) }}`, [RAHASIA]);
  const LAMPIR = code("Lampirkan PDF Sertifikat", 6900, 460, `
const s = $input.first().json;
const m = ${M};
return [{
  json: { email: m.email, subjek: s.subjek, isi: s.isi, aksi: { jenis: 'sertifikat', subjek: s.subjek, isi: s.isi, nomorSeri: s.nomorSeri, pdfBase64: s.pdfBase64 } },
  binary: { sertifikat: { data: s.pdfBase64, mimeType: 'application/pdf', fileName: s.nomorSeri + '.pdf' } },
}];`);
  const EMAIL = email("Kirim Email ke Pemasok", 7360, 140, "={{ $json.email }}");
  const EMAILSERT = email("Kirim Sertifikat ke Pemasok", 7360, 460, "={{ $json.email }}", true);
  rantai(PROGRES, CABANG, REVISI, EMAIL);
  sambung(CABANG, PROMPT, 1);
  rantai(PROMPT, AIPLAY, PLAYBOOK, EMAIL);
  sambung(CABANG, SERT, 2);
  rantai(SERT, LAMPIR, EMAILSERT);

  // --- Tahap 6: eskalasi + simpan ---
  catatan(7700, 40, 1500, 480, "## 6. Eskalasi dan pencatatan\nKiriman dengan tanda manipulasi, tiga anomali tinggi atau lebih, atau Grade C dikirim ke manajer pengadaan untuk tinjauan manual. Hasil akhir ditulis ke Command Center dengan percobaan ulang.", 3);
  const PERLUESK = jika("Perlu Tinjauan Manual?", 7760, Y, `={{ ${M}.eskalasi.perlu }}`);
  const SUSUNESK = code("Susun Eskalasi", 7960, 180, `
const m = ${M};
const p = E.pesanEskalasi(m.konteks, m.eskalasi.alasan);
return [{ json: { subjek: p.subjek, isi: p.isi } }];`, true);
  const EMAILESK = email("Eskalasi ke Manajer Pengadaan", 8160, 180, MANAJER);
  const CATATESK = post("Catat Antrean Tinjauan Manual", 8360, 180, `={{ ${M}.appUrl }}/api/internal/event`,
    `={{ JSON.stringify({ submissionId: ${M}.submissionId, langkah: 'n8n: masuk antrean tinjauan manual', detail: ${M}.eskalasi.alasan.join(' ') }) }}`, [RAHASIA], { onError: "continueRegularOutput" });
  const AKHIR = code("Susun Hasil Akhir", 8620, Y, `
const m = ${M};
const sumber = { revisi: ['${REVISI}', '${EMAIL}'], playbook: ['${PLAYBOOK}', '${EMAIL}'], sertifikat: ['${LAMPIR}', '${EMAILSERT}'] }[m.cabang];
let aksi = null;
if (sumber) aksi = { ...$(sumber[0]).first().json.aksi, emailTerkirim: !$(sumber[1]).first().json.error };
return [{ json: { appUrl: m.appUrl, body: { submissionId: m.submissionId, hasil: m.hasil, ekstraksi: m.ekstraksi, benchmark: m.benchmark, aksi } } }];`);
  const SIMPAN = post("Simpan ke Command Center", 8840, Y, `={{ $json.appUrl }}/api/n8n/callback`, "={{ JSON.stringify($json.body) }}", [RAHASIA], { retryOnFail: true, maxTries: 3, waitBetweenTries: 1500 });
  sambung(EMAIL, PERLUESK);
  sambung(EMAILSERT, PERLUESK);
  sambung(CABANG, PERLUESK, 3);
  rantai(PERLUESK, SUSUNESK, EMAILESK, CATATESK, AKHIR, SIMPAN);
  sambung(PERLUESK, AKHIR, 1);

  catatan(-60, -220, 1060, 220, "## ESG Scope 3 Orchestrator\nPortal pemasok → gerbang validasi → AI Vision → verifikasi anti-greenwashing → carbon engine GHG Protocol → tindakan pengadaan → eskalasi → Command Center.\n\nDibuat oleh `web/scripts/build-n8n.ts`. Engine di Code node dibundel dari `web/lib/engine`. Galat ditangani workflow \"Penangan Galat\"; pemasok yang belum mengirim diingatkan workflow \"Pengingat Pemasok\".");
  tulis("esg_scope3_orchestrator.json");
}

// ---------------------------------------------------------------------------------------------
// 2. Pengingat pemasok (terjadwal)
// ---------------------------------------------------------------------------------------------
{
  const { node, code, post, jika, email, catatan, sambung, rantai, tulis } = alur("scope3reminders0", "ESG Scope 3 - Pengingat Pemasok", { errorWorkflow: ID_GALAT });
  void post;
  catatan(-60, 60, 1960, 520, "## Pengingat pemasok\nSetiap hari kerja pukul 09.00 WIB (atau lewat webhook berahasia): ambil pemasok tanpa kiriman pada periode berjalan, kirim pengingat berisi tautan portal, lalu kirim rekap ke manajer pengadaan.", 5);
  const JADWAL = node("Setiap Hari Kerja 09.00", "scheduleTrigger", 1.2, 0, 220, { rule: { interval: [{ field: "cronExpression", expression: "0 9 * * 1-5" }] } });
  const PICU = node("Picu dari Portal", "webhook", 2, 0, 420, { httpMethod: "POST", path: "scope3-reminders", responseMode: "onReceived", options: {} }, { webhookId: "scope3-reminders" });
  const SAH = code("Periksa Rahasia Portal", 220, 420, `
if (!$env.N8N_CALLBACK_SECRET || $input.first().json.headers['x-callback-secret'] !== $env.N8N_CALLBACK_SECRET) return [];
return [{ json: {} }];`);
  const AMBIL = node("Ambil Pemasok Belum Kirim", "httpRequest", 4.2, 460, 320, {
    url: `${APP}/api/internal/reminders`, sendHeaders: true, headerParameters: { parameters: [RAHASIA] }, options: { timeout: 20000 },
  }, { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 });
  const ADA = jika("Ada yang Belum Kirim?", 680, 320, "={{ $json.pemasok.length > 0 }}");
  const SUSUN = code("Susun Pengingat per Pemasok", 900, 220, `
const d = $input.first().json;
return d.pemasok.map((v) => {
  const p = E.pesanPengingat(v, d.periode, v.tautanPortal);
  return { json: { email: v.email, kode: v.kode, nama: v.nama, subjek: p.subjek, isi: p.isi } };
});`, true);
  const KIRIM = email("Kirim Pengingat ke Pemasok", 1120, 220, "={{ $json.email }}");
  const REKAP = code("Susun Rekap Manajer", 1340, 220, `
const d = $('${AMBIL}').first().json;
const kirim = $input.all();
const baris = d.pemasok.map((v, i) => '- ' + v.nama + ' (' + v.kode + '): ' + (kirim[i]?.json.error ? 'gagal terkirim' : 'terkirim ke ' + v.email));
return [{ json: {
  subjek: '[Rekap pengingat] ' + d.pemasok.length + ' pemasok belum mengirim data ' + d.periode,
  isi: 'Yth. Manajer Pengadaan,\\n\\nPengingat otomatis periode ' + d.periode + ':\\n' + baris.join('\\n') + '\\n\\nESG Scope 3 Orchestrator',
} }];`);
  const KEMANAJER = email("Kirim Rekap ke Manajer Pengadaan", 1560, 220, MANAJER);
  const SELESAI = node("Semua Pemasok Sudah Kirim", "noOp", 1, 900, 440, {});
  sambung(JADWAL, AMBIL);
  rantai(PICU, SAH, AMBIL, ADA, SUSUN, KIRIM, REKAP, KEMANAJER);
  sambung(ADA, SELESAI, 1);
  tulis("esg_scope3_reminders.json");
}

// ---------------------------------------------------------------------------------------------
// 3. Penangan galat
// ---------------------------------------------------------------------------------------------
{
  const { node, code, post, email, catatan, rantai, tulis } = alur(ID_GALAT, "ESG Scope 3 - Penangan Galat");
  catatan(-60, 60, 1300, 400, "## Penangan galat\nSetiap eksekusi yang gagal dicatat ke Command Center dan kirimannya langsung diambil alih engine cadangan di server aplikasi, sehingga pemasok tetap menerima hasil. Manajer pengadaan diberi tahu.", 3);
  const GALAT = node("Saat Workflow Gagal", "errorTrigger", 1, 0, 240, {});
  const RINGKAS = code("Ringkas Galat", 220, 240, `
const g = $input.first().json;
return [{ json: {
  executionId: String(g.execution?.id ?? ''), workflow: g.workflow?.name ?? '',
  node: g.execution?.lastNodeExecuted ?? '', pesan: String(g.execution?.error?.message ?? 'galat tidak dikenal').slice(0, 300),
} }];`);
  const LAPOR = post("Lapor ke Portal + Picu Jalur Cadangan", 440, 240, `${APP}/api/internal/pipeline-error`,
    "={{ JSON.stringify({ executionId: $json.executionId, node: $json.node, pesan: $json.pesan }) }}", [RAHASIA], { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000, onError: "continueRegularOutput" });
  const PESAN = code("Susun Pemberitahuan", 680, 240, `
const g = $('${RINGKAS}').first().json;
const r = $input.first().json;
return [{ json: {
  subjek: '[Galat otomasi] ' + g.workflow + ' gagal di "' + g.node + '"',
  isi: 'Eksekusi #' + g.executionId + ' gagal.\\nNode: ' + g.node + '\\nPesan: ' + g.pesan + '\\n\\n' + (r.diambilAlih ? 'Kiriman ' + r.kiriman + ' diambil alih jalur cadangan di server aplikasi.' : 'Tidak ada kiriman yang perlu diambil alih.'),
} }];`);
  const KIRIM = email("Beri Tahu Manajer Pengadaan", 900, 240, MANAJER);
  rantai(GALAT, RINGKAS, LAPOR, PESAN, KIRIM);
  tulis("esg_scope3_error_handler.json");
}
