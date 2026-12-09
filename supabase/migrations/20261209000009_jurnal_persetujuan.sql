-- SIDIANRI · jurnal mengajar dan alur persetujuan rapor

-- ── Jurnal mengajar ──────────────────────────────────────────
create table public.jurnal_mengajar (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  mapel_id uuid references public.mapel (id) on delete set null,
  guru_id uuid not null default auth.uid() references public.profil (id) on delete restrict,
  tanggal date not null,
  jam_ke text not null,
  tp text,
  kegiatan text,
  refleksi text,
  kendala text,
  tindak_lanjut text,
  catatan_kepsek text,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  unique (rombel_id, tanggal, jam_ke)
);
create index jurnal_rombel_tanggal_idx on public.jurnal_mengajar (rombel_id, tanggal);
create index jurnal_guru_tanggal_idx on public.jurnal_mengajar (guru_id, tanggal);
create index jurnal_semester_idx on public.jurnal_mengajar (semester_id);
create index jurnal_mapel_idx on public.jurnal_mengajar (mapel_id);
create trigger jurnal_diubah before update on public.jurnal_mengajar for each row execute function private.set_diubah();
create trigger log_jurnal after update or delete on public.jurnal_mengajar for each row execute function private.catat_log();

create or replace function private.boleh_isi_jurnal(r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or r in (select private.rombel_wali()) or exists (
    select 1 from public.pengampu p
    where p.rombel_id = r and p.semester_id = s and p.guru_id = (select auth.uid()) and (m is null or p.mapel_id = m)
  );
$$;
revoke all on function private.boleh_isi_jurnal(uuid, uuid, uuid) from public, anon;
grant execute on function private.boleh_isi_jurnal(uuid, uuid, uuid) to authenticated;

alter table public.jurnal_mengajar enable row level security;
create policy jurnal_lihat on public.jurnal_mengajar for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy jurnal_tambah on public.jurnal_mengajar for insert to authenticated
  with check (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id) and (guru_id = (select auth.uid()) or (select private.is_admin())));
create policy jurnal_ubah on public.jurnal_mengajar for update to authenticated
  using (guru_id = (select auth.uid()) or (select private.is_admin()))
  with check (private.boleh_isi_jurnal(rombel_id, mapel_id, semester_id) and (guru_id = (select auth.uid()) or (select private.is_admin())));
create policy jurnal_hapus on public.jurnal_mengajar for delete to authenticated
  using (guru_id = (select auth.uid()) or (select private.is_admin()));
grant select, insert, update, delete on public.jurnal_mengajar to authenticated, service_role;

-- Kepala sekolah memberi catatan pada jurnal guru
create or replace function public.catatan_jurnal(jurnal uuid, catatan text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_pimpinan() then raise exception 'Hanya kepala sekolah atau operator'; end if;
  update public.jurnal_mengajar set catatan_kepsek = nullif(trim(catatan), '') where id = jurnal;
end $$;
revoke all on function public.catatan_jurnal(uuid, text) from public, anon;
grant execute on function public.catatan_jurnal(uuid, text) to authenticated;

-- ── Persetujuan rapor ────────────────────────────────────────
alter table public.rapor drop constraint rapor_status_check;
alter table public.rapor add constraint rapor_status_check check (status in ('draf', 'diajukan', 'final'));
alter table public.rapor
  add column cara_setuju text check (cara_setuju in ('akun', 'lisan')),
  add column pakta text,
  add column tanggal_lisan date,
  add column disetujui_oleh uuid references public.profil (id) on delete set null,
  add column diketahui_pada timestamptz,
  add column catatan_kembali text;
create index rapor_disetujui_oleh_idx on public.rapor (disetujui_oleh);

-- Wali kelas hanya boleh mengubah rapor berstatus draf (pengajuan dilakukan dari draf).
drop policy rapor_ubah on public.rapor;
create policy rapor_ubah on public.rapor for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id) and (status = 'draf' or (select private.is_admin())))
  with check (private.boleh_isi_rapor(rombel_id, semester_id) and (status in ('draf', 'diajukan') or cara_setuju = 'lisan' or (select private.is_admin())));

-- Keputusan kepala sekolah untuk satu kelas
create or replace function public.putuskan_rapor(r uuid, s uuid, aksi text, catatan text default null)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not private.is_pimpinan() then raise exception 'Hanya kepala sekolah atau operator'; end if;
  if aksi = 'setujui' then
    update public.rapor x set status = 'final', cara_setuju = 'akun', disetujui_oleh = auth.uid(),
      difinalkan_pada = now(), diketahui_pada = now(), catatan_kembali = null,
      kepsek_nama = coalesce((select kepala_nama from public.sekolah where id = 1), x.kepsek_nama),
      kepsek_nip = coalesce((select kepala_nip from public.sekolah where id = 1), x.kepsek_nip)
    where rombel_id = r and semester_id = s and status = 'diajukan';
  elsif aksi = 'tahu' then
    update public.rapor set diketahui_pada = now(), disetujui_oleh = auth.uid()
    where rombel_id = r and semester_id = s and status = 'final' and cara_setuju = 'lisan';
  elsif aksi in ('kembalikan', 'batalkan') then
    update public.rapor set status = 'draf', cara_setuju = null, difinalkan_pada = null, diketahui_pada = null,
      catatan_kembali = nullif(trim(coalesce(catatan, '')), '')
    where rombel_id = r and semester_id = s and status in ('diajukan', 'final');
  else
    raise exception 'Aksi tidak dikenal';
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.putuskan_rapor(uuid, uuid, text, text) from public, anon;
grant execute on function public.putuskan_rapor(uuid, uuid, text, text) to authenticated;

-- Nilai terkunci selama rapor murid diajukan atau sudah disetujui (kecuali operator)
create or replace function private.rapor_terbuka(siswa uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or not exists (
    select 1 from public.rapor where siswa_id = siswa and semester_id = s and status <> 'draf'
  );
$$;
revoke all on function private.rapor_terbuka(uuid, uuid) from public, anon;
grant execute on function private.rapor_terbuka(uuid, uuid) to authenticated;

drop policy na_tambah on public.nilai_akhir;
drop policy na_ubah on public.nilai_akhir;
drop policy na_hapus on public.nilai_akhir;
create policy na_tambah on public.nilai_akhir for insert to authenticated
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));
create policy na_ubah on public.nilai_akhir for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));
create policy na_hapus on public.nilai_akhir for delete to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));

drop policy rapor_tambah on public.rapor;
create policy rapor_tambah on public.rapor for insert to authenticated
  with check (private.boleh_isi_rapor(rombel_id, semester_id) and (status in ('draf', 'diajukan') or cara_setuju = 'lisan' or (select private.is_admin())));
