-- Fitur tambahan: kalender akademik (agenda), absensi & izin guru, rapor untuk orang tua lewat tautan/QR,
-- catatan PIP/bantuan murid, notulen rapat. Ditambah NUPTK guru untuk impor PTK Dapodik.

-- 0) NUPTK guru (dari Excel PTK Dapodik). NIK dan rekening tidak disimpan.
alter table public.profil add column nuptk text check (nuptk is null or nuptk ~ '^[0-9]{16}$');

-- 1) Agenda kalender akademik (hari libur tetap di tabel hari_libur)
create table public.agenda (
  id uuid primary key default gen_random_uuid(),
  mulai date not null,
  selesai date not null,
  judul text not null check (char_length(btrim(judul)) between 2 and 150),
  jenis text not null default 'kegiatan' check (jenis in ('kegiatan', 'ujian', 'rapat', 'rapor', 'lainnya')),
  keterangan text check (char_length(keterangan) <= 500),
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  check (selesai >= mulai and selesai - mulai <= 120)
);
create index agenda_mulai_idx on public.agenda (mulai);
create index agenda_pembuat_idx on public.agenda (dibuat_oleh);
alter table public.agenda enable row level security;
create policy agenda_lihat on public.agenda for select to authenticated using ((select private.aktif()));
create policy agenda_tambah on public.agenda for insert to authenticated with check ((select private.is_pimpinan()));
create policy agenda_ubah on public.agenda for update to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy agenda_hapus on public.agenda for delete to authenticated using ((select private.is_pimpinan()));
grant select, insert, update, delete on public.agenda to authenticated;
grant select, insert, update, delete on public.agenda to service_role;
create trigger log_agenda after insert or update or delete on public.agenda for each row execute function private.catat_log();

-- 2) Absensi dan izin guru
--    H = hadir, S = sakit, I = izin, DL = dinas luar, C = cuti, A = tanpa keterangan.
--    Guru mencatat sendiri: hadir hari ini, atau mengajukan izin (menunggu persetujuan kepala sekolah).
create table public.absensi_guru (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.profil (id) on delete cascade,
  tanggal date not null,
  status text not null check (status in ('H', 'S', 'I', 'DL', 'C', 'A')),
  jam_datang time,
  keterangan text check (char_length(keterangan) <= 300),
  izin_status text check (izin_status in ('menunggu', 'disetujui', 'ditolak')),
  catatan_kepsek text check (char_length(catatan_kepsek) <= 300),
  dicatat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diputuskan_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  unique (guru_id, tanggal)
);
create index absensi_guru_tanggal_idx on public.absensi_guru (tanggal);
create index absensi_guru_pencatat_idx on public.absensi_guru (dicatat_oleh);
create index absensi_guru_pemutus_idx on public.absensi_guru (diputuskan_oleh);

create or replace function private.hari_ini_wita()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Makassar')::date;
$$;
revoke all on function private.hari_ini_wita() from public, anon;
grant execute on function private.hari_ini_wita() to authenticated;

-- isian guru sendiri yang sah: hadir hari ini, atau ajuan izin (paling lama 3 hari ke belakang, 30 hari ke depan)
create or replace function private.isian_guru_sah(g uuid, t date, st text, iz text)
returns boolean language sql stable security definer set search_path = '' as $$
  select g = (select auth.uid()) and private.aktif() and (
    (st = 'H' and iz is null and t = private.hari_ini_wita())
    or (st in ('S', 'I', 'DL', 'C') and iz = 'menunggu' and t between private.hari_ini_wita() - 3 and private.hari_ini_wita() + 30)
  );
$$;
revoke all on function private.isian_guru_sah(uuid, date, text, text) from public, anon;
grant execute on function private.isian_guru_sah(uuid, date, text, text) to authenticated;

alter table public.absensi_guru enable row level security;
create policy ag_lihat on public.absensi_guru for select to authenticated
  using ((select private.is_pimpinan()) or guru_id = (select auth.uid()));
create policy ag_tambah on public.absensi_guru for insert to authenticated
  with check ((select private.is_pimpinan()) or private.isian_guru_sah(guru_id, tanggal, status, izin_status));
create policy ag_ubah on public.absensi_guru for update to authenticated
  using ((select private.is_pimpinan()) or (guru_id = (select auth.uid()) and izin_status = 'menunggu'))
  with check ((select private.is_pimpinan()) or private.isian_guru_sah(guru_id, tanggal, status, izin_status));
create policy ag_hapus on public.absensi_guru for delete to authenticated
  using ((select private.is_pimpinan()) or (guru_id = (select auth.uid()) and izin_status = 'menunggu'));
grant select, insert, update, delete on public.absensi_guru to authenticated;
grant select, insert, update, delete on public.absensi_guru to service_role;
create trigger log_absensi_guru after update or delete on public.absensi_guru for each row execute function private.catat_log();

-- 3) Tautan rapor untuk orang tua (dibuka tanpa akun lewat tautan/QR; hanya rapor yang sudah disetujui)
create table public.tautan_rapor (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete cascade,
  kedaluwarsa date not null default ((now() at time zone 'Asia/Makassar')::date + 60),
  dicabut boolean not null default false,
  dibuka int not null default 0,
  terakhir_dibuka timestamptz,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  unique (siswa_id, semester_id)
);
create index tautan_rapor_semester_idx on public.tautan_rapor (semester_id);
create index tautan_rapor_pembuat_idx on public.tautan_rapor (dibuat_oleh);
alter table public.tautan_rapor enable row level security;
create policy tr_lihat on public.tautan_rapor for select to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()));
create policy tr_tambah on public.tautan_rapor for insert to authenticated
  with check ((select private.is_admin()) or siswa_id in (select private.siswa_wali()));
create policy tr_ubah on public.tautan_rapor for update to authenticated
  using ((select private.is_admin()) or siswa_id in (select private.siswa_wali()))
  with check ((select private.is_admin()) or siswa_id in (select private.siswa_wali()));
create policy tr_hapus on public.tautan_rapor for delete to authenticated
  using ((select private.is_admin()) or siswa_id in (select private.siswa_wali()));
grant select, insert, update, delete on public.tautan_rapor to authenticated;
grant select, insert, update, delete on public.tautan_rapor to service_role;

-- Dibaca halaman publik /r/<token>. Hanya mengembalikan isi rapor yang dicetak (tanpa NIK, alamat, data orang tua).
create or replace function public.rapor_publik(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t public.tautan_rapor;
  rp public.rapor;
  hasil jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('galat', 'Tautan tidak dikenal'); end if;
  select * into t from public.tautan_rapor where token = p_token;
  if not found then return jsonb_build_object('galat', 'Tautan tidak dikenal'); end if;
  if t.dicabut then return jsonb_build_object('galat', 'Tautan ini sudah dicabut wali kelas'); end if;
  if t.kedaluwarsa < (now() at time zone 'Asia/Makassar')::date then return jsonb_build_object('galat', 'Tautan ini sudah kedaluwarsa. Minta tautan baru ke wali kelas.'); end if;
  select * into rp from public.rapor where siswa_id = t.siswa_id and semester_id = t.semester_id;
  if not found or rp.status <> 'final' then return jsonb_build_object('galat', 'Rapor belum disetujui kepala sekolah'); end if;
  update public.tautan_rapor set dibuka = dibuka + 1, terakhir_dibuka = now() where id = t.id;

  select jsonb_build_object(
    'sekolah', (select jsonb_build_object('nama', s.nama, 'npsn', s.npsn, 'alamat', s.alamat, 'desa', s.desa, 'kecamatan', s.kecamatan, 'kabupaten', s.kabupaten, 'provinsi', s.provinsi, 'gaya_kelas', s.gaya_kelas) from public.sekolah s limit 1),
    'murid', (select jsonb_build_object('nama', sw.nama, 'nisn', sw.nisn, 'nis', sw.nis) from public.siswa sw where sw.id = t.siswa_id),
    'kelas', (select jsonb_build_object('nama', r.nama, 'tingkat', r.tingkat, 'fase', r.fase) from public.rombel r where r.id = rp.rombel_id),
    'semester', (select jsonb_build_object('nomor', sm.nomor, 'tahun', ta.nama) from public.semester sm join public.tahun_ajaran ta on ta.id = sm.tahun_ajaran_id where sm.id = t.semester_id),
    'rapor', jsonb_build_object('sakit', rp.sakit, 'izin', rp.izin, 'alpa', rp.alpa, 'kokurikuler', rp.kokurikuler, 'catatan_wali', rp.catatan_wali,
      'keputusan', rp.keputusan, 'wali_nama', rp.wali_nama, 'wali_nip', rp.wali_nip, 'kepsek_nama', rp.kepsek_nama, 'kepsek_nip', rp.kepsek_nip, 'tanggal_rapor', rp.tanggal_rapor),
    'nilai', coalesce((
      select jsonb_agg(jsonb_build_object('mapel', m.nama, 'kelompok', m.kelompok, 'nilai', n.nilai, 'capaian', n.capaian)
        order by coalesce(p.urutan, m.urutan), m.nama)
      from public.nilai_akhir n join public.mapel m on m.id = n.mapel_id
      left join public.pengampu p on p.rombel_id = n.rombel_id and p.mapel_id = n.mapel_id and p.semester_id = n.semester_id
      where n.siswa_id = t.siswa_id and n.semester_id = t.semester_id and n.nilai is not null), '[]'::jsonb),
    'ekskul', coalesce((
      select jsonb_agg(jsonb_build_object('nama', e.nama, 'predikat', ne.predikat, 'keterangan', ne.keterangan) order by e.wajib desc, e.nama)
      from public.nilai_ekskul ne join public.ekskul e on e.id = ne.ekskul_id
      where ne.siswa_id = t.siswa_id and ne.semester_id = t.semester_id and ne.predikat is not null), '[]'::jsonb),
    'kedaluwarsa', t.kedaluwarsa
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.rapor_publik(text) from public;
grant execute on function public.rapor_publik(text) to anon, authenticated;

-- 4) Bantuan murid (PIP/KIP dan lainnya). Tidak menyimpan nomor rekening.
create table public.bantuan_siswa (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  program text not null check (char_length(btrim(program)) between 2 and 60),
  status text not null default 'penerima' check (status in ('usulan', 'penerima', 'cair', 'tidak_layak', 'dicabut')),
  nominal integer check (nominal between 0 and 100000000),
  tahap text check (char_length(tahap) <= 40),
  tanggal_cair date,
  keterangan text check (char_length(keterangan) <= 300),
  dicatat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index bantuan_siswa_idx on public.bantuan_siswa (siswa_id);
create index bantuan_ta_idx on public.bantuan_siswa (tahun_ajaran_id);
create index bantuan_pencatat_idx on public.bantuan_siswa (dicatat_oleh);
alter table public.bantuan_siswa enable row level security;
create policy bs_lihat on public.bantuan_siswa for select to authenticated
  using ((select private.is_pimpinan()) or siswa_id in (select private.siswa_wali()));
create policy bs_tambah on public.bantuan_siswa for insert to authenticated with check ((select private.is_pimpinan()));
create policy bs_ubah on public.bantuan_siswa for update to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy bs_hapus on public.bantuan_siswa for delete to authenticated using ((select private.is_pimpinan()));
grant select, insert, update, delete on public.bantuan_siswa to authenticated;
grant select, insert, update, delete on public.bantuan_siswa to service_role;
create trigger log_bantuan after insert or update or delete on public.bantuan_siswa for each row execute function private.catat_log();

-- 5) Notulen rapat + daftar hadir
create table public.rapat (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null,
  waktu text check (char_length(waktu) <= 40),
  tempat text check (char_length(tempat) <= 120),
  judul text not null check (char_length(btrim(judul)) between 3 and 200),
  jenis text not null default 'dinas' check (jenis in ('dinas', 'komite', 'orang_tua', 'kkg', 'lainnya')),
  pimpinan_rapat text check (char_length(pimpinan_rapat) <= 120),
  notulis text check (char_length(notulis) <= 120),
  agenda text check (char_length(agenda) <= 2000),
  pembahasan text check (char_length(pembahasan) <= 10000),
  keputusan text check (char_length(keputusan) <= 5000),
  tindak_lanjut text check (char_length(tindak_lanjut) <= 3000),
  peserta uuid[] not null default '{}',
  peserta_lain text check (char_length(peserta_lain) <= 3000),
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index rapat_tanggal_idx on public.rapat (tanggal desc);
create index rapat_pembuat_idx on public.rapat (dibuat_oleh);
alter table public.rapat enable row level security;
create policy rapat_lihat on public.rapat for select to authenticated using ((select private.aktif()));
create policy rapat_tambah on public.rapat for insert to authenticated with check ((select private.aktif()) and dibuat_oleh = (select auth.uid()));
create policy rapat_ubah on public.rapat for update to authenticated
  using ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()))
  with check ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()));
create policy rapat_hapus on public.rapat for delete to authenticated
  using ((select private.is_pimpinan()) or dibuat_oleh = (select auth.uid()));
grant select, insert, update, delete on public.rapat to authenticated;
grant select, insert, update, delete on public.rapat to service_role;
create trigger log_rapat after update or delete on public.rapat for each row execute function private.catat_log();
