-- SIDIANRI · penilaian lengkap (semester 1 dan 2): TP, komponen nilai, bobot, centang capaian TP, remedi

-- ── Tujuan pembelajaran per kelas, mapel, semester ──
create table public.tujuan_pembelajaran (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  kode text not null,
  rumusan text not null,
  ringkas text,
  urutan smallint not null default 1,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index tp_kelas_idx on public.tujuan_pembelajaran (rombel_id, mapel_id, semester_id);
create index tp_mapel_idx on public.tujuan_pembelajaran (mapel_id);
create index tp_semester_idx on public.tujuan_pembelajaran (semester_id);
create index tp_pembuat_idx on public.tujuan_pembelajaran (dibuat_oleh);

-- ── Komponen penilaian (harian, ulangan harian, STS, SAS, lain) ──
create table public.komponen_nilai (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  jenis text not null check (jenis in ('harian', 'uh', 'sts', 'sas', 'lain')),
  judul text not null,
  tanggal date,
  tp_id uuid references public.tujuan_pembelajaran (id) on delete set null,
  urutan smallint not null default 1,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index kn_kelas_idx on public.komponen_nilai (rombel_id, mapel_id, semester_id);
create index kn_mapel_idx on public.komponen_nilai (mapel_id);
create index kn_semester_idx on public.komponen_nilai (semester_id);
create index kn_tp_idx on public.komponen_nilai (tp_id);
create index kn_pembuat_idx on public.komponen_nilai (dibuat_oleh);

create table public.nilai_komponen (
  id uuid primary key default gen_random_uuid(),
  komponen_id uuid not null references public.komponen_nilai (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  nilai smallint check (nilai between 0 and 100),
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (komponen_id, siswa_id)
);
create index nkp_kelas_idx on public.nilai_komponen (rombel_id, mapel_id, semester_id);
create index nkp_siswa_idx on public.nilai_komponen (siswa_id, semester_id);
create index nkp_mapel_idx on public.nilai_komponen (mapel_id);
create index nkp_semester_idx on public.nilai_komponen (semester_id);
create index nkp_pengisi_idx on public.nilai_komponen (diisi_oleh);

-- ── Bobot per kelas, mapel, semester ──
create table public.bobot_nilai (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  harian smallint not null default 20 check (harian between 0 and 100),
  uh smallint not null default 25 check (uh between 0 and 100),
  sts smallint not null default 20 check (sts between 0 and 100),
  sas smallint not null default 25 check (sas between 0 and 100),
  kehadiran smallint not null default 10 check (kehadiran between 0 and 100),
  lain smallint not null default 0 check (lain between 0 and 100),
  diubah_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (rombel_id, mapel_id, semester_id)
);
create index bn_mapel_idx on public.bobot_nilai (mapel_id);
create index bn_semester_idx on public.bobot_nilai (semester_id);
create index bn_pengubah_idx on public.bobot_nilai (diubah_oleh);

-- ── Centang capaian TP per murid ──
create table public.capaian_tp (
  id uuid primary key default gen_random_uuid(),
  tp_id uuid not null references public.tujuan_pembelajaran (id) on delete cascade,
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  tercapai boolean not null,
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (tp_id, siswa_id)
);
create index ctp_kelas_idx on public.capaian_tp (rombel_id, mapel_id, semester_id);
create index ctp_siswa_idx on public.capaian_tp (siswa_id, semester_id);
create index ctp_mapel_idx on public.capaian_tp (mapel_id);
create index ctp_semester_idx on public.capaian_tp (semester_id);
create index ctp_pengisi_idx on public.capaian_tp (diisi_oleh);

-- ── Remedi: nilai perbaikan disimpan terpisah, nilai asli tidak berubah ──
create table public.nilai_remedi (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  mapel_id uuid not null references public.mapel (id) on delete restrict,
  semester_id uuid not null references public.semester (id) on delete restrict,
  nilai_perbaikan smallint check (nilai_perbaikan between 0 and 100),
  catatan text,
  tanggal date,
  diisi_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, mapel_id, semester_id)
);
create index nr_kelas_idx on public.nilai_remedi (rombel_id, semester_id);
create index nr_mapel_idx on public.nilai_remedi (mapel_id);
create index nr_semester_idx on public.nilai_remedi (semester_id);
create index nr_pengisi_idx on public.nilai_remedi (diisi_oleh);

-- komponen dan TP harus milik kelas, mapel, semester yang sama dengan barisnya
create or replace function private.komponen_cocok(k uuid, r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.komponen_nilai where id = k and rombel_id = r and mapel_id = m and semester_id = s);
$$;
create or replace function private.tp_cocok(t uuid, r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select t is null or exists (select 1 from public.tujuan_pembelajaran where id = t and rombel_id = r and mapel_id = m and semester_id = s);
$$;
revoke all on function private.komponen_cocok(uuid, uuid, uuid, uuid), private.tp_cocok(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function private.komponen_cocok(uuid, uuid, uuid, uuid), private.tp_cocok(uuid, uuid, uuid, uuid) to authenticated;

-- RLS: lihat = pimpinan, guru terkait kelas, wali kelas sekarang (riwayat); ubah = boleh_isi_nilai
alter table public.tujuan_pembelajaran enable row level security;
create policy tp_lihat on public.tujuan_pembelajaran for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy tp_tambah on public.tujuan_pembelajaran for insert to authenticated with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy tp_ubah on public.tujuan_pembelajaran for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id)) with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy tp_hapus on public.tujuan_pembelajaran for delete to authenticated using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));

alter table public.komponen_nilai enable row level security;
create policy kn_lihat on public.komponen_nilai for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy kn_tambah on public.komponen_nilai for insert to authenticated
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.tp_cocok(tp_id, rombel_id, mapel_id, semester_id));
create policy kn_ubah on public.komponen_nilai for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id))
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.tp_cocok(tp_id, rombel_id, mapel_id, semester_id));
create policy kn_hapus on public.komponen_nilai for delete to authenticated using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));

alter table public.bobot_nilai enable row level security;
create policy bn_lihat on public.bobot_nilai for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()));
create policy bn_tambah on public.bobot_nilai for insert to authenticated with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy bn_ubah on public.bobot_nilai for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id)) with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy bn_hapus on public.bobot_nilai for delete to authenticated using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));

alter table public.nilai_komponen enable row level security;
create policy nkp_lihat on public.nilai_komponen for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));
create policy nkp_tambah on public.nilai_komponen for insert to authenticated
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and private.komponen_cocok(komponen_id, rombel_id, mapel_id, semester_id));
create policy nkp_ubah on public.nilai_komponen for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and private.komponen_cocok(komponen_id, rombel_id, mapel_id, semester_id));
create policy nkp_hapus on public.nilai_komponen for delete to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));

alter table public.capaian_tp enable row level security;
create policy ctp_lihat on public.capaian_tp for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));
create policy ctp_tambah on public.capaian_tp for insert to authenticated
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and tp_id is not null and private.tp_cocok(tp_id, rombel_id, mapel_id, semester_id));
create policy ctp_ubah on public.capaian_tp for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id))
  with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id)
              and private.tp_cocok(tp_id, rombel_id, mapel_id, semester_id));
create policy ctp_hapus on public.capaian_tp for delete to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id) and private.rapor_terbuka(siswa_id, semester_id));

-- remedi boleh diisi walau rapor sudah final (nilai asli tidak berubah)
alter table public.nilai_remedi enable row level security;
create policy nr_lihat on public.nilai_remedi for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));
create policy nr_tambah on public.nilai_remedi for insert to authenticated with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy nr_ubah on public.nilai_remedi for update to authenticated
  using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id)) with check (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));
create policy nr_hapus on public.nilai_remedi for delete to authenticated using (private.boleh_isi_nilai(rombel_id, mapel_id, semester_id));

grant select, insert, update, delete on public.tujuan_pembelajaran, public.komponen_nilai, public.nilai_komponen,
  public.bobot_nilai, public.capaian_tp, public.nilai_remedi to authenticated, service_role;

create trigger log_tp after insert or update or delete on public.tujuan_pembelajaran for each row execute function private.catat_log();
create trigger log_komponen after insert or update or delete on public.komponen_nilai for each row execute function private.catat_log();
create trigger log_bobot after insert or update or delete on public.bobot_nilai for each row execute function private.catat_log();
create trigger log_remedi after insert or update or delete on public.nilai_remedi for each row execute function private.catat_log();
