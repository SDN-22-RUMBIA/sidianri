-- SIDIANRI · Fase 2: absensi harian wali kelas dan hari libur
create table public.absensi_harian (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  tanggal date not null,
  status char(1) not null default 'H' check (status in ('H', 'S', 'I', 'A')),
  keterangan text,
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, tanggal)
);
create index absensi_rombel_tanggal_idx on public.absensi_harian (rombel_id, tanggal);
create index absensi_tanggal_idx on public.absensi_harian (tanggal);
create index absensi_pengisi_idx on public.absensi_harian (diisi_oleh);
create trigger absensi_diubah before update on public.absensi_harian for each row execute function private.set_diubah();
-- log hanya untuk perubahan (bukan setiap isian harian) agar log tidak membengkak
create trigger log_absensi after update or delete on public.absensi_harian for each row execute function private.catat_log();

create table public.hari_libur (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null unique,
  keterangan text not null,
  dibuat_pada timestamptz not null default now()
);

create or replace function private.boleh_isi_absen(r uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or r in (select private.rombel_wali());
$$;
revoke all on function private.boleh_isi_absen(uuid) from public, anon;
grant execute on function private.boleh_isi_absen(uuid) to authenticated;

alter table public.absensi_harian enable row level security;
alter table public.hari_libur enable row level security;

create policy abs_lihat on public.absensi_harian for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy abs_tambah on public.absensi_harian for insert to authenticated
  with check (private.boleh_isi_absen(rombel_id));
create policy abs_ubah on public.absensi_harian for update to authenticated
  using (private.boleh_isi_absen(rombel_id)) with check (private.boleh_isi_absen(rombel_id));
create policy abs_hapus on public.absensi_harian for delete to authenticated
  using (private.boleh_isi_absen(rombel_id));

create policy libur_lihat on public.hari_libur for select to authenticated using ((select private.aktif()));
create policy libur_tambah on public.hari_libur for insert to authenticated with check ((select private.is_pimpinan()));
create policy libur_ubah on public.hari_libur for update to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy libur_hapus on public.hari_libur for delete to authenticated using ((select private.is_pimpinan()));

grant select, insert, update, delete on public.absensi_harian, public.hari_libur to authenticated;
grant select, insert, update, delete on public.absensi_harian, public.hari_libur to service_role;
