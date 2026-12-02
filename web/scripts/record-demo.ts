/**
 * Demo end-to-end yang direkam otomatis.
 * Prasyarat: docker compose up, workflow n8n terpublikasi, `pnpm dev` berjalan, pemilik n8n sudah dibuat.
 * Jalankan: pnpm demo:record  ->  demo/scope3-demo.webm (dan .mp4 bila ffmpeg tersedia)
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { SKENARIO, tokenDemo } from "../lib/demo/data";

const APP = process.env.APP_URL || "http://localhost:3000";
const N8N = process.env.N8N_URL || "http://localhost:5678";
const MAILPIT = process.env.MAILPIT_URL || "http://localhost:8025";
const N8N_EMAIL = process.env.N8N_DEMO_EMAIL || "demo@scope3.local";
const N8N_PASSWORD = process.env.N8N_DEMO_PASSWORD || "";
const OUT = join(__dirname, "..", "..", "demo");
const TMP = join(OUT, ".tmp");
const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function teks(page: Page, judul: string, ms = 2600) {
  await page.evaluate((t) => {
    let el = document.getElementById("__demo_caption");
    if (!el) {
      el = document.createElement("div");
      el.id = "__demo_caption";
      el.style.cssText =
        "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;background:rgba(6,40,28,.94);color:#fff;" +
        "font:600 22px/1.35 system-ui,sans-serif;padding:14px 26px;border-radius:10px;max-width:78vw;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.35)";
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, judul);
  await jeda(ms);
}

async function kirim(page: Page, i: number) {
  const s = SKENARIO[i];
  const dir = join(__dirname, "..", "public", "demo", s.folder);
  await page.goto(`${APP}/portal/${tokenDemo(s.kode)}`);
  await teks(page, `Pemasok ${s.kode} membuka tautan uniknya. Skenario: ${s.judul.toLowerCase()}.`);
  await page.fill('input[name="tonase"]', String(s.tonaseProduksi));
  await page.setInputFiles('input[name="pln"]', join(dir, "tagihan-pln.pdf"));
  await jeda(500);
  await page.setInputFiles('input[name="bbm"]', join(dir, "struk-bbm.pdf"));
  await jeda(500);
  await page.setInputFiles('input[name="manifes"]', join(dir, "manifes-pengiriman.pdf"));
  await teks(page, "Tiga bukti primer diunggah: tagihan PLN, struk BBM, dan manifes pengiriman.");
  await page.click('button:has-text("Kirim untuk diaudit")');
  await teks(page, "Kiriman masuk ke webhook n8n. Status audit diperbarui langsung.", 1500);
  await page.waitForSelector('[data-testid="hasil"]', { timeout: 90_000 });
  await page.waitForSelector('[data-testid="aksi"]', { timeout: 30_000 });
  await teks(page, `Hasil: ${s.harapan}.`, 3500);
  await page.locator('[data-testid="aksi"]').scrollIntoViewIfNeeded();
  await jeda(3000);
}

async function main() {
  if (!N8N_PASSWORD) throw new Error("Isi N8N_DEMO_PASSWORD (kata sandi pemilik n8n lokal).");
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  // Keadaan awal yang sama setiap kali: seed ulang dan kosongkan kotak masuk.
  execFileSync("pnpm", ["-s", "db:seed"], { cwd: join(__dirname, ".."), stdio: "ignore" });
  await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" });

  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: TMP, size: { width: 1920, height: 1080 } },
    locale: "id-ID",
  });
  const page = await ctx.newPage();

  // Masuk ke n8n lebih dulu agar layar login tidak muncul di tengah demo.
  await page.goto(`${N8N}/signin`);
  await page.fill('input[name="emailOrLdapLoginId"], input[name="email"], input[type="email"]', N8N_EMAIL);
  await page.fill('input[type="password"]', N8N_PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => !u.pathname.includes("signin"), { timeout: 30_000 });

  await page.goto(APP);
  await teks(page, "Scope 3 Supplier Carbon & ESG Orchestrator: audit emisi pemasok dari bukti primer.", 3500);

  await page.goto(`${APP}/command-center`);
  await teks(page, "Sebelum: 5 dari 8 pemasok sudah teraudit untuk November 2026. Tiga belum mengirim.", 4500);

  await kirim(page, 0);

  await page.goto(`${N8N}/workflow/scope3orchestrat/executions`);
  await page.waitForLoadState("networkidle").catch(() => {});
  // Tutup saran bawaan n8n, lalu perbesar kanvas agar nama node terbaca.
  await page.getByText("Ignore for all workflows").first().click({ timeout: 4000 }).catch(() => {});
  await page.getByRole("button", { name: "Ignore for all workflows" }).click({ timeout: 4000 }).catch(() => {});
  for (let k = 0; k < 3; k++) {
    await page.locator('[data-test-id="zoom-in-button"]').click({ timeout: 3000 }).catch(() => {});
    await jeda(400);
  }
  await jeda(1500);
  await teks(page, "Eksekusi langsung di n8n: AI Vision, pemeriksaan anti-greenwashing, carbon engine, lalu cabang tindakan.", 6000);

  await kirim(page, 1);
  await kirim(page, 2);

  await page.goto(MAILPIT);
  await jeda(1500);
  await teks(page, "Kotak masuk pemasok: sertifikat PDF, Decarbonization Playbook, dan permintaan revisi terkirim otomatis.", 5000);
  await page.locator("text=Green Vendor Certificate").first().click().catch(() => {});
  await jeda(3500);

  await page.goto(`${APP}/command-center`);
  await teks(page, "Sesudah: 7 dari 8 pemasok teraudit, satu perlu revisi. Total Scope 3 dan peta kepatuhan ikut berubah.", 6000);

  await page.goto(`${APP}/laporan`);
  await teks(page, "Ringkasan audit dipetakan ke GRI 305 dan IFRS S2, dengan sumber tiap faktor emisi.", 4000);
  await page.mouse.wheel(0, 700);
  await jeda(3000);

  await page.goto(`${APP}/studi-kasus`);
  await teks(page, "Landasan literatur: data sekunder dari jurnal tentang Scope 3, kualitas pelaporan, dan green procurement.", 5000);

  await ctx.close();
  await browser.close();

  const webm = join(OUT, "scope3-demo.webm");
  renameSync(join(TMP, readdirSync(TMP).find((f) => f.endsWith(".webm"))!), webm);
  rmSync(TMP, { recursive: true, force: true });
  const mp4 = join(OUT, "scope3-demo.mp4");
  const ff = spawnSync("ffmpeg", ["-y", "-i", webm, "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4], { stdio: "ignore" });
  console.log("ok", ff.status === 0 ? mp4 : webm);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
