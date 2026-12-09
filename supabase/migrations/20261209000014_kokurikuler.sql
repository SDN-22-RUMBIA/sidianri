-- SIDIANRI · kokurikuler: kegiatan per kelas per semester, capaian murid per dimensi profil lulusan

create table public.kokurikuler (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  nama text not null,
  deskripsi text,
  dimensi text[] not null default '{}' check (dimensi <@ array['keimanan', 'kewargaan', 'penalaran_kritis', 'kreativitas', 'kolaborasi', 'kemandirian', 'kesehatan', 'komunikasi']::text[]),
  urutan smallint not null default 1,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index kokurikuler_rombel_idx on public.kokurikuler (rombel_id, semester_id);
create index kokurikuler_semester_idx on public.kokurikuler (semester_id);
create index kokurikuler_pembuat_idx on public.kokurikuler (dibuat_oleh);
create trigger log_kokurikuler after insert or update or delete on public.kokurikuler for each row execute function private.catat_log();

alter table public.kokurikuler enable row level security;
create policy kk_lihat on public.kokurikuler for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy kk_tambah on public.kokurikuler for insert to authenticated with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy kk_ubah on public.kokurikuler for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id)) with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy kk_hapus on public.kokurikuler for delete to authenticated using (private.boleh_isi_rapor(rombel_id, semester_id));
grant select, insert, update, delete on public.kokurikuler to authenticated, service_role;

create table public.nilai_kokurikuler (
  id uuid primary key default gen_random_uuid(),
  kokurikuler_id uuid not null references public.kokurikuler (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  dimensi text not null check (dimensi in ('keimanan', 'kewargaan', 'penalaran_kritis', 'kreativitas', 'kolaborasi', 'kemandirian', 'kesehatan', 'komunikasi')),
  capaian text not null check (capaian in ('sangat_baik', 'baik', 'perlu_penguatan')),
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (kokurikuler_id, siswa_id, dimensi)
);
create index nk_siswa_idx on public.nilai_kokurikuler (siswa_id, semester_id);
create index nk_rombel_idx on public.nilai_kokurikuler (rombel_id, semester_id);
create index nk_semester_idx on public.nilai_kokurikuler (semester_id);
create index nk_pengisi_idx on public.nilai_kokurikuler (diisi_oleh);

-- kegiatan harus milik kelas dan semester yang sama
create or replace function private.kokurikuler_cocok(k uuid, r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kokurikuler where id = k and rombel_id = r and semester_id = s);
$$;
revoke all on function private.kokurikuler_cocok(uuid, uuid, uuid) from public, anon;
grant execute on function private.kokurikuler_cocok(uuid, uuid, uuid) to authenticated;

alter table public.nilai_kokurikuler enable row level security;
create policy nk_lihat on public.nilai_kokurikuler for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));
create policy nk_tambah on public.nilai_kokurikuler for insert to authenticated
  with check (private.boleh_isi_rapor(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and private.kokurikuler_cocok(kokurikuler_id, rombel_id, semester_id));
create policy nk_ubah on public.nilai_kokurikuler for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_rapor(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and private.kokurikuler_cocok(kokurikuler_id, rombel_id, semester_id));
create policy nk_hapus on public.nilai_kokurikuler for delete to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));
grant select, insert, update, delete on public.nilai_kokurikuler to authenticated, service_role;
