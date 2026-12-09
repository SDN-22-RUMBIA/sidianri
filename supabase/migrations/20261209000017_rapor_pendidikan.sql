-- SIDIANRI · Rapor Pendidikan sekolah (mutu sekolah, bukan nilai murid): impor Rapor PBD, indikator, rekomendasi, fokus penguatan
-- (isi sama dengan migrasi yang diterapkan lewat Supabase: lihat riwayat migrasi "rapor_pendidikan")
create table public.rapor_pendidikan (
  id uuid primary key default gen_random_uuid(), tahun smallint not null unique, nama_sekolah text, sumber text, catatan text,
  diimpor_oleh uuid default auth.uid() references public.profil (id) on delete set null, diimpor_pada timestamptz not null default now()
);
create index rp_pengimpor_idx on public.rapor_pendidikan (diimpor_oleh);
create table public.rp_indikator (
  id uuid primary key default gen_random_uuid(), rapor_id uuid not null references public.rapor_pendidikan (id) on delete cascade,
  kode text not null, nama text not null, keterangan text, capaian text, skor numeric, skor_lalu numeric, perubahan numeric,
  urutan int not null default 0, unique (rapor_id, kode)
);
create index rpi_rapor_idx on public.rp_indikator (rapor_id, urutan);
create table public.rp_rekomendasi (
  id uuid primary key default gen_random_uuid(), rapor_id uuid not null references public.rapor_pendidikan (id) on delete cascade,
  jenis text not null default 'prioritas' check (jenis in ('prioritas', 'keseluruhan')), urutan int not null default 0, kode text,
  indikator text not null, capaian text, akar_masalah text, kegiatan text, inspirasi text, tautan text,
  fokus boolean not null default false, langkah_guru text,
  diubah_oleh uuid references public.profil (id) on delete set null, diubah_pada timestamptz not null default now()
);
create index rpr_rapor_idx on public.rp_rekomendasi (rapor_id, jenis, urutan);
create index rpr_pengubah_idx on public.rp_rekomendasi (diubah_oleh);
alter table public.rapor_pendidikan enable row level security;
alter table public.rp_indikator enable row level security;
alter table public.rp_rekomendasi enable row level security;
create policy rpd_lihat on public.rapor_pendidikan for select to authenticated using ((select private.aktif()));
create policy rpd_kelola on public.rapor_pendidikan for all to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy rpi_lihat on public.rp_indikator for select to authenticated using ((select private.aktif()));
create policy rpi_kelola on public.rp_indikator for all to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy rpr_lihat on public.rp_rekomendasi for select to authenticated using ((select private.aktif()));
create policy rpr_kelola on public.rp_rekomendasi for all to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
grant select, insert, update, delete on public.rapor_pendidikan, public.rp_indikator, public.rp_rekomendasi to authenticated, service_role;
create trigger log_rapor_pendidikan after insert or update or delete on public.rapor_pendidikan for each row execute function private.catat_log();
create trigger log_rp_rekomendasi after update on public.rp_rekomendasi for each row execute function private.catat_log();
