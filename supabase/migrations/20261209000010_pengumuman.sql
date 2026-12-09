-- SIDIANRI · pengumuman dari kepala sekolah/operator, dengan catatan siapa sudah membaca
create table public.pengumuman (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  isi text not null,
  sasaran public.peran[] not null default '{}',   -- kosong = semua pengguna
  wajib_baca boolean not null default false,
  mulai date not null default current_date,
  selesai date,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  check (selesai is null or selesai >= mulai)
);
create index pengumuman_mulai_idx on public.pengumuman (mulai desc);
create index pengumuman_pembuat_idx on public.pengumuman (dibuat_oleh);

create table public.pengumuman_dibaca (
  pengumuman_id uuid not null references public.pengumuman (id) on delete cascade,
  pengguna_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  dibaca_pada timestamptz not null default now(),
  primary key (pengumuman_id, pengguna_id)
);
create index pengumuman_dibaca_pengguna_idx on public.pengumuman_dibaca (pengguna_id);

create or replace function private.peran_saya()
returns public.peran[] language sql stable security definer set search_path = '' as $$
  select coalesce((select peran from public.profil where id = (select auth.uid()) and aktif), '{}');
$$;
revoke all on function private.peran_saya() from public, anon;
grant execute on function private.peran_saya() to authenticated;

alter table public.pengumuman enable row level security;
alter table public.pengumuman_dibaca enable row level security;

create policy pgm_lihat on public.pengumuman for select to authenticated using (
  (select private.is_pimpinan())
  or ((select private.aktif()) and (cardinality(sasaran) = 0 or sasaran && (select private.peran_saya())))
);
create policy pgm_tambah on public.pengumuman for insert to authenticated with check ((select private.is_pimpinan()));
create policy pgm_ubah on public.pengumuman for update to authenticated using ((select private.is_pimpinan())) with check ((select private.is_pimpinan()));
create policy pgm_hapus on public.pengumuman for delete to authenticated using ((select private.is_pimpinan()));

create policy dibaca_lihat on public.pengumuman_dibaca for select to authenticated
  using (pengguna_id = (select auth.uid()) or (select private.is_pimpinan()));
create policy dibaca_tambah on public.pengumuman_dibaca for insert to authenticated
  with check (pengguna_id = (select auth.uid()) and (select private.aktif()));

grant select, insert, update, delete on public.pengumuman to authenticated, service_role;
grant select, insert on public.pengumuman_dibaca to authenticated;
grant select, insert, update, delete on public.pengumuman_dibaca to service_role;
