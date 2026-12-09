-- SIDIANRI · guru pengganti, absensi per jam mapel, catatan murid, mutasi

-- ── Guru pengganti ───────────────────────────────────────────
create table public.akses_pengganti (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  guru_id uuid not null references public.profil (id) on delete cascade,
  mulai date not null,
  selesai date not null,
  alasan text,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibatalkan boolean not null default false,
  dibuat_pada timestamptz not null default now(),
  check (selesai >= mulai)
);
create index pengganti_guru_idx on public.akses_pengganti (guru_id, mulai, selesai);
create index pengganti_rombel_idx on public.akses_pengganti (rombel_id);
create index pengganti_pembuat_idx on public.akses_pengganti (dibuat_oleh);

create or replace function private.rombel_pengganti()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select a.rombel_id from public.akses_pengganti a
  where a.guru_id = (select auth.uid()) and not a.dibatalkan
    and (now() at time zone 'Asia/Makassar')::date between a.mulai and a.selesai and private.aktif();
$$;

-- pengganti ikut "terkait" (bisa melihat murid dan data kelas)
create or replace function private.rombel_terkait()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.rombel r
  where r.wali_kelas_id = (select auth.uid()) and private.aktif()
  union
  select p.rombel_id from public.pengampu p
  where p.guru_id = (select auth.uid()) and private.aktif()
  union
  select private.rombel_pengganti();
$$;

-- pengganti boleh mengisi absensi harian dan jurnal (bukan nilai/rapor)
create or replace function private.boleh_isi_absen(r uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or r in (select private.rombel_wali()) or r in (select private.rombel_pengganti());
$$;

create or replace function private.boleh_isi_jurnal(r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or r in (select private.rombel_wali()) or r in (select private.rombel_pengganti()) or exists (
    select 1 from public.pengampu p
    where p.rombel_id = r and p.semester_id = s and p.guru_id = (select auth.uid()) and (m is null or p.mapel_id = m)
  );
$$;

revoke all on function private.rombel_pengganti() from public, anon;
grant execute on function private.rombel_pengganti() to authenticated;

alter table public.akses_pengganti enable row level security;
create policy pengganti_lihat on public.akses_pengganti for select to authenticated
  using ((select private.is_pimpinan()) or guru_id = (select auth.uid()) or rombel_id in (select private.rombel_wali()));
create policy pengganti_tambah on public.akses_pengganti for insert to authenticated
  with check ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()));
create policy pengganti_ubah on public.akses_pengganti for update to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()))
  with check ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()));
grant select, insert, update on public.akses_pengganti to authenticated;
grant select, insert, update, delete on public.akses_pengganti to service_role;
create trigger log_pengganti after insert or update on public.akses_pengganti for each row execute function private.catat_log();

-- akses_saya ikut menyebut kelas pengganti
create or replace function public.akses_saya()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'peran', coalesce((select to_jsonb(peran) from public.profil where id = (select auth.uid())), '[]'),
    'aktif', private.aktif(),
    'rombel_wali', coalesce((select jsonb_agg(x) from private.rombel_wali() x), '[]'),
    'rombel_terkait', coalesce((select jsonb_agg(x) from private.rombel_terkait() x), '[]'),
    'rombel_pengganti', coalesce((select jsonb_agg(x) from private.rombel_pengganti() x), '[]')
  );
$$;

-- ── Absensi per jam mapel ────────────────────────────────────
create table public.absensi_mapel (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  mapel_id uuid references public.mapel (id) on delete set null,
  tanggal date not null,
  jam_ke text not null,
  status char(1) not null default 'H' check (status in ('H', 'S', 'I', 'A')),
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  unique (siswa_id, tanggal, jam_ke)
);
create index absensi_mapel_rombel_idx on public.absensi_mapel (rombel_id, tanggal);
create index absensi_mapel_semester_idx on public.absensi_mapel (semester_id);
create index absensi_mapel_mapel_idx on public.absensi_mapel (mapel_id);
create index absensi_mapel_pengisi_idx on public.absensi_mapel (diisi_oleh);

alter table public.absensi_mapel enable row level security;
create policy am_lihat on public.absensi_mapel for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy am_tambah on public.absensi_mapel for insert to authenticated
  with check (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id));
create policy am_ubah on public.absensi_mapel for update to authenticated
  using (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id))
  with check (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id));
create policy am_hapus on public.absensi_mapel for delete to authenticated
  using (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id));
grant select, insert, update, delete on public.absensi_mapel to authenticated, service_role;

-- ── Catatan murid: anekdot wali kelas dan laporan guru ke wali kelas ──
create table public.catatan_murid (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  jenis text not null default 'anekdot' check (jenis in ('anekdot', 'laporan')),
  kategori text not null check (kategori in ('perkembangan_positif', 'kesulitan_belajar', 'sosial_emosional', 'kesehatan', 'pelanggaran', 'lainnya')),
  tanggal date not null default current_date,
  kejadian text not null,
  penting boolean not null default false,
  tindak_lanjut text,
  ortu_dilibatkan boolean not null default false,
  status text not null default 'baru' check (status in ('baru', 'ditindaklanjuti', 'selesai')),
  dibuat_oleh uuid not null default auth.uid() references public.profil (id) on delete restrict,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index catatan_rombel_idx on public.catatan_murid (rombel_id, tanggal desc);
create index catatan_siswa_idx on public.catatan_murid (siswa_id);
create index catatan_pembuat_idx on public.catatan_murid (dibuat_oleh);
create trigger catatan_diubah before update on public.catatan_murid for each row execute function private.set_diubah();
create trigger log_catatan after update or delete on public.catatan_murid for each row execute function private.catat_log();

alter table public.catatan_murid enable row level security;
-- rahasia: hanya pimpinan, wali kelas murid itu, dan pembuat catatan
create policy cm_lihat on public.catatan_murid for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()) or dibuat_oleh = (select auth.uid()));
create policy cm_tambah on public.catatan_murid for insert to authenticated
  with check (dibuat_oleh = (select auth.uid()) and ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait())));
create policy cm_ubah on public.catatan_murid for update to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()) or dibuat_oleh = (select auth.uid()))
  with check ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()) or dibuat_oleh = (select auth.uid()));
create policy cm_hapus on public.catatan_murid for delete to authenticated
  using ((select private.is_admin()) or dibuat_oleh = (select auth.uid()));
grant select, insert, update, delete on public.catatan_murid to authenticated, service_role;

-- ── Mutasi murid ─────────────────────────────────────────────
create table public.mutasi (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid references public.rombel (id) on delete set null,
  jenis text not null check (jenis in ('masuk', 'pindah', 'keluar')),
  tanggal date not null,
  sekolah_lain text,
  alasan text,
  nomor_surat text,
  dicatat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index mutasi_tanggal_idx on public.mutasi (tanggal desc);
create index mutasi_siswa_idx on public.mutasi (siswa_id);
create index mutasi_rombel_idx on public.mutasi (rombel_id);
create index mutasi_pencatat_idx on public.mutasi (dicatat_oleh);
create trigger log_mutasi after insert or update or delete on public.mutasi for each row execute function private.catat_log();

alter table public.mutasi enable row level security;
create policy mutasi_lihat on public.mutasi for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()));
create policy mutasi_tambah on public.mutasi for insert to authenticated
  with check ((select private.is_admin()) or rombel_id in (select private.rombel_wali()));
create policy mutasi_ubah on public.mutasi for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy mutasi_hapus on public.mutasi for delete to authenticated using ((select private.is_admin()));
grant select, insert, update, delete on public.mutasi to authenticated, service_role;
