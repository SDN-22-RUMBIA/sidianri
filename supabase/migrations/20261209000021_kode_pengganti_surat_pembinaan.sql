-- SIDIANRI · Fase 2 & 4: kode akses guru pengganti, persuratan bernomor otomatis, pembinaan versi penuh.
-- Hanya menambah tabel/kolom/fungsi; tidak menghapus atau mengganti policy.

-- ── (1) Kode akses guru pengganti (6 angka, sekali pakai) ─────
create table public.kode_pengganti (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  kode text not null check (kode ~ '^[0-9]{6}$'),
  mulai date not null,
  selesai date not null check (selesai >= mulai),
  alasan text,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  berlaku_sampai timestamptz not null default now() + interval '24 hours',
  dipakai_oleh uuid references public.profil (id) on delete set null,
  dipakai_pada timestamptz,
  dibatalkan boolean not null default false
);
create unique index kp_kode_aktif_idx on public.kode_pengganti (kode) where dipakai_oleh is null and not dibatalkan;
create index kp_rombel_idx on public.kode_pengganti (rombel_id);
create index kp_pembuat_idx on public.kode_pengganti (dibuat_oleh);
create index kp_pemakai_idx on public.kode_pengganti (dipakai_oleh);

alter table public.kode_pengganti enable row level security;
create policy kp_lihat on public.kode_pengganti for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()));
create policy kp_batal on public.kode_pengganti for update to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()))
  with check ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()));
grant select, update on public.kode_pengganti to authenticated;
grant select, insert, update, delete on public.kode_pengganti to service_role;
create trigger log_kode_pengganti after insert or update or delete on public.kode_pengganti for each row execute function private.catat_log();

-- percobaan salah dicatat untuk membatasi tebakan (5 kali per jam per pengguna)
create table public.percobaan_kode (
  id bigint generated always as identity primary key,
  pengguna uuid not null references public.profil (id) on delete cascade,
  waktu timestamptz not null default now()
);
create index pk_pengguna_idx on public.percobaan_kode (pengguna, waktu desc);
alter table public.percobaan_kode enable row level security;
grant select, insert, update, delete on public.percobaan_kode to service_role;

create or replace function public.buat_kode_pengganti(p_rombel uuid, p_mulai date, p_selesai date, p_alasan text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not (private.is_admin() or p_rombel in (select private.rombel_wali())) then
    raise exception 'Hanya wali kelas ini atau operator yang dapat membuat kode.';
  end if;
  if p_selesai < p_mulai then raise exception 'Tanggal selesai harus sesudah tanggal mulai.'; end if;
  if p_selesai > p_mulai + 30 then raise exception 'Paling lama 30 hari.'; end if;
  loop
    k := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.kode_pengganti where kode = k and dipakai_oleh is null and not dibatalkan);
  end loop;
  insert into public.kode_pengganti (rombel_id, kode, mulai, selesai, alasan) values (p_rombel, k, p_mulai, p_selesai, nullif(trim(coalesce(p_alasan, '')), ''));
  return k;
end $$;
revoke all on function public.buat_kode_pengganti(uuid, date, date, text) from public, anon;
grant execute on function public.buat_kode_pengganti(uuid, date, date, text) to authenticated;

create or replace function public.pakai_kode_pengganti(p_kode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kp public.kode_pengganti; uid uuid := auth.uid(); nama_kelas text;
begin
  if uid is null or not private.aktif() then raise exception 'Silakan masuk terlebih dahulu.'; end if;
  if (select count(*) from public.percobaan_kode where pengguna = uid and waktu > now() - interval '1 hour') >= 5 then
    raise exception 'Terlalu banyak kode salah. Coba lagi satu jam lagi atau minta wali kelas menunjuk Anda langsung.';
  end if;
  select * into kp from public.kode_pengganti
  where kode = trim(p_kode) and dipakai_oleh is null and not dibatalkan and berlaku_sampai > now() and selesai >= current_date
  for update;
  if not found then
    -- dicatat lalu dikembalikan sebagai pesan (bukan exception) supaya catatan percobaan tidak ikut dibatalkan
    insert into public.percobaan_kode (pengguna) values (uid);
    return jsonb_build_object('galat', 'Kode tidak dikenal, sudah dipakai, atau kedaluwarsa.');
  end if;
  if exists (select 1 from public.rombel where id = kp.rombel_id and wali_kelas_id = uid) then
    raise exception 'Anda wali kelas ini; tidak perlu kode.';
  end if;
  update public.kode_pengganti set dipakai_oleh = uid, dipakai_pada = now() where id = kp.id;
  insert into public.akses_pengganti (rombel_id, guru_id, mulai, selesai, alasan, dibuat_oleh)
  values (kp.rombel_id, uid, kp.mulai, kp.selesai, coalesce(kp.alasan, 'Kode akses'), kp.dibuat_oleh);
  select nama into nama_kelas from public.rombel where id = kp.rombel_id;
  return jsonb_build_object('kelas', nama_kelas, 'mulai', kp.mulai, 'selesai', kp.selesai);
end $$;
revoke all on function public.pakai_kode_pengganti(text) from public, anon;
grant execute on function public.pakai_kode_pengganti(text) to authenticated;

-- ── (2) Persuratan ────────────────────────────────────────────
alter table public.sekolah add column if not exists format_nomor_surat text not null default '{kode}/{no}/UPT SDN 22 RBA/{bln}/{thn}';
alter table public.sekolah add column if not exists kode_surat jsonb not null default
  '{"skl": "421.2", "nilai": "421.2", "aktif": "421.2", "rekomendasi": "421.2", "pindah": "421.2", "keluar": "421.2"}';

create table public.surat (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  tahun smallint not null,
  urut int not null,
  nomor text not null,
  jenis text not null check (jenis in ('skl', 'nilai', 'aktif', 'rekomendasi', 'pindah', 'keluar')),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  data jsonb not null default '{}',
  tanggal date not null,
  tempat text,
  kepala_nama text,
  kepala_nip text,
  dibatalkan boolean not null default false,
  alasan_batal text,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  unique (tahun, urut)
);
create index surat_siswa_idx on public.surat (siswa_id);
create index surat_jenis_idx on public.surat (jenis, tahun);
create index surat_pembuat_idx on public.surat (dibuat_oleh);

alter table public.surat enable row level security;
create policy surat_lihat on public.surat for select to authenticated
  using ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()) or siswa_id in (select private.siswa_wali()));
grant select on public.surat to authenticated;
grant select, insert, update, delete on public.surat to service_role;
create trigger log_surat after insert or update or delete on public.surat for each row execute function private.catat_log();

create or replace function public.buat_surat(p_jenis text, p_siswa uuid, p_tanggal date, p_data jsonb default '{}', p_tempat text default null)
returns public.surat language plpgsql security definer set search_path = '' as $$
declare
  s public.sekolah;
  th smallint := extract(year from p_tanggal)::smallint;
  urutan int;
  kd text;
  bln text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  hasil public.surat;
begin
  if not (private.is_pimpinan() or p_siswa in (select private.siswa_wali())) then
    raise exception 'Surat hanya dapat dibuat oleh kepala sekolah, operator, atau wali kelas murid ini.';
  end if;
  if p_jenis not in ('skl', 'nilai', 'aktif', 'rekomendasi', 'pindah', 'keluar') then raise exception 'Jenis surat tidak dikenal.'; end if;
  select * into s from public.sekolah where id = 1;
  perform pg_advisory_xact_lock(hashtext('sidianri-surat-' || th));
  select coalesce(max(urut), 0) + 1 into urutan from public.surat where tahun = th;
  loop
    kd := 'S' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 9));
    exit when not exists (select 1 from public.surat where kode = kd);
  end loop;
  insert into public.surat (kode, tahun, urut, nomor, jenis, siswa_id, data, tanggal, tempat, kepala_nama, kepala_nip)
  values (kd, th, urutan,
    replace(replace(replace(replace(s.format_nomor_surat,
      '{kode}', coalesce(s.kode_surat ->> p_jenis, '421.2')),
      '{no}', lpad(urutan::text, 3, '0')),
      '{bln}', bln[extract(month from p_tanggal)::int]),
      '{thn}', th::text),
    p_jenis, p_siswa, coalesce(p_data, '{}'), p_tanggal, coalesce(nullif(trim(coalesce(p_tempat, '')), ''), s.kabupaten),
    s.kepala_nama, s.kepala_nip)
  returning * into hasil;
  return hasil;
end $$;
revoke all on function public.buat_surat(text, uuid, date, jsonb, text) from public, anon;
grant execute on function public.buat_surat(text, uuid, date, jsonb, text) to authenticated;

create or replace function public.batalkan_surat(p_id uuid, p_alasan text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_pimpinan() then raise exception 'Hanya kepala sekolah atau operator yang dapat membatalkan surat.'; end if;
  if coalesce(trim(p_alasan), '') = '' then raise exception 'Tulis alasan pembatalan.'; end if;
  update public.surat set dibatalkan = true, alasan_batal = trim(p_alasan) where id = p_id;
end $$;
revoke all on function public.batalkan_surat(uuid, text) from public, anon;
grant execute on function public.batalkan_surat(uuid, text) to authenticated;

create or replace function public.verifikasi_surat(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'nomor', st.nomor, 'jenis', st.jenis, 'tanggal', st.tanggal, 'nama', sw.nama,
    'sekolah', sk.nama, 'npsn', sk.npsn, 'kepala', st.kepala_nama, 'dibatalkan', st.dibatalkan, 'terbit', st.dibuat_pada)
  from public.surat st
  join public.siswa sw on sw.id = st.siswa_id
  cross join public.sekolah sk
  where st.kode = upper(trim(k)) and sk.id = 1;
$$;
revoke all on function public.verifikasi_surat(text) from public;
grant execute on function public.verifikasi_surat(text) to anon, authenticated;

-- ── (3) Pembinaan versi penuh ─────────────────────────────────
alter table public.pembinaan add column if not exists rujukan_ke text;

-- rencana pembinaan per murid per tahun ajaran: jenis masalah, tujuan, rencana tindakan, status
create table public.rencana_pembinaan (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  masalah text[] not null default '{}' check (masalah <@ array['akademik', 'perilaku', 'kehadiran', 'sosial_emosional', 'keluarga_ekonomi', 'kesehatan']::text[]),
  tujuan text,
  rencana text,
  status text not null default 'aktif' check (status in ('aktif', 'selesai')),
  diubah_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, tahun_ajaran_id)
);
create index rp_ta_idx on public.rencana_pembinaan (tahun_ajaran_id);
create index rp_pengubah_idx on public.rencana_pembinaan (diubah_oleh);

alter table public.rencana_pembinaan enable row level security;
create policy rpb_lihat on public.rencana_pembinaan for select to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()) or siswa_id in (select private.siswa_asuh()));
create policy rpb_tambah on public.rencana_pembinaan for insert to authenticated
  with check ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()) or siswa_id in (select private.siswa_asuh()));
create policy rpb_ubah on public.rencana_pembinaan for update to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()) or siswa_id in (select private.siswa_asuh()))
  with check ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()) or siswa_id in (select private.siswa_asuh()));
grant select, insert, update on public.rencana_pembinaan to authenticated;
grant select, insert, update, delete on public.rencana_pembinaan to service_role;
create trigger rencana_pembinaan_diubah before update on public.rencana_pembinaan for each row execute function private.set_diubah();
create trigger log_rencana_pembinaan after insert or update or delete on public.rencana_pembinaan for each row execute function private.catat_log();
