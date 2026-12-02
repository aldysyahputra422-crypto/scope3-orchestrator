# Rencana Implementasi — Scope 3 Supplier Carbon & ESG Orchestrator

Status: disetujui pengguna (blueprint) pada 2026-12-02. Dokumen ini adalah keluaran fase *writing-plans*.

## Keputusan yang sudah disepakati
- n8n Community Edition berjalan di mesin pengembang (Docker); video demo direkam di sana.
- Situs live punya jalur cadangan: bila webhook n8n tidak terjangkau, pipeline yang sama dijalankan di server Next.js.
- Pesan ke pemasok lewat email (SMTP). Demo lokal memakai Mailpit agar kotak masuk terlihat di video.
- Antarmuka Bahasa Indonesia.
- Dokumen demo (tagihan PLN, struk BBM, manifes) sintetis dan diberi label demikian.
- "Jam admin dihemat" adalah asumsi yang dapat diubah, bukan angka jurnal.

## Struktur repo
```
web/        Next.js (App Router, TypeScript, Tailwind)
  lib/engine/   carbon engine + anomaly check + grading (TS murni, diuji Vitest)
  lib/pipeline/ ekstraksi AI, orkestrasi cadangan, email, sertifikat PDF
  app/          portal pemasok, command center, studi kasus, API
n8n/        esg_scope3_orchestrator.json (+ skrip build yang menyuntik engine ke Code node)
supabase/   migrasi SQL + seed
demo/       dokumen sintetis, skrip Playwright perekam video
docs/       PLAN.md, SPEC.md, REFERENCES.md
docker-compose.yml  n8n + Mailpit
```
Satu sumber kebenaran: `web/lib/engine` dibundel (esbuild) ke Code node n8n, sehingga jalur n8n dan jalur cadangan menghitung angka yang identik.

## Model data (Postgres/Supabase)
- `vendors` (id, kode, nama, kategori, wilayah_grid, email, token_portal, pangsa_pembeli)
- `submissions` (id, vendor_id, periode, tonase_produksi, status: received|processing|flagged|graded, jalur: n8n|fallback)
- `documents` (submission_id, jenis: pln|bbm|manifes, path, hasil_ekstraksi jsonb, keyakinan)
- `audit_results` (submission_id, scope1, scope2, scope3_transport, alokasi_pembeli, intensitas, grade, anomali jsonb, faktor_emisi jsonb)
- `actions` (submission_id, jenis: revisi|playbook|sertifikat, isi, nomor_seri, terkirim_pada)
- `emission_factors` (kode, nilai, satuan, sumber, tahun, url)
RLS aktif di semua tabel; akses hanya lewat server (service role).

## Aturan hitung
- Scope 1 = liter BBM × faktor BBM (solar, bensin).
- Scope 2 = kWh × faktor grid wilayah (Ditjen Gatrik ESDM); pembanding global dari Ember API dan UK Carbon Intensity API.
- Scope 3 kat. 4 (transportasi hulu) = ton × km × faktor truk.
- Scope 3 kat. 1 pembeli = (Scope 1 + Scope 2 pemasok) × pangsa produksi untuk pembeli.
- Intensitas = total tCO2e / ton produk → Grade A/B/C dengan ambang per kategori.
- Anomali (deterministik): kWh/ton di luar rentang kategori; deviasi > ambang terhadap riwayat vendor; periode/nama pelanggan dokumen tidak cocok; keyakinan ekstraksi rendah; liter BBM tidak sepadan dengan ton-km.

## Tahapan
1. Spesifikasi, skema, seed vendor, tabel faktor emisi bersumber.
2. Engine + anomaly check + unit test.
3. Portal pemasok (tautan unik, unggah 3 dokumen, status audit).
4. Workflow n8n: Webhook → unduh → AI Vision → anomaly → faktor global → engine → Switch → aksi → callback.
5. Aksi tertutup: email revisi, playbook AI, sertifikat PDF bernomor seri + bonus skor tender.
6. Command center + ekspor ringkasan GRI 305 / IFRS S2 + halaman studi kasus.
7. Deploy live.
8. Skrip Playwright end-to-end + rekaman video.

## Verifikasi sebelum rilis
- Peringkat kuartil tiap jurnal dicek di SJR sebelum tampil di halaman studi kasus.
- Faktor emisi dikunci ke dokumen resmi terbaru, tiap baris menyimpan URL sumber.
