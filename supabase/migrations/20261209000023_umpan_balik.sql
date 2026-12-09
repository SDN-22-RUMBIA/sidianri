-- Fase 6 (uji coba): saran dan laporan masalah dari guru
create table public.umpan_balik (
  id uuid primary key default gen_random_uuid(),
  pengirim uuid not null default auth.uid() references public.profil (id) on delete cascade,
  jenis text not null default 'masalah' check (jenis in ('masalah', 'saran', 'pertanyaan')),
  halaman text check (char_length(halaman) <= 200),
  isi text not null check (char_length(btrim(isi)) between 5 and 2000),
  perangkat text check (char_length(perangkat) <= 300),
  status text not null default 'baru' check (status in ('baru', 'diproses', 'selesai')),
  tanggapan text check (char_length(tanggapan) <= 1000),
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create index umpan_balik_pengirim_idx on public.umpan_balik (pengirim);
create index umpan_balik_status_idx on public.umpan_balik (status, dibuat_pada desc);

alter table public.umpan_balik enable row level security;
create policy ub_lihat on public.umpan_balik for select to authenticated
  using (pengirim = (select auth.uid()) or (select private.is_admin()) or (select private.is_pimpinan()));
create policy ub_kirim on public.umpan_balik for insert to authenticated
  with check (pengirim = (select auth.uid()) and (select private.aktif()) and status = 'baru' and tanggapan is null);
create policy ub_tanggapi on public.umpan_balik for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update on public.umpan_balik to authenticated;
grant select, insert, update, delete on public.umpan_balik to service_role;
create trigger umpan_balik_diubah before update on public.umpan_balik for each row execute function private.set_diubah();
