# Scope 3 Supplier Carbon & ESG Orchestrator

Audit emisi Scope 3 pemasok dari bukti primer. Pemasok mengunggah tagihan PLN, struk BBM, dan manifes pengiriman; sistem membaca angkanya, memeriksa konsistensinya, menghitung emisi, lalu menjalankan tindakan pengadaan.

Pembeli, pemasok, dan dokumen dalam demo ini fiktif.

## Alur

```text
Portal pemasok (Next.js)
  -> webhook n8n (esg_scope3_orchestrator)
  -> AI Vision (Gemini) atau ekstraktor teks PDF cadangan
  -> pemeriksaan anti-greenwashing (aturan deterministik)
  -> carbon engine (GHG Protocol: Scope 1, Scope 2, Scope 3 kategori 1 dan 4)
  -> cabang tindakan: revisi | Decarbonization Playbook | Green Vendor Certificate (PDF)
  -> email ke pemasok -> Command Center, laporan GRI 305 / IFRS S2
```

Bila n8n tidak terjangkau atau tidak mengirim hasil dalam 45 detik, server aplikasi menjalankan pipeline yang sama. Carbon engine di Code node n8n dibundel dari `web/lib/engine`, kode yang sama dengan yang diuji unit test.

## Struktur

| Folder | Isi |
|---|---|
| `web/` | Aplikasi Next.js: portal, Command Center, laporan, studi kasus, API |
| `web/lib/engine/` | Carbon engine, faktor emisi bersumber, pemeriksaan anomali, unit test |
| `n8n/` | `esg_scope3_orchestrator.json` (dibuat oleh `pnpm n8n:build`) dan kredensial SMTP demo |
| `supabase/migrations/` | Skema PostgreSQL |
| `docs/` | Rencana implementasi |

## Menjalankan lokal

```bash
cp web/.env.example web/.env.local
docker compose up -d              # PostgreSQL, Mailpit, n8n
cd web && pnpm install
pnpm db:migrate && pnpm db:seed   # skema dan 8 pemasok contoh
pnpm demo:docs                    # dokumen sintetis di public/demo
docker compose exec n8n n8n import:credentials --input=/workflows/credentials.demo.json
../scripts/n8n-reload.sh          # bangun, impor, dan publikasikan workflow
pnpm dev
```

- Aplikasi: http://localhost:3000
- n8n: http://localhost:5678
- Kotak masuk email demo (Mailpit): http://localhost:8025

`GEMINI_API_KEY` dan `EMBER_API_KEY` opsional. Tanpa kunci Gemini, dokumen PDF dibaca dari lapisan teksnya dan playbook disusun dari aturan.

## Tes

```bash
cd web && pnpm test
```

## Batasan

- Ambang grade dan rentang kWh per ton tiap kategori adalah nilai demo, bukan baku industri.
- Faktor BBM hanya menghitung CO2. Faktor truk memakai angka Pemerintah Inggris 2024 karena belum ada faktor ton.km resmi Indonesia.
- "Jam admin dihemat" memakai asumsi 45 menit per kiriman.
- Titik akhir Command Center dan laporan terbuka tanpa login karena ini demo.

## Workflow n8n

Tiga workflow dibuat oleh `web/scripts/build-n8n.ts` dan dimuat dengan `scripts/n8n-reload.sh`:

| Berkas | Isi |
|---|---|
| `n8n/esg_scope3_orchestrator.json` | Gerbang validasi, AI Vision dengan baca ulang saat keyakinan rendah, periksa silang dengan lapisan teks PDF, forensik AI, data karbon global, carbon engine, tindakan pengadaan, eskalasi tinjauan manual, simpan ke Command Center. |
| `n8n/esg_scope3_reminders.json` | Setiap hari kerja 09.00 WIB: pengingat ke pemasok yang belum mengirim dan rekap ke manajer pengadaan. |
| `n8n/esg_scope3_error_handler.json` | Eksekusi gagal dicatat ke Command Center dan kirimannya langsung diambil alih jalur cadangan. |

Penilaian forensik AI tidak menggugurkan kiriman sendirian; ia hanya mengirim kiriman ke tinjauan manual. Jalur cadangan menjalankan periksa silang yang sama tetapi tanpa forensik AI.
