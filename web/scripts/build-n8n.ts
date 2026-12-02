/**
 * Membangun n8n/esg_scope3_orchestrator.json.
 * Carbon engine dibundel dari lib/engine agar n8n dan jalur cadangan memakai kode yang sama.
 */
import { buildSync } from "esbuild";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const EKSPOR = ["jalankanAudit", "bodyGemini", "normalkan", "teksGemini", "pesanRevisi", "promptPlaybook", "playbookCadangan", "pesanPlaybook"];
// Sandbox Code node n8n tidak meneruskan getter ekspor esbuild, jadi ekspor dikembalikan sebagai objek biasa.
const bundel = buildSync({
  entryPoints: [join(__dirname, "..", "lib", "engine", "n8n-entry.ts")],
  bundle: true, format: "iife", globalName: "E", target: "es2020", write: false, minify: false, legalComments: "none",
}).outputFiles[0].text.replace("return __toCommonJS(n8n_entry_exports);", `return { ${EKSPOR.join(", ")} };`);
if (!bundel.includes(`return { ${EKSPOR[0]}`)) throw new Error("Bundel engine berubah bentuk; periksa build-n8n.ts");

const denganEngine = (kode: string) => `// --- Engine dibundel dari web/lib/engine (jangan disunting di sini) ---\n${bundel}\n// --- Logika node ---\n${kode.trim()}\n`;

const WEBHOOK = "Webhook Kiriman Pemasok";
const PECAH = "Pecah per Dokumen";
const UNDUH = "Unduh Bukti dari Portal";
const B64 = "Dokumen ke Base64";
const SIAP = "Siapkan Permintaan AI Vision";
const ADAKUNCI = "Kunci AI Vision Tersedia?";
const VISION = "AI Vision: Ekstrak Angka (Gemini)";
const TEKS = "Ekstraktor Teks Cadangan";
const GABUNG = "Gabung Hasil Ekstraksi";
const NORMAL = "Normalkan Ekstraksi";
const UK = "API Karbon Global (UK Grid Live)";
const ENGINE = "Carbon Engine + Anti-Greenwashing Check";
const PROGRES = "Catat Progres ke Portal";
const CABANG = "Cabang Tindakan Pengadaan";
const REVISI = "Susun Permintaan Revisi";
const AIPLAY = "AI Susun Decarbonization Playbook";
const PLAYBOOK = "Susun Email Playbook";
const SERT = "Terbitkan Green Vendor Certificate";
const LAMPIR = "Lampirkan PDF Sertifikat";
const EMAIL = "Kirim Email ke Pemasok";
const EMAILSERT = "Kirim Sertifikat ke Pemasok";
const AKHIR = "Susun Hasil Akhir";
const SIMPAN = "Simpan ke Command Center";

const RAHASIA = { name: "x-callback-secret", value: "={{ $env.N8N_CALLBACK_SECRET }}" };
const GEMINI_URL = "=https://generativelanguage.googleapis.com/v1beta/models/{{ $env.GEMINI_MODEL || 'gemini-2.5-flash-lite' }}:generateContent";
const SMTP = { smtp: { id: "scope3smtp0000001", name: "SMTP Pemasok" } };
const DARI = "ESG Procurement <esg@nusantara-cg.example>";

type Node = { name: string; type: string; typeVersion: number; position: [number, number]; parameters: object; [k: string]: unknown };
const nodes: Node[] = [];
let n = 0;
const node = (name: string, type: string, typeVersion: number, x: number, y: number, parameters: object, extra: object = {}) =>
  nodes.push({ id: `scope3-${String(++n).padStart(2, "0")}`, name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters, ...extra });
const code = (name: string, x: number, y: number, js: string, engine = false) =>
  node(name, "code", 2, x, y, { jsCode: engine ? denganEngine(js) : js.trim() + "\n" });
const post = (name: string, x: number, y: number, url: string, body: string, headers: object[], extra: object = {}) =>
  node(name, "httpRequest", 4.2, x, y, {
    method: "POST", url, sendHeaders: true, headerParameters: { parameters: headers },
    sendBody: true, specifyBody: "json", jsonBody: body, options: { timeout: 60000 },
  }, extra);

node(WEBHOOK, "webhook", 2, 0, 300, { httpMethod: "POST", path: "scope3-intake", responseMode: "onReceived", options: {} }, { webhookId: "scope3-intake" });

code(PECAH, 220, 300, `
const masuk = $input.first().json;
const b = masuk.body;
// Hanya portal yang boleh memicu workflow: tanpa ini, URL dokumen milik pihak lain akan menerima rahasia callback.
if (!$env.N8N_CALLBACK_SECRET || masuk.headers['x-callback-secret'] !== $env.N8N_CALLBACK_SECRET) throw new Error('Kiriman tanpa rahasia portal ditolak');
return b.dokumen.map((d) => ({ json: { jenis: d.jenis, mime: d.mime, url: d.url, submissionId: b.submissionId } }));`);

node(UNDUH, "httpRequest", 4.2, 440, 300, {
  url: "={{ $json.url }}", sendHeaders: true, headerParameters: { parameters: [RAHASIA] },
  options: { response: { response: { responseFormat: "file", outputPropertyName: "data" } } },
});

node(B64, "extractFromFile", 1, 660, 300, { operation: "binaryToPropery", binaryPropertyName: "data", destinationKey: "base64", options: {} });

code(SIAP, 880, 300, `
const meta = $('${PECAH}').all();
return $input.all().map((item, i) => {
  const m = meta[i].json;
  return {
    json: { jenis: m.jenis, mime: m.mime, base64: item.json.base64, geminiBody: E.bodyGemini(m.jenis, m.mime, item.json.base64), adaKunci: !!$env.GEMINI_API_KEY },
    pairedItem: { item: i },
  };
});`, true);

node(ADAKUNCI, "if", 2.2, 1100, 300, {
  conditions: {
    options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
    conditions: [{ id: "c1", leftValue: "={{ $json.adaKunci }}", rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }],
    combinator: "and",
  },
  options: {},
});

post(VISION, 1320, 200, GEMINI_URL, "={{ JSON.stringify($json.geminiBody) }}",
  [{ name: "x-goog-api-key", value: "={{ $env.GEMINI_API_KEY }}" }], { onError: "continueErrorOutput", retryOnFail: true, maxTries: 2, waitBetweenTries: 2000 });

post(TEKS, 1320, 420, `={{ $('${WEBHOOK}').first().json.body.appUrl }}/api/internal/extract`,
  `={{ JSON.stringify({ jenis: $('${SIAP}').item.json.jenis, mime: $('${SIAP}').item.json.mime, base64: $('${SIAP}').item.json.base64 }) }}`, [RAHASIA]);

node(GABUNG, "merge", 3, 1540, 300, { mode: "append" });

code(NORMAL, 1760, 300, `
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
return [{ json: { ekstraksi, mesin } }];`, true);

node(UK, "httpRequest", 4.2, 1980, 300, { url: "https://api.carbonintensity.org.uk/intensity", options: { timeout: 8000 } }, { onError: "continueRegularOutput" });

code(ENGINE, 2200, 300, `
const b = $('${WEBHOOK}').first().json.body;
const { ekstraksi, mesin } = $('${NORMAL}').first().json;

// Data karbon global hanya pembanding; kegagalan API tidak menghentikan audit.
const benchmark = {};
const uk = $input.first().json.data?.[0];
if (uk?.intensity) benchmark.ukLive = { gPerKwh: uk.intensity.actual ?? uk.intensity.forecast, indeks: uk.intensity.index, waktu: uk.from };
if ($env.EMBER_API_KEY) {
  try {
    const r = await this.helpers.httpRequest({ url: 'https://api.ember-energy.org/v1/carbon-intensity/yearly', qs: { entity_code: 'IDN', api_key: $env.EMBER_API_KEY }, json: true, timeout: 8000 });
    const x = r.data?.[r.data.length - 1];
    if (x) benchmark.emberIndonesia = { gPerKwh: x.emissions_intensity_gco2_per_kwh, tahun: Number(String(x.date).slice(0, 4)) };
  } catch (e) {}
}

const hasil = E.jalankanAudit({
  vendor: { nama: b.vendor.nama, kategori: b.vendor.kategori, wilayahGrid: b.vendor.wilayahGrid },
  periode: b.periode,
  tonaseProduksi: b.tonaseProduksi,
  ekstraksi,
  riwayatIntensitas: b.riwayatIntensitas,
});
const cabang = hasil.status === 'flagged' ? 'revisi' : hasil.grade === 'C' ? 'playbook' : hasil.grade === 'A' ? 'sertifikat' : 'tanpa_aksi';
const konteks = {
  vendor: { nama: b.vendor.nama, kode: b.vendor.kode, kategori: b.vendor.kategori },
  periode: b.periode,
  hasil,
  tautanPortal: b.appUrlPublik + '/portal/' + b.vendor.token,
};
const ringkas = [...new Set(Object.values(mesin))].join(' + ');
return [{ json: {
  submissionId: b.submissionId, appUrl: b.appUrl, email: b.vendor.email, hasil, ekstraksi, benchmark, cabang, konteks,
  progres: { langkah: 'n8n: ekstraksi dan carbon engine selesai', detail: 'Ekstraksi: ' + ringkas + '; ' + (hasil.status === 'flagged' ? hasil.anomali.length + ' anomali' : 'Grade ' + hasil.grade) },
} }];`, true);

post(PROGRES, 2420, 300, `={{ $json.appUrl }}/api/internal/event`,
  "={{ JSON.stringify({ submissionId: $json.submissionId, langkah: $json.progres.langkah, detail: $json.progres.detail }) }}", [RAHASIA], { onError: "continueRegularOutput" });

const aturan = (nilai: string, i: number) => ({
  conditions: {
    options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
    conditions: [{ id: `r${i}`, leftValue: `={{ $('${ENGINE}').first().json.cabang }}`, rightValue: nilai, operator: { type: "string", operation: "equals" } }],
    combinator: "and",
  },
  renameOutput: true,
  outputKey: nilai,
});
node(CABANG, "switch", 3.2, 2640, 300, { rules: { values: ["revisi", "playbook", "sertifikat", "tanpa_aksi"].map(aturan) }, options: {} });

code(REVISI, 2880, 60, `
const m = $('${ENGINE}').first().json;
const p = E.pesanRevisi(m.konteks);
return [{ json: { email: m.email, subjek: p.subjek, isi: p.isi, aksi: { jenis: 'revisi', subjek: p.subjek, isi: p.isi } } }];`, true);

code("Siapkan Prompt Playbook", 2880, 240, `
const m = $('${ENGINE}').first().json;
return [{ json: { body: { contents: [{ parts: [{ text: E.promptPlaybook(m.konteks) }] }] } } }];`, true);

post(AIPLAY, 3100, 240, GEMINI_URL, "={{ JSON.stringify($json.body) }}",
  [{ name: "x-goog-api-key", value: "={{ $env.GEMINI_API_KEY }}" }], { onError: "continueRegularOutput" });

code(PLAYBOOK, 3320, 240, `
const m = $('${ENGINE}').first().json;
// Bila AI tidak tersedia atau gagal, pakai playbook berbasis aturan.
const dariAI = E.teksGemini($input.first().json).trim();
const p = E.pesanPlaybook(m.konteks, dariAI || E.playbookCadangan(m.konteks));
return [{ json: { email: m.email, subjek: p.subjek, isi: p.isi, aksi: { jenis: 'playbook', subjek: p.subjek, isi: p.isi } } }];`, true);

post(SERT, 2880, 440, `={{ $('${ENGINE}').first().json.appUrl }}/api/internal/certificate`,
  `={{ JSON.stringify({ submissionId: $('${ENGINE}').first().json.submissionId, hasil: $('${ENGINE}').first().json.hasil }) }}`, [RAHASIA]);

code(LAMPIR, 3100, 440, `
const s = $input.first().json;
const m = $('${ENGINE}').first().json;
return [{
  json: { email: m.email, subjek: s.subjek, isi: s.isi, aksi: { jenis: 'sertifikat', subjek: s.subjek, isi: s.isi, nomorSeri: s.nomorSeri, pdfBase64: s.pdfBase64 } },
  binary: { sertifikat: { data: s.pdfBase64, mimeType: 'application/pdf', fileName: s.nomorSeri + '.pdf' } },
}];`);

const email = (name: string, x: number, y: number, lampiran: boolean) =>
  node(name, "emailSend", 2.1, x, y, {
    fromEmail: DARI, toEmail: "={{ $json.email }}", subject: "={{ $json.subjek }}", emailFormat: "text", text: "={{ $json.isi }}",
    options: { appendAttribution: false, ...(lampiran ? { attachments: "sertifikat" } : {}) },
  }, { credentials: SMTP, onError: "continueRegularOutput" });
email(EMAIL, 3560, 140, false);
email(EMAILSERT, 3560, 440, true);

code(AKHIR, 3800, 300, `
const m = $('${ENGINE}').first().json;
const sumber = { revisi: '${REVISI}', playbook: '${PLAYBOOK}', sertifikat: '${LAMPIR}' }[m.cabang];
let aksi = null;
if (sumber) {
  const email = $input.first().json;
  aksi = { ...$(sumber).first().json.aksi, emailTerkirim: !email.error };
}
return [{ json: { appUrl: m.appUrl, body: { submissionId: m.submissionId, hasil: m.hasil, ekstraksi: m.ekstraksi, benchmark: m.benchmark, aksi } } }];`);

post(SIMPAN, 4020, 300, `={{ $json.appUrl }}/api/n8n/callback`, "={{ JSON.stringify($json.body) }}", [RAHASIA], { retryOnFail: true, maxTries: 3, waitBetweenTries: 1500 });

node("Catatan", "stickyNote", 1, 0, -140, {
  width: 620, height: 200,
  content: "## ESG Scope 3 Orchestrator\nPortal pemasok → AI Vision → pemeriksaan anti-greenwashing → carbon engine GHG Protocol → tindakan pengadaan → Command Center.\n\nFile ini dibuat oleh `web/scripts/build-n8n.ts`. Carbon engine di Code node dibundel dari `web/lib/engine`, sama dengan yang diuji unit test.",
});

const ke = (node: string, index = 0) => ({ node, type: "main", index });
const connections: Record<string, { main: { node: string; type: string; index: number }[][] }> = {
  [WEBHOOK]: { main: [[ke(PECAH)]] },
  [PECAH]: { main: [[ke(UNDUH)]] },
  [UNDUH]: { main: [[ke(B64)]] },
  [B64]: { main: [[ke(SIAP)]] },
  [SIAP]: { main: [[ke(ADAKUNCI)]] },
  [ADAKUNCI]: { main: [[ke(VISION)], [ke(TEKS)]] },
  [VISION]: { main: [[ke(GABUNG, 0)], [ke(TEKS)]] },
  [TEKS]: { main: [[ke(GABUNG, 1)]] },
  [GABUNG]: { main: [[ke(NORMAL)]] },
  [NORMAL]: { main: [[ke(UK)]] },
  [UK]: { main: [[ke(ENGINE)]] },
  [ENGINE]: { main: [[ke(PROGRES)]] },
  [PROGRES]: { main: [[ke(CABANG)]] },
  [CABANG]: { main: [[ke(REVISI)], [ke("Siapkan Prompt Playbook")], [ke(SERT)], [ke(AKHIR)]] },
  [REVISI]: { main: [[ke(EMAIL)]] },
  "Siapkan Prompt Playbook": { main: [[ke(AIPLAY)]] },
  [AIPLAY]: { main: [[ke(PLAYBOOK)]] },
  [PLAYBOOK]: { main: [[ke(EMAIL)]] },
  [SERT]: { main: [[ke(LAMPIR)]] },
  [LAMPIR]: { main: [[ke(EMAILSERT)]] },
  [EMAIL]: { main: [[ke(AKHIR)]] },
  [EMAILSERT]: { main: [[ke(AKHIR)]] },
  [AKHIR]: { main: [[ke(SIMPAN)]] },
};

const workflow = {
  id: "scope3orchestrat",
  name: "ESG Scope 3 Orchestrator",
  active: false,
  nodes,
  connections,
  settings: { executionOrder: "v1", saveDataSuccessExecution: "all", saveManualExecutions: true },
  pinData: {},
};
const out = join(__dirname, "..", "..", "n8n", "esg_scope3_orchestrator.json");
writeFileSync(out, JSON.stringify(workflow, null, 2) + "\n");
console.log("ok", out, `${nodes.length} node`);
