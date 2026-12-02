-- Menghubungkan kiriman dengan eksekusi n8n agar workflow penangan galat tahu kiriman mana yang gagal.
alter table submissions add column if not exists n8n_execution_id text;
create index if not exists submissions_n8n_execution on submissions (n8n_execution_id);
