create extension if not exists pgcrypto;

create table if not exists vendors (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  kategori text not null,
  wilayah_grid text not null,
  kota text not null,
  email text not null,
  token text not null unique
);

create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references vendors(id) on delete cascade,
  periode text not null check (periode ~ '^\d{4}-\d{2}$'),
  tonase_produksi numeric not null check (tonase_produksi > 0),
  status text not null default 'received' check (status in ('received','processing','flagged','graded','error')),
  jalur text check (jalur in ('n8n','fallback','seed')),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists submissions_vendor_periode on submissions (vendor_id, periode, created_at desc);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  jenis text not null check (jenis in ('pln','bbm','manifes')),
  nama_file text not null,
  mime text not null,
  data bytea not null
);

create table if not exists audit_results (
  submission_id uuid primary key references submissions(id) on delete cascade,
  scope1 numeric not null,
  scope2 numeric not null,
  scope3_transport numeric not null,
  scope3_kategori1 numeric not null,
  total_scope3_pembeli numeric not null,
  intensitas numeric not null,
  pangsa_pembeli numeric not null,
  grade text check (grade in ('A','B','C')),
  anomali jsonb not null default '[]',
  faktor jsonb not null default '[]',
  ekstraksi jsonb not null default '{}',
  benchmark jsonb not null default '{}'
);

create table if not exists actions (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  jenis text not null check (jenis in ('revisi','playbook','sertifikat')),
  subjek text not null,
  isi text not null,
  nomor_seri text unique,
  pdf bytea,
  email_terkirim boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists pipeline_events (
  id bigserial primary key,
  submission_id uuid not null references submissions(id) on delete cascade,
  langkah text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

-- Semua akses lewat server; tidak ada kebijakan untuk peran anon/authenticated.
alter table vendors enable row level security;
alter table submissions enable row level security;
alter table documents enable row level security;
alter table audit_results enable row level security;
alter table actions enable row level security;
alter table pipeline_events enable row level security;
