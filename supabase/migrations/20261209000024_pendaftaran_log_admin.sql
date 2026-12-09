-- 1) Pendaftaran akun guru (menunggu persetujuan admin). Diisi lewat fungsi akun-publik (service role).
create table public.pendaftaran_akun (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(btrim(nama)) between 3 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  username text check (username is null or username ~ '^[a-z0-9._]{3,30}$'),
  nip text check (char_length(nip) <= 30),
  no_wa text check (char_length(no_wa) <= 20),
  peran_diminta text[] not null default '{}' check (peran_diminta <@ array['wali_kelas', 'guru_mapel', 'kepala_sekolah']::text[]),
  keterangan text check (char_length(keterangan) <= 300),
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  alasan_tolak text check (char_length(alasan_tolak) <= 300),
  profil_id uuid references public.profil (id) on delete set null,
  diputuskan_oleh uuid references public.profil (id) on delete set null,
  diputuskan_pada timestamptz,
  dibuat_pada timestamptz not null default now()
);
create unique index pendaftaran_email_menunggu on public.pendaftaran_akun (lower(email)) where status = 'menunggu';
create index pendaftaran_status_idx on public.pendaftaran_akun (status, dibuat_pada desc);
create index pendaftaran_profil_idx on public.pendaftaran_akun (profil_id);
create index pendaftaran_pemutus_idx on public.pendaftaran_akun (diputuskan_oleh);
alter table public.pendaftaran_akun enable row level security;
create policy pa_lihat on public.pendaftaran_akun for select to authenticated using ((select private.is_admin()));
create policy pa_putuskan on public.pendaftaran_akun for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, update on public.pendaftaran_akun to authenticated;
grant select, insert, update, delete on public.pendaftaran_akun to service_role;

-- 2) Pembatas permintaan publik (daftar, lupa sandi). Hanya service role.
create table public.percobaan_publik (
  id bigint generated always as identity primary key,
  aksi text not null,
  kunci text not null,
  waktu timestamptz not null default now()
);
create index percobaan_publik_idx on public.percobaan_publik (aksi, kunci, waktu desc);
alter table public.percobaan_publik enable row level security;
grant select, insert, delete on public.percobaan_publik to service_role;

-- 3) Kata sandi sementara: guru diminta menggantinya setelah masuk
alter table public.profil add column sandi_sementara boolean not null default false;

-- 4) Log aktivitas disimpan 3 bulan; jejak permintaan publik 2 hari
create or replace function private.bersihkan_lama()
returns void language sql security definer set search_path = '' as $$
  delete from public.log_aktivitas where waktu < now() - interval '3 months';
  delete from public.percobaan_publik where waktu < now() - interval '2 days';
$$;
revoke all on function private.bersihkan_lama() from public;
select cron.schedule('sidianri-bersihkan-lama', '30 18 * * *', 'select private.bersihkan_lama()');

-- 5) Istilah "superadmin" di pesan menjadi "admin" (peran di basis data tetap 'superadmin')
do $$
declare d text;
begin
  select pg_get_functiondef('private.jaga_profil'::regproc) into d;
  d := replace(replace(d, 'mencabut peran superadmin', 'mencabut peran admin'), 'Hanya superadmin yang', 'Hanya admin yang');
  execute d;
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'proses_kenaikan' limit 1;
  d := replace(d, 'dijalankan superadmin.', 'dijalankan admin.');
  execute d;
end $$;
