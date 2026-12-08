-- SIDIANRI · Fase 1 Fondasi
-- Skema inti: sekolah, profil (pengguna + peran), tahun ajaran, semester,
-- rombel, siswa, anggota_rombel, mapel, pengampu, log_aktivitas.
-- Semua tabel memakai Row Level Security per peran.

create extension if not exists pgcrypto;
create schema if not exists private;
grant usage on schema private to authenticated;

-- ── Jenis data ────────────────────────────────────────────────
create type public.peran as enum ('superadmin', 'kepala_sekolah', 'wali_kelas', 'guru_mapel');
create type public.jenis_kelamin as enum ('L', 'P');
create type public.status_siswa as enum ('aktif', 'lulus', 'pindah', 'keluar');
create type public.keputusan_akhir as enum ('naik', 'tinggal', 'lulus');
create type public.kelompok_mapel as enum ('umum', 'muatan_lokal', 'pilihan');

-- ── Fungsi bantu umum ─────────────────────────────────────────
create or replace function private.set_diubah()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.diubah_pada := now();
  return new;
end $$;

-- ── Sekolah (satu baris) ──────────────────────────────────────
create table public.sekolah (
  id smallint primary key default 1 check (id = 1),
  nama text not null,
  npsn text,
  nss text,
  status text default 'Negeri',
  akreditasi text,
  alamat text,
  desa text,
  kecamatan text,
  kabupaten text,
  provinsi text,
  kode_pos text,
  telepon text,
  email text,
  website text,
  kepala_nama text,
  kepala_nip text,
  logo_path text,
  logo_pemda_path text,
  kop_baris1 text,
  kop_baris2 text,
  kop_baris3 text,
  kertas text not null default 'F4' check (kertas in ('A4', 'F4')),
  margin_mm smallint not null default 20 check (margin_mm between 5 and 50),
  modul jsonb not null default '{"p5": true, "rapor_pendidikan": true, "surat": true, "sertifikat": true}',
  diubah_pada timestamptz not null default now()
);
create trigger sekolah_diubah before update on public.sekolah
  for each row execute function private.set_diubah();

-- ── Profil pengguna (terhubung ke auth.users) ─────────────────
create table public.profil (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null default '',
  email text,
  nip text,
  no_wa text,
  jabatan text,
  peran public.peran[] not null default '{}',
  izin text[] not null default '{}',          -- tugas tambahan: guru_asuh, koordinator_p5
  aktif boolean not null default false,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create trigger profil_diubah before update on public.profil
  for each row execute function private.set_diubah();
create index profil_peran_idx on public.profil using gin (peran);

-- ── Tahun ajaran dan semester ─────────────────────────────────
create table public.tahun_ajaran (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique check (nama ~ '^\d{4}/\d{4}$'),
  aktif boolean not null default false,
  dibuat_pada timestamptz not null default now()
);
create unique index tahun_ajaran_satu_aktif on public.tahun_ajaran (aktif) where aktif;

create table public.semester (
  id uuid primary key default gen_random_uuid(),
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  nomor smallint not null check (nomor in (1, 2)),
  aktif boolean not null default false,
  tanggal_mulai date,
  tanggal_selesai date,
  tanggal_rapor date,
  batas_input date,
  kunci_otomatis date,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (tahun_ajaran_id, nomor),
  check (tanggal_selesai is null or tanggal_mulai is null or tanggal_selesai >= tanggal_mulai)
);
create unique index semester_satu_aktif on public.semester (aktif) where aktif;
create trigger semester_diubah before update on public.semester
  for each row execute function private.set_diubah();

-- ── Rombel ────────────────────────────────────────────────────
create table public.rombel (
  id uuid primary key default gen_random_uuid(),
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete restrict,
  tingkat smallint not null check (tingkat between 1 and 6),
  nama text not null,
  fase text generated always as (case when tingkat <= 2 then 'A' when tingkat <= 4 then 'B' else 'C' end) stored,
  wali_kelas_id uuid references public.profil (id) on delete set null,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (tahun_ajaran_id, nama)
);
create index rombel_ta_idx on public.rombel (tahun_ajaran_id);
create index rombel_wali_idx on public.rombel (wali_kelas_id);
create trigger rombel_diubah before update on public.rombel
  for each row execute function private.set_diubah();

-- ── Siswa (permanen, NISN sebagai kunci) ──────────────────────
create table public.siswa (
  id uuid primary key default gen_random_uuid(),
  nisn text unique check (nisn is null or nisn ~ '^\d{10}$'),
  nis text,
  nik text,
  nama text not null,
  nama_panggilan text,
  jk public.jenis_kelamin,
  tempat_lahir text,
  tanggal_lahir date,
  agama text,
  anak_ke smallint,
  status_keluarga text,
  pendidikan_sebelumnya text,
  alamat text,
  rt text,
  rw text,
  dusun text,
  desa text,
  kecamatan text,
  kode_pos text,
  hp text,
  nama_ayah text,
  pekerjaan_ayah text,
  nama_ibu text,
  pekerjaan_ibu text,
  alamat_ortu text,
  telp_ortu text,
  nama_wali text,
  pekerjaan_wali text,
  alamat_wali text,
  telp_wali text,
  tanggal_masuk date,
  diterima_di_kelas smallint check (diterima_di_kelas between 1 and 6),
  status public.status_siswa not null default 'aktif',
  foto_path text,
  data_dapodik jsonb not null default '{}',   -- kolom Dapodik lain yang belum punya tempat
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index siswa_nama_idx on public.siswa (lower(nama));
create index siswa_dibuat_oleh_idx on public.siswa (dibuat_oleh);
create trigger siswa_diubah before update on public.siswa
  for each row execute function private.set_diubah();

-- ── Anggota rombel (penghubung riwayat lintas tahun) ──────────
create table public.anggota_rombel (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  no_absen smallint,
  keputusan public.keputusan_akhir,
  dibuat_pada timestamptz not null default now(),
  unique (rombel_id, siswa_id)
);
create index anggota_rombel_siswa_idx on public.anggota_rombel (siswa_id);

-- ── Mapel (master) ────────────────────────────────────────────
create table public.mapel (
  id uuid primary key default gen_random_uuid(),
  kode text unique,
  nama text not null,
  singkatan text,
  kelompok public.kelompok_mapel not null default 'umum',
  urutan smallint not null default 99,
  kktp smallint not null default 70 check (kktp between 0 and 100),
  tingkat smallint[] not null default '{1,2,3,4,5,6}',
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create trigger mapel_diubah before update on public.mapel
  for each row execute function private.set_diubah();

-- ── Pengampu (guru × mapel × rombel × semester) ───────────────
create table public.pengampu (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  guru_id uuid references public.profil (id) on delete set null,
  urutan smallint,            -- urutan cetak di rapor kelas ini (kosong = ikut master)
  kktp smallint check (kktp between 0 and 100),   -- kosong = ikut master
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (rombel_id, mapel_id, semester_id)
);
create index pengampu_mapel_idx on public.pengampu (mapel_id);
create index pengampu_semester_idx on public.pengampu (semester_id);
create index pengampu_guru_idx on public.pengampu (guru_id);
create trigger pengampu_diubah before update on public.pengampu
  for each row execute function private.set_diubah();

-- ── Log aktivitas ─────────────────────────────────────────────
create table public.log_aktivitas (
  id bigint generated always as identity primary key,
  waktu timestamptz not null default now(),
  pengguna_id uuid default auth.uid(),
  tabel text not null,
  aksi text not null,
  baris_id text,
  data_lama jsonb,
  data_baru jsonb
);
create index log_aktivitas_waktu_idx on public.log_aktivitas (waktu desc);
create index log_aktivitas_tabel_idx on public.log_aktivitas (tabel, baris_id);

create or replace function private.catat_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.log_aktivitas (pengguna_id, tabel, aksi, baris_id, data_lama, data_baru)
  values (
    auth.uid(), tg_table_name, lower(tg_op),
    coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id')),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger log_sekolah after insert or update or delete on public.sekolah for each row execute function private.catat_log();
create trigger log_profil after insert or update or delete on public.profil for each row execute function private.catat_log();
create trigger log_tahun_ajaran after insert or update or delete on public.tahun_ajaran for each row execute function private.catat_log();
create trigger log_semester after insert or update or delete on public.semester for each row execute function private.catat_log();
create trigger log_rombel after insert or update or delete on public.rombel for each row execute function private.catat_log();
create trigger log_siswa after insert or update or delete on public.siswa for each row execute function private.catat_log();
create trigger log_anggota_rombel after insert or update or delete on public.anggota_rombel for each row execute function private.catat_log();
create trigger log_mapel after insert or update or delete on public.mapel for each row execute function private.catat_log();
create trigger log_pengampu after insert or update or delete on public.pengampu for each row execute function private.catat_log();

-- ── Fungsi peran (dipakai RLS) ────────────────────────────────
create or replace function private.aktif()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()) and aktif);
$$;

create or replace function private.punya_peran(p public.peran)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()) and aktif and p = any (peran));
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.punya_peran('superadmin');
$$;

create or replace function private.is_pimpinan()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.punya_peran('superadmin') or private.punya_peran('kepala_sekolah');
$$;

-- rombel yang diwalikan pengguna ini
create or replace function private.rombel_wali()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.rombel r
  where r.wali_kelas_id = (select auth.uid()) and private.aktif();
$$;

-- rombel yang diwalikan ATAU diajar pengguna ini
create or replace function private.rombel_terkait()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.rombel r
  where r.wali_kelas_id = (select auth.uid()) and private.aktif()
  union
  select p.rombel_id from public.pengampu p
  where p.guru_id = (select auth.uid()) and private.aktif();
$$;

create or replace function private.siswa_terkait()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select ar.siswa_id from public.anggota_rombel ar
  where ar.rombel_id in (select private.rombel_terkait());
$$;

create or replace function private.siswa_wali()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select ar.siswa_id from public.anggota_rombel ar
  where ar.rombel_id in (select private.rombel_wali());
$$;

create or replace function private.is_wali()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select private.rombel_wali());
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ── Profil otomatis saat akun dibuat ──────────────────────────
-- Akun pertama di sistem otomatis menjadi superadmin aktif.
-- Akun berikutnya dibuat oleh superadmin lewat fungsi kelola-pengguna,
-- yang mengisi app_metadata.sidianri (tidak bisa diisi dari pendaftaran biasa).
-- Akun lain yang mendaftar sendiri tetap nonaktif tanpa peran.
create or replace function private.akun_baru()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_app_meta_data -> 'sidianri', '{}');
  pertama boolean := not exists (select 1 from public.profil);
  daftar_peran public.peran[];
begin
  if pertama then
    daftar_peran := array['superadmin']::public.peran[];
  elsif meta ? 'peran' then
    select coalesce(array_agg(x::public.peran), '{}') into daftar_peran
    from jsonb_array_elements_text(meta -> 'peran') x;
  else
    daftar_peran := '{}';
  end if;

  insert into public.profil (id, email, nama, nip, no_wa, peran, aktif)
  values (
    new.id,
    new.email,
    coalesce(meta ->> 'nama', new.raw_user_meta_data ->> 'nama', split_part(new.email, '@', 1)),
    meta ->> 'nip',
    meta ->> 'no_wa',
    daftar_peran,
    pertama or (meta ? 'peran')
  );
  return new;
end $$;

create trigger akun_baru after insert on auth.users
  for each row execute function private.akun_baru();

-- Non-admin hanya boleh mengubah nama, NIP, nomor WA di profilnya sendiri.
create or replace function private.jaga_profil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then
    -- Admin tidak boleh mencabut peran superadmin miliknya sendiri (cegah terkunci).
    if new.id = (select auth.uid()) and not ('superadmin' = any (new.peran) and new.aktif) then
      raise exception 'Anda tidak dapat mencabut peran superadmin atau menonaktifkan akun sendiri.';
    end if;
    return new;
  end if;
  if new.peran is distinct from old.peran or new.izin is distinct from old.izin
     or new.aktif is distinct from old.aktif or new.email is distinct from old.email then
    raise exception 'Hanya superadmin yang dapat mengubah peran, izin, status, atau email.';
  end if;
  return new;
end $$;
create trigger jaga_profil before update on public.profil
  for each row execute function private.jaga_profil();

-- Dipanggil halaman login sebelum masuk: apakah perlu membuat admin pertama?
create or replace function public.status_awal()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ada_pengguna', exists (select 1 from public.profil),
    'nama_sekolah', (select nama from public.sekolah where id = 1)
  );
$$;
revoke all on function public.status_awal() from public;
grant execute on function public.status_awal() to anon, authenticated;

-- Peran efektif pengguna saat ini (untuk menyusun menu)
create or replace function public.akses_saya()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'peran', coalesce((select to_jsonb(peran) from public.profil where id = (select auth.uid())), '[]'),
    'aktif', private.aktif(),
    'rombel_wali', coalesce((select jsonb_agg(x) from private.rombel_wali() x), '[]'),
    'rombel_terkait', coalesce((select jsonb_agg(x) from private.rombel_terkait() x), '[]')
  );
$$;
revoke all on function public.akses_saya() from public, anon;
grant execute on function public.akses_saya() to authenticated;

-- ── Row Level Security ────────────────────────────────────────
alter table public.sekolah enable row level security;
alter table public.profil enable row level security;
alter table public.tahun_ajaran enable row level security;
alter table public.semester enable row level security;
alter table public.rombel enable row level security;
alter table public.siswa enable row level security;
alter table public.anggota_rombel enable row level security;
alter table public.mapel enable row level security;
alter table public.pengampu enable row level security;
alter table public.log_aktivitas enable row level security;

revoke all on all tables in schema public from anon;

-- sekolah
create policy sekolah_lihat on public.sekolah for select to authenticated using ((select private.aktif()));
create policy sekolah_tambah on public.sekolah for insert to authenticated with check ((select private.is_admin()));
create policy sekolah_ubah on public.sekolah for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- profil
create policy profil_lihat on public.profil for select to authenticated
  using (id = (select auth.uid()) or (select private.aktif()));
create policy profil_ubah on public.profil for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

-- tahun_ajaran
create policy ta_lihat on public.tahun_ajaran for select to authenticated using ((select private.aktif()));
create policy ta_tambah on public.tahun_ajaran for insert to authenticated with check ((select private.is_admin()));
create policy ta_ubah on public.tahun_ajaran for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy ta_hapus on public.tahun_ajaran for delete to authenticated using ((select private.is_admin()));

-- semester (kepala sekolah boleh mengubah tanggal rapor dan batas kunci)
create policy smt_lihat on public.semester for select to authenticated using ((select private.aktif()));
create policy smt_tambah on public.semester for insert to authenticated with check ((select private.is_admin()));
create policy smt_ubah on public.semester for update to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy smt_hapus on public.semester for delete to authenticated using ((select private.is_admin()));

-- rombel
create policy rombel_lihat on public.rombel for select to authenticated using ((select private.aktif()));
create policy rombel_tambah on public.rombel for insert to authenticated with check ((select private.is_admin()));
create policy rombel_ubah on public.rombel for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy rombel_hapus on public.rombel for delete to authenticated using ((select private.is_admin()));

-- mapel (wali kelas boleh menambah mapel baru)
create policy mapel_lihat on public.mapel for select to authenticated using ((select private.aktif()));
create policy mapel_tambah on public.mapel for insert to authenticated
  with check ((select private.is_admin()) or (select private.is_wali()));
create policy mapel_ubah on public.mapel for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy mapel_hapus on public.mapel for delete to authenticated using ((select private.is_admin()));

-- pengampu (wali kelas mengatur pengampu dan urutan di kelasnya)
create policy pengampu_lihat on public.pengampu for select to authenticated using ((select private.aktif()));
create policy pengampu_tambah on public.pengampu for insert to authenticated
  with check ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));
create policy pengampu_ubah on public.pengampu for update to authenticated
  using ((select private.is_admin()) or rombel_id in (select private.rombel_wali()))
  with check ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));
create policy pengampu_hapus on public.pengampu for delete to authenticated
  using ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));

-- siswa
create policy siswa_lihat on public.siswa for select to authenticated
  using ((select private.is_pimpinan()) or id in (select private.siswa_terkait())
         or (dibuat_oleh = (select auth.uid()) and (select private.aktif())));
create policy siswa_tambah on public.siswa for insert to authenticated
  with check ((select private.is_admin()) or (select private.is_wali()));
create policy siswa_ubah on public.siswa for update to authenticated
  using ((select private.is_admin()) or id in (select private.siswa_wali()))
  with check ((select private.is_admin()) or id in (select private.siswa_wali()));
create policy siswa_hapus on public.siswa for delete to authenticated using ((select private.is_admin()));

-- anggota_rombel
create policy ar_lihat on public.anggota_rombel for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy ar_tambah on public.anggota_rombel for insert to authenticated
  with check ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));
create policy ar_ubah on public.anggota_rombel for update to authenticated
  using ((select private.is_admin()) or rombel_id in (select private.rombel_wali()))
  with check ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));
create policy ar_hapus on public.anggota_rombel for delete to authenticated
  using ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));

-- log aktivitas: hanya dibaca pimpinan; ditulis oleh pemicu
create policy log_lihat on public.log_aktivitas for select to authenticated using ((select private.is_pimpinan()));

grant select, insert, update, delete on
  public.sekolah, public.profil, public.tahun_ajaran, public.semester, public.rombel,
  public.siswa, public.anggota_rombel, public.mapel, public.pengampu
  to authenticated;
grant select on public.log_aktivitas to authenticated;
revoke insert, delete on public.profil from authenticated;

-- ── Penyimpanan berkas: logo sekolah dan foto murid ──────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aset-sekolah', 'aset-sekolah', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy aset_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'aset-sekolah' and (select private.is_admin()));
create policy aset_ubah on storage.objects for update to authenticated
  using (bucket_id = 'aset-sekolah' and (select private.is_admin()));
create policy aset_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'aset-sekolah' and (select private.is_admin()));

-- ── Data awal ────────────────────────────────────────────────
insert into public.sekolah (id, nama, npsn, status, akreditasi, desa, kecamatan, kabupaten, provinsi, telepon, email,
                            kop_baris1, kop_baris2, kop_baris3)
values (1, 'UPT SD Negeri 22 Rumbia', '40313671', 'Negeri', 'B', 'Biring Romang', 'Rumbia', 'Jeneponto', 'Sulawesi Selatan',
        '082394969737', 'Rumbiauptdsdn22@gmail.com',
        'PEMERINTAH KABUPATEN JENEPONTO', 'DINAS PENDIDIKAN DAN KEBUDAYAAN', 'UPT SD NEGERI 22 RUMBIA');

with ta as (
  insert into public.tahun_ajaran (nama, aktif) values ('2026/2027', true) returning id
)
insert into public.semester (tahun_ajaran_id, nomor, aktif)
select id, n, n = 2 from ta, unnest(array[1, 2]) n;

insert into public.mapel (kode, nama, singkatan, kelompok, urutan, tingkat) values
  ('PAI',  'Pendidikan Agama Islam dan Budi Pekerti', 'PAI', 'umum', 1, '{1,2,3,4,5,6}'),
  ('PP',   'Pendidikan Pancasila', 'PP', 'umum', 2, '{1,2,3,4,5,6}'),
  ('BIND', 'Bahasa Indonesia', 'B. Indo', 'umum', 3, '{1,2,3,4,5,6}'),
  ('MTK',  'Matematika', 'MTK', 'umum', 4, '{1,2,3,4,5,6}'),
  ('IPAS', 'Ilmu Pengetahuan Alam dan Sosial', 'IPAS', 'umum', 5, '{3,4,5,6}'),
  ('SENI', 'Seni dan Budaya', 'Seni', 'umum', 6, '{1,2,3,4,5,6}'),
  ('PJOK', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', 'PJOK', 'umum', 7, '{1,2,3,4,5,6}'),
  ('BING', 'Bahasa Inggris', 'B. Ing', 'pilihan', 8, '{1,2,3,4,5,6}'),
  ('BDAE', 'Bahasa Daerah', 'B. Daerah', 'muatan_lokal', 9, '{1,2,3,4,5,6}');
