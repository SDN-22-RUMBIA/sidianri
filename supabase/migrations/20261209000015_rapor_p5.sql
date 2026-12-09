-- SIDIANRI · Rapor P5: projek per kelas per semester, capaian BB/MB/BSH/SB per sub-elemen, catatan proses

create or replace function private.is_koordinator_p5()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profil where id = (select auth.uid()) and aktif and 'koordinator_p5' = any (izin));
$$;

-- wali kelas kelas itu, operator, atau koordinator P5 (semester belum dikunci)
create or replace function private.boleh_isi_p5(r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.boleh_isi_rapor(r, s) or (private.is_koordinator_p5() and private.semester_terbuka(s));
$$;
revoke all on function private.is_koordinator_p5(), private.boleh_isi_p5(uuid, uuid) from public, anon;
grant execute on function private.is_koordinator_p5(), private.boleh_isi_p5(uuid, uuid) to authenticated;

create table public.projek_p5 (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  nama text not null,
  tema text not null,
  deskripsi text,
  -- [{kode, dimensi, elemen, sub}]
  sub_elemen jsonb not null default '[]' check (jsonb_typeof(sub_elemen) = 'array'),
  urutan smallint not null default 1,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index projek_p5_rombel_idx on public.projek_p5 (rombel_id, semester_id);
create index projek_p5_semester_idx on public.projek_p5 (semester_id);
create index projek_p5_pembuat_idx on public.projek_p5 (dibuat_oleh);
create trigger log_projek_p5 after insert or update or delete on public.projek_p5 for each row execute function private.catat_log();

alter table public.projek_p5 enable row level security;
create policy p5_lihat on public.projek_p5 for select to authenticated
  using ((select private.is_pimpinan()) or (select private.is_koordinator_p5()) or rombel_id in (select private.rombel_terkait()));
create policy p5_tambah on public.projek_p5 for insert to authenticated with check (private.boleh_isi_p5(rombel_id, semester_id));
create policy p5_ubah on public.projek_p5 for update to authenticated
  using (private.boleh_isi_p5(rombel_id, semester_id)) with check (private.boleh_isi_p5(rombel_id, semester_id));
create policy p5_hapus on public.projek_p5 for delete to authenticated using (private.boleh_isi_p5(rombel_id, semester_id));
grant select, insert, update, delete on public.projek_p5 to authenticated, service_role;

create or replace function private.projek_cocok(p uuid, r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projek_p5 where id = p and rombel_id = r and semester_id = s);
$$;
revoke all on function private.projek_cocok(uuid, uuid, uuid) from public, anon;
grant execute on function private.projek_cocok(uuid, uuid, uuid) to authenticated;

create table public.nilai_p5 (
  id uuid primary key default gen_random_uuid(),
  projek_id uuid not null references public.projek_p5 (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  kode text not null,
  capaian text not null check (capaian in ('BB', 'MB', 'BSH', 'SB')),
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (projek_id, siswa_id, kode)
);
create index np5_siswa_idx on public.nilai_p5 (siswa_id, semester_id);
create index np5_rombel_idx on public.nilai_p5 (rombel_id, semester_id);
create index np5_semester_idx on public.nilai_p5 (semester_id);
create index np5_pengisi_idx on public.nilai_p5 (diisi_oleh);

create table public.catatan_p5 (
  id uuid primary key default gen_random_uuid(),
  projek_id uuid not null references public.projek_p5 (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  catatan text not null,
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (projek_id, siswa_id)
);
create index cp5_siswa_idx on public.catatan_p5 (siswa_id, semester_id);
create index cp5_rombel_idx on public.catatan_p5 (rombel_id, semester_id);
create index cp5_semester_idx on public.catatan_p5 (semester_id);
create index cp5_pengisi_idx on public.catatan_p5 (diisi_oleh);

alter table public.nilai_p5 enable row level security;
create policy np5_lihat on public.nilai_p5 for select to authenticated
  using ((select private.is_pimpinan()) or (select private.is_koordinator_p5()) or rombel_id in (select private.rombel_terkait())
         or siswa_id in (select private.siswa_wali_kini()));
create policy np5_tambah on public.nilai_p5 for insert to authenticated
  with check (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id) and private.projek_cocok(projek_id, rombel_id, semester_id));
create policy np5_ubah on public.nilai_p5 for update to authenticated
  using (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id) and private.projek_cocok(projek_id, rombel_id, semester_id));
create policy np5_hapus on public.nilai_p5 for delete to authenticated
  using (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));
grant select, insert, update, delete on public.nilai_p5 to authenticated, service_role;

alter table public.catatan_p5 enable row level security;
create policy cp5_lihat on public.catatan_p5 for select to authenticated
  using ((select private.is_pimpinan()) or (select private.is_koordinator_p5()) or rombel_id in (select private.rombel_terkait())
         or siswa_id in (select private.siswa_wali_kini()));
create policy cp5_tambah on public.catatan_p5 for insert to authenticated
  with check (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id) and private.projek_cocok(projek_id, rombel_id, semester_id));
create policy cp5_ubah on public.catatan_p5 for update to authenticated
  using (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id) and private.projek_cocok(projek_id, rombel_id, semester_id));
create policy cp5_hapus on public.catatan_p5 for delete to authenticated
  using (private.boleh_isi_p5(rombel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));
grant select, insert, update, delete on public.catatan_p5 to authenticated, service_role;

-- koordinator P5 melihat murid dan anggota rombel tahun aktif (tanpa mengubah aturan yang sudah ada)
create policy siswa_lihat_p5 on public.siswa for select to authenticated using ((select private.is_koordinator_p5()));
create policy ar_lihat_p5 on public.anggota_rombel for select to authenticated using ((select private.is_koordinator_p5()));
