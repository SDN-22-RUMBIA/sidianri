-- SIDIANRI · username, kop fleksibel, berkas Drive, nilai akhir, rapor, ekskul
-- 9 Desember 2026

-- ── Username untuk masuk ──────────────────────────────────────
alter table public.profil add column username text unique
  check (username is null or username ~ '^[a-z0-9._]{3,30}$');

create or replace function private.username_unik(dasar text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  u text := left(regexp_replace(lower(coalesce(dasar, '')), '[^a-z0-9._]', '', 'g'), 26);
  calon text;
  n int := 0;
begin
  if length(u) < 3 then u := 'guru'; end if;
  calon := u;
  while exists (select 1 from public.profil where username = calon) loop
    n := n + 1;
    calon := u || n::text;
  end loop;
  return calon;
end $$;

update public.profil set username = private.username_unik(split_part(email, '@', 1)) where username is null;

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

  insert into public.profil (id, email, nama, nip, no_wa, peran, aktif, username)
  values (
    new.id,
    new.email,
    coalesce(meta ->> 'nama', new.raw_user_meta_data ->> 'nama', split_part(new.email, '@', 1)),
    meta ->> 'nip',
    meta ->> 'no_wa',
    daftar_peran,
    pertama or (meta ? 'peran'),
    private.username_unik(coalesce(meta ->> 'username', split_part(new.email, '@', 1)))
  );
  return new;
end $$;

-- non-admin boleh mengganti username sendiri, tetapi tidak peran/izin/aktif/email
-- (jaga_profil lama sudah tidak memeriksa username, jadi tidak perlu diubah)

-- ── Kop fleksibel ─────────────────────────────────────────────
alter table public.sekolah
  add column kop jsonb not null default '[]',
  add column kop_garis text not null default 'ganda' check (kop_garis in ('tunggal', 'ganda', 'tanpa'));

update public.sekolah set kop = jsonb_build_array(
  jsonb_build_object('teks', coalesce(kop_baris1, 'PEMERINTAH KABUPATEN JENEPONTO'), 'ukuran', 14, 'tebal', true),
  jsonb_build_object('teks', coalesce(kop_baris2, 'DINAS PENDIDIKAN DAN KEBUDAYAAN'), 'ukuran', 14, 'tebal', true),
  jsonb_build_object('teks', coalesce(kop_baris3, 'UPT SD NEGERI 22 RUMBIA'), 'ukuran', 18, 'tebal', true),
  jsonb_build_object('teks', 'Alamat: Biring Romang, Kec. Rumbia, Kab. Jeneponto · Email: Rumbiauptdsdn22@gmail.com', 'ukuran', 10, 'tebal', false)
) where id = 1;

alter table public.sekolah drop column kop_baris1, drop column kop_baris2, drop column kop_baris3;
-- logo_path / logo_pemda_path kini boleh berisi: tautan https://…, "drive:<id>" (berkas di Google Drive), atau path storage.

-- ── Berkas di Google Drive (foto murid, logo, dokumen) ───────
create table public.berkas (
  id uuid primary key default gen_random_uuid(),
  drive_id text not null unique,
  nama text not null,
  mime text,
  ukuran int,
  jenis text not null check (jenis in ('logo', 'foto_murid', 'dokumen')),
  terkait_tabel text,
  terkait_id uuid,
  diunggah_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index berkas_terkait_idx on public.berkas (terkait_tabel, terkait_id);
create index berkas_pengunggah_idx on public.berkas (diunggah_oleh);
alter table public.berkas enable row level security;
create policy berkas_lihat on public.berkas for select to authenticated using (
  (select private.aktif()) and (
    jenis = 'logo'
    or (select private.is_pimpinan())
    or diunggah_oleh = (select auth.uid())
    or (terkait_tabel = 'siswa' and terkait_id in (select private.siswa_terkait()))
  )
);
grant select on public.berkas to authenticated;
create trigger log_berkas after insert or update or delete on public.berkas for each row execute function private.catat_log();

-- ── Semester 1 dipakai untuk rapor Desember 2026 ─────────────
update public.semester set aktif = false where aktif;
update public.semester s set aktif = true
from public.tahun_ajaran t
where s.tahun_ajaran_id = t.id and t.nama = '2026/2027' and s.nomor = 1;

-- ── Fungsi bantu kunci dan hak isi nilai ──────────────────────
create or replace function private.semester_terbuka(sid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.semester
    where id = sid and (kunci_otomatis is null or current_date <= kunci_otomatis)
  );
$$;

create or replace function private.boleh_isi_nilai(r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (
    private.semester_terbuka(s) and (
      r in (select private.rombel_wali())
      or exists (
        select 1 from public.pengampu p
        where p.rombel_id = r and p.mapel_id = m and p.semester_id = s and p.guru_id = (select auth.uid())
      )
    )
  );
$$;

create or replace function private.boleh_isi_rapor(r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (private.semester_terbuka(s) and r in (select private.rombel_wali()));
$$;

revoke all on function private.username_unik(text), private.semester_terbuka(uuid),
  private.boleh_isi_nilai(uuid, uuid, uuid), private.boleh_isi_rapor(uuid, uuid) from public, anon;
grant execute on function private.semester_terbuka(uuid), private.boleh_isi_nilai(uuid, uuid, uuid),
  private.boleh_isi_rapor(uuid, uuid) to authenticated;

-- ── Nilai akhir dan capaian kompetensi per mapel ──────────────
create table public.nilai_akhir (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  nilai smallint check (nilai between 0 and 100),
  capaian text,
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, mapel_id, semester_id)
);
create index nilai_akhir_rombel_idx on public.nilai_akhir (rombel_id, semester_id, mapel_id);
create index nilai_akhir_mapel_idx on public.nilai_akhir (mapel_id);
create index nilai_akhir_semester_idx on public.nilai_akhir (semester_id);
create index nilai_akhir_pengisi_idx on public.nilai_akhir (diisi_oleh);
create trigger nilai_akhir_diubah before update on public.nilai_akhir for each row execute function private.set_diubah();
create trigger log_nilai_akhir after insert or update or delete on public.nilai_akhir for each row execute function private.catat_log();

-- ── Data rapor per murid per semester ─────────────────────────
create table public.rapor (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  sakit smallint not null default 0 check (sakit >= 0),
  izin smallint not null default 0 check (izin >= 0),
  alpa smallint not null default 0 check (alpa >= 0),
  kokurikuler text,
  catatan_wali text,
  status text not null default 'draf' check (status in ('draf', 'final')),
  wali_nama text,
  wali_nip text,
  kepsek_nama text,
  kepsek_nip text,
  tanggal_rapor date,
  difinalkan_pada timestamptz,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, semester_id)
);
create index rapor_rombel_idx on public.rapor (rombel_id, semester_id);
create index rapor_semester_idx on public.rapor (semester_id);
create trigger rapor_diubah before update on public.rapor for each row execute function private.set_diubah();
create trigger log_rapor after insert or update or delete on public.rapor for each row execute function private.catat_log();

-- ── Ekstrakurikuler ───────────────────────────────────────────
create table public.ekskul (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  pembina text,
  wajib boolean not null default false,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);
insert into public.ekskul (nama, wajib) values ('Pramuka', true);

create table public.nilai_ekskul (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  ekskul_id uuid not null references public.ekskul (id) on delete restrict,
  predikat text check (predikat in ('Sangat Baik', 'Baik', 'Cukup', 'Perlu Bimbingan')),
  keterangan text,
  dibuat_pada timestamptz not null default now(),
  unique (siswa_id, semester_id, ekskul_id)
);
create index nilai_ekskul_rombel_idx on public.nilai_ekskul (rombel_id, semester_id);
create index nilai_ekskul_ekskul_idx on public.nilai_ekskul (ekskul_id);
create index nilai_ekskul_semester_idx on public.nilai_ekskul (semester_id);
create trigger log_nilai_ekskul after insert or update or delete on public.nilai_ekskul for each row execute function private.catat_log();
create trigger log_ekskul after insert or update or delete on public.ekskul for each row execute function private.catat_log();

-- ── RLS ───────────────────────────────────────────────────────
alter table public.nilai_akhir enable row level security;
alter table public.rapor enable row level security;
alter table public.ekskul enable row level security;
alter table public.nilai_ekskul enable row level security;

create policy na_lihat on public.nilai_akhir for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy na_tambah on public.nilai_akhir for insert to authenticated
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy na_ubah on public.nilai_akhir for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id))
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy na_hapus on public.nilai_akhir for delete to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));

create policy rapor_lihat on public.rapor for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy rapor_tambah on public.rapor for insert to authenticated
  with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy rapor_ubah on public.rapor for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id) and (status = 'draf' or (select private.is_admin())))
  with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy rapor_hapus on public.rapor for delete to authenticated using ((select private.is_admin()));

create policy ekskul_lihat on public.ekskul for select to authenticated using ((select private.aktif()));
create policy ekskul_tambah on public.ekskul for insert to authenticated
  with check ((select private.is_admin()) or (select private.is_wali()));
create policy ekskul_ubah on public.ekskul for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy ekskul_hapus on public.ekskul for delete to authenticated using ((select private.is_admin()));

create policy ne_lihat on public.nilai_ekskul for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy ne_tambah on public.nilai_ekskul for insert to authenticated
  with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy ne_ubah on public.nilai_ekskul for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id)) with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy ne_hapus on public.nilai_ekskul for delete to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id));

grant select, insert, update, delete on public.nilai_akhir, public.rapor, public.ekskul, public.nilai_ekskul to authenticated;
