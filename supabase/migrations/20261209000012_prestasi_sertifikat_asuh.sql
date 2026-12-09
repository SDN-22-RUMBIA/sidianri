-- SIDIANRI · siswa asuh dan pembinaan (termasuk kunjungan rumah), prestasi murid,
--           sertifikat/piagam penghargaan dengan nomor otomatis dan QR verifikasi

-- ── Siswa asuh ───────────────────────────────────────────────
create table public.siswa_asuh (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  guru_id uuid not null references public.profil (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  unique (siswa_id, tahun_ajaran_id)
);
create index siswa_asuh_guru_idx on public.siswa_asuh (guru_id, tahun_ajaran_id);
create index siswa_asuh_ta_idx on public.siswa_asuh (tahun_ajaran_id);
create index siswa_asuh_pembuat_idx on public.siswa_asuh (dibuat_oleh);

-- murid asuhan pengguna ini pada tahun pelajaran aktif
create or replace function private.siswa_asuh()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select sa.siswa_id from public.siswa_asuh sa
  join public.tahun_ajaran t on t.id = sa.tahun_ajaran_id and t.aktif
  where sa.guru_id = (select auth.uid()) and private.aktif();
$$;
revoke all on function private.siswa_asuh() from public, anon;
grant execute on function private.siswa_asuh() to authenticated;

alter table public.siswa_asuh enable row level security;
create policy sa_lihat on public.siswa_asuh for select to authenticated
  using ((select private.is_pimpinan()) or guru_id = (select auth.uid()) or siswa_id in (select private.siswa_wali()));
create policy sa_tambah on public.siswa_asuh for insert to authenticated with check ((select private.is_pimpinan()));
create policy sa_ubah on public.siswa_asuh for update to authenticated
  using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy sa_hapus on public.siswa_asuh for delete to authenticated using ((select private.is_pimpinan()));
grant select, insert, update, delete on public.siswa_asuh to authenticated, service_role;
create trigger log_siswa_asuh after insert or update or delete on public.siswa_asuh for each row execute function private.catat_log();

-- guru asuh boleh melihat data murid asuhannya (termasuk kelasnya)
drop policy siswa_lihat on public.siswa;
create policy siswa_lihat on public.siswa for select to authenticated
  using ((select private.is_pimpinan()) or id in (select private.siswa_terkait()) or id in (select private.siswa_asuh())
         or (dibuat_oleh = (select auth.uid()) and (select private.aktif())));

drop policy ar_lihat on public.anggota_rombel;
create policy ar_lihat on public.anggota_rombel for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_asuh()));

-- ── Pembinaan murid: pertemuan, kunjungan rumah, komunikasi orang tua ──
create table public.pembinaan (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  guru_id uuid not null default auth.uid() references public.profil (id) on delete restrict,
  tanggal date not null default current_date,
  jenis text not null check (jenis in ('pertemuan', 'kunjungan_rumah', 'komunikasi_ortu', 'lainnya')),
  topik text not null,
  uraian text,
  tindak_lanjut text,
  bertemu_dengan text,
  foto_path text,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index pembinaan_siswa_idx on public.pembinaan (siswa_id, tanggal desc);
create index pembinaan_guru_idx on public.pembinaan (guru_id, tanggal desc);
create trigger pembinaan_diubah before update on public.pembinaan for each row execute function private.set_diubah();
create trigger log_pembinaan after insert or update or delete on public.pembinaan for each row execute function private.catat_log();

alter table public.pembinaan enable row level security;
create policy pb_lihat on public.pembinaan for select to authenticated
  using ((select private.is_pimpinan()) or guru_id = (select auth.uid())
         or siswa_id in (select private.siswa_wali()) or siswa_id in (select private.siswa_asuh()));
create policy pb_tambah on public.pembinaan for insert to authenticated
  with check (guru_id = (select auth.uid()) and ((select private.is_pimpinan())
         or siswa_id in (select private.siswa_asuh()) or siswa_id in (select private.siswa_wali())));
create policy pb_ubah on public.pembinaan for update to authenticated
  using (guru_id = (select auth.uid()) or (select private.is_admin()))
  with check (guru_id = (select auth.uid()) or (select private.is_admin()));
create policy pb_hapus on public.pembinaan for delete to authenticated
  using (guru_id = (select auth.uid()) or (select private.is_admin()));
grant select, insert, update, delete on public.pembinaan to authenticated, service_role;

-- ── Prestasi murid ───────────────────────────────────────────
create table public.prestasi (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  nama_kegiatan text not null,
  bidang text not null default 'akademik' check (bidang in ('akademik', 'non_akademik')),
  cabang text,
  tingkat text not null check (tingkat in ('sekolah', 'gugus', 'kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional')),
  peringkat text not null,
  penyelenggara text,
  tanggal date not null,
  bukti_path text,
  keterangan text,
  dicatat_oleh uuid not null default auth.uid() references public.profil (id) on delete restrict,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index prestasi_siswa_idx on public.prestasi (siswa_id);
create index prestasi_tanggal_idx on public.prestasi (tanggal desc);
create index prestasi_pencatat_idx on public.prestasi (dicatat_oleh);
create trigger prestasi_diubah before update on public.prestasi for each row execute function private.set_diubah();
create trigger log_prestasi after insert or update or delete on public.prestasi for each row execute function private.catat_log();

alter table public.prestasi enable row level security;
create policy pr_lihat on public.prestasi for select to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_terkait())
         or siswa_id in (select private.siswa_asuh()) or dicatat_oleh = (select auth.uid()));
create policy pr_tambah on public.prestasi for insert to authenticated
  with check (dicatat_oleh = (select auth.uid()) and ((select private.is_pimpinan())
         or siswa_id in (select private.siswa_terkait()) or siswa_id in (select private.siswa_asuh())));
create policy pr_ubah on public.prestasi for update to authenticated
  using ((select private.is_admin()) or dicatat_oleh = (select auth.uid()) or siswa_id in (select private.siswa_wali()))
  with check ((select private.is_admin()) or dicatat_oleh = (select auth.uid()) or siswa_id in (select private.siswa_wali()));
create policy pr_hapus on public.prestasi for delete to authenticated
  using ((select private.is_admin()) or dicatat_oleh = (select auth.uid()) or siswa_id in (select private.siswa_wali()));
grant select, insert, update, delete on public.prestasi to authenticated, service_role;

-- ── Sertifikat / piagam penghargaan ──────────────────────────
-- format nomor: {no} urut 3 digit per tahun, {bln} bulan romawi, {thn} tahun
alter table public.sekolah add column format_nomor_sertifikat text not null default '{no}/421.2/SDN.22/{bln}/{thn}';

create table public.sertifikat (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  tahun smallint not null,
  urut int not null,
  nomor text not null,
  jenis text not null check (jenis in ('prestasi', 'teladan', 'peringkat', 'partisipasi', 'lainnya')),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  prestasi_id uuid references public.prestasi (id) on delete set null,
  judul text not null default 'PIAGAM PENGHARGAAN',
  predikat text not null,
  keterangan text,
  kelas text,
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
create index sertifikat_siswa_idx on public.sertifikat (siswa_id);
create index sertifikat_prestasi_idx on public.sertifikat (prestasi_id);
create index sertifikat_pembuat_idx on public.sertifikat (dibuat_oleh);
create index sertifikat_tanggal_idx on public.sertifikat (tanggal desc);

-- nomor, kode, dan murid tidak boleh diubah setelah terbit
create or replace function private.jaga_sertifikat()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kode is distinct from old.kode or new.nomor is distinct from old.nomor or new.urut is distinct from old.urut
     or new.tahun is distinct from old.tahun or new.siswa_id is distinct from old.siswa_id then
    raise exception 'Nomor, kode verifikasi, dan nama murid pada sertifikat tidak dapat diubah. Batalkan lalu terbitkan yang baru.';
  end if;
  return new;
end $$;
create trigger sertifikat_jaga before update on public.sertifikat for each row execute function private.jaga_sertifikat();
create trigger log_sertifikat after insert or update or delete on public.sertifikat for each row execute function private.catat_log();

alter table public.sertifikat enable row level security;
create policy st_lihat on public.sertifikat for select to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_terkait())
         or siswa_id in (select private.siswa_asuh()) or dibuat_oleh = (select auth.uid()));
-- terbit hanya lewat fungsi terbitkan_sertifikat (supaya nomor urut tidak bentrok)
create policy st_ubah on public.sertifikat for update to authenticated
  using ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()))
  with check ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()));
create policy st_hapus on public.sertifikat for delete to authenticated using ((select private.is_admin()));
grant select, update, delete on public.sertifikat to authenticated;
grant select, insert, update, delete on public.sertifikat to service_role;

create or replace function public.terbitkan_sertifikat(
  p_siswa uuid, p_jenis text, p_predikat text, p_tanggal date,
  p_judul text default 'PIAGAM PENGHARGAAN', p_keterangan text default null,
  p_tempat text default null, p_prestasi uuid default null, p_kelas text default null
) returns public.sertifikat language plpgsql security definer set search_path = '' as $$
declare
  s public.sekolah;
  th smallint := extract(year from p_tanggal)::smallint;
  urutan int;
  kd text;
  bln text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  hasil public.sertifikat;
begin
  if not (private.is_pimpinan() or p_siswa in (select private.siswa_wali())) then
    raise exception 'Sertifikat hanya dapat diterbitkan oleh kepala sekolah, operator, atau wali kelas murid ini.';
  end if;
  if coalesce(trim(p_predikat), '') = '' then raise exception 'Isi predikat/prestasi yang diberikan.'; end if;
  select * into s from public.sekolah where id = 1;
  perform pg_advisory_xact_lock(hashtext('sidianri-sertifikat-' || th));
  select coalesce(max(urut), 0) + 1 into urutan from public.sertifikat where tahun = th;
  loop
    kd := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.sertifikat where kode = kd);
  end loop;
  insert into public.sertifikat (kode, tahun, urut, nomor, jenis, siswa_id, prestasi_id, judul, predikat, keterangan, kelas,
                                 tanggal, tempat, kepala_nama, kepala_nip)
  values (kd, th, urutan,
          replace(replace(replace(s.format_nomor_sertifikat, '{no}', lpad(urutan::text, 3, '0')),
                  '{bln}', bln[extract(month from p_tanggal)::int]), '{thn}', th::text),
          p_jenis, p_siswa, p_prestasi, coalesce(nullif(trim(p_judul), ''), 'PIAGAM PENGHARGAAN'), trim(p_predikat),
          nullif(trim(p_keterangan), ''), p_kelas, p_tanggal, coalesce(nullif(trim(p_tempat), ''), s.kabupaten),
          s.kepala_nama, s.kepala_nip)
  returning * into hasil;
  return hasil;
end $$;
revoke all on function public.terbitkan_sertifikat(uuid, text, text, date, text, text, text, uuid, text) from public, anon;
grant execute on function public.terbitkan_sertifikat(uuid, text, text, date, text, text, text, uuid, text) to authenticated;

-- dibuka tanpa login dari QR di sertifikat
create or replace function public.verifikasi_sertifikat(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'nomor', st.nomor, 'judul', st.judul, 'predikat', st.predikat, 'kelas', st.kelas, 'tanggal', st.tanggal,
    'nama', sw.nama, 'sekolah', sk.nama, 'npsn', sk.npsn, 'kepala', st.kepala_nama,
    'dibatalkan', st.dibatalkan, 'terbit', st.dibuat_pada)
  from public.sertifikat st
  join public.siswa sw on sw.id = st.siswa_id
  cross join public.sekolah sk
  where st.kode = upper(trim(k)) and sk.id = 1;
$$;
revoke all on function public.verifikasi_sertifikat(text) from public;
grant execute on function public.verifikasi_sertifikat(text) to anon, authenticated;

-- ── Berkas Drive: bukti prestasi dan foto pembinaan ──────────
drop policy berkas_lihat on public.berkas;
create policy berkas_lihat on public.berkas for select to authenticated using (
  (select private.aktif()) and (
    jenis = 'logo'
    or (select private.is_pimpinan())
    or diunggah_oleh = (select auth.uid())
    or (terkait_tabel in ('siswa', 'prestasi') and (terkait_id in (select private.siswa_terkait()) or terkait_id in (select private.siswa_asuh())))
    or (terkait_tabel = 'pembinaan' and (terkait_id in (select private.siswa_wali()) or terkait_id in (select private.siswa_asuh())))
  )
);

-- ── akses_saya: jumlah murid asuhan ──────────────────────────
create or replace function public.akses_saya()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'peran', coalesce((select to_jsonb(peran) from public.profil where id = (select auth.uid())), '[]'),
    'aktif', private.aktif(),
    'rombel_wali', coalesce((select jsonb_agg(x) from private.rombel_wali() x), '[]'),
    'rombel_terkait', coalesce((select jsonb_agg(x) from private.rombel_terkait() x), '[]'),
    'rombel_pengganti', coalesce((select jsonb_agg(x) from private.rombel_pengganti() x), '[]'),
    'jumlah_asuh', (select count(*) from private.siswa_asuh())
  );
$$;
