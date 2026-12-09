-- SIDIANRI · Fase 3 lanjutan: sikap dan perilaku, permintaan buka kunci semester, keputusan rapor semester 2.
-- Hanya menambah tabel/kolom/fungsi dan mengganti isi fungsi bantu; tidak menghapus atau mengganti policy.

-- ── Sikap dan perilaku ─────────────────────────────────────────
-- Templat sekolah (rombel_id null) diatur operator; wali kelas boleh menambah templat untuk kelasnya.
create table public.templat_sikap (
  id uuid primary key default gen_random_uuid(),
  teks text not null,
  rombel_id uuid references public.rombel (id) on delete cascade,
  urutan smallint not null default 50,
  aktif boolean not null default true,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index ts_rombel_idx on public.templat_sikap (rombel_id);
create index ts_pembuat_idx on public.templat_sikap (dibuat_oleh);

insert into public.templat_sikap (teks, urutan) values
  ('Jujur dalam ucapan dan tindakan', 1),
  ('Disiplin dan tepat waktu', 2),
  ('Bertanggung jawab menyelesaikan tugas', 3),
  ('Santun kepada guru dan teman', 4),
  ('Peduli dan suka menolong', 5),
  ('Percaya diri dan berani bertanya', 6),
  ('Mandiri dalam belajar', 7),
  ('Taat beribadah', 8),
  ('Menjaga kebersihan diri dan kelas', 9),
  ('Mampu bekerja sama dalam kelompok', 10);

-- Satu centang per murid, per sikap, per tanggal: menonjol (ketuk 1×) atau perlu dibina (ketuk 2×). Tidak dicetak di rapor.
create table public.catatan_sikap (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  templat_id uuid not null references public.templat_sikap (id) on delete cascade,
  nilai text not null check (nilai in ('menonjol', 'dibina')),
  tanggal date not null default current_date,
  dicatat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  unique (siswa_id, templat_id, tanggal)
);
create index cs_kelas_idx on public.catatan_sikap (rombel_id, semester_id);
create index cs_siswa_idx on public.catatan_sikap (siswa_id, semester_id);
create index cs_semester_idx on public.catatan_sikap (semester_id);
create index cs_templat_idx on public.catatan_sikap (templat_id);
create index cs_pencatat_idx on public.catatan_sikap (dicatat_oleh);

alter table public.templat_sikap enable row level security;
create policy ts_lihat on public.templat_sikap for select to authenticated using ((select private.aktif()));
create policy ts_tambah on public.templat_sikap for insert to authenticated
  with check ((select private.is_admin()) or (rombel_id is not null and rombel_id in (select private.rombel_wali())));
create policy ts_ubah on public.templat_sikap for update to authenticated
  using ((select private.is_admin()) or (rombel_id is not null and rombel_id in (select private.rombel_wali())))
  with check ((select private.is_admin()) or (rombel_id is not null and rombel_id in (select private.rombel_wali())));
create policy ts_hapus on public.templat_sikap for delete to authenticated
  using ((select private.is_admin()) or (rombel_id is not null and rombel_id in (select private.rombel_wali())));

alter table public.catatan_sikap enable row level security;
create policy cs_lihat on public.catatan_sikap for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_wali()) or siswa_id in (select private.siswa_wali_kini()));
create policy cs_tambah on public.catatan_sikap for insert to authenticated with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy cs_ubah on public.catatan_sikap for update to authenticated
  using (private.boleh_isi_rapor(rombel_id, semester_id)) with check (private.boleh_isi_rapor(rombel_id, semester_id));
create policy cs_hapus on public.catatan_sikap for delete to authenticated using (private.boleh_isi_rapor(rombel_id, semester_id));

grant select, insert, update, delete on public.templat_sikap, public.catatan_sikap to authenticated, service_role;
create trigger catatan_sikap_diubah before update on public.catatan_sikap for each row execute function private.set_diubah();
create trigger log_templat_sikap after insert or update or delete on public.templat_sikap for each row execute function private.catat_log();

-- ── Permintaan buka kunci semester ────────────────────────────
create table public.permintaan_buka_kunci (
  id uuid primary key default gen_random_uuid(),
  rombel_id uuid not null references public.rombel (id) on delete cascade,
  semester_id uuid not null references public.semester (id) on delete restrict,
  pemohon uuid not null default auth.uid() references public.profil (id) on delete restrict,
  alasan text not null check (length(trim(alasan)) >= 5),
  hari_diminta smallint not null default 3 check (hari_diminta between 1 and 14),
  status text not null default 'menunggu' check (status in ('menunggu', 'diizinkan', 'ditolak', 'dicabut')),
  sampai date,
  diputuskan_oleh uuid references public.profil (id) on delete set null,
  diputuskan_pada timestamptz,
  catatan_kepsek text,
  dibuat_pada timestamptz not null default now()
);
create index pbk_kelas_idx on public.permintaan_buka_kunci (rombel_id, semester_id);
create index pbk_semester_idx on public.permintaan_buka_kunci (semester_id);
create index pbk_pemohon_idx on public.permintaan_buka_kunci (pemohon);
create index pbk_pemutus_idx on public.permintaan_buka_kunci (diputuskan_oleh);

alter table public.permintaan_buka_kunci enable row level security;
create policy pbk_lihat on public.permintaan_buka_kunci for select to authenticated
  using ((select private.is_pimpinan()) or pemohon = (select auth.uid()) or rombel_id in (select private.rombel_terkait()));
create policy pbk_tambah on public.permintaan_buka_kunci for insert to authenticated
  with check (pemohon = (select auth.uid()) and status = 'menunggu' and sampai is null and diputuskan_oleh is null
              and ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait())));
create policy pbk_hapus on public.permintaan_buka_kunci for delete to authenticated
  using (pemohon = (select auth.uid()) and status = 'menunggu');
grant select, insert, delete on public.permintaan_buka_kunci to authenticated;
grant select, insert, update, delete on public.permintaan_buka_kunci to service_role;
create trigger log_buka_kunci after insert or update or delete on public.permintaan_buka_kunci for each row execute function private.catat_log();

-- Kepala sekolah/operator memutuskan: izinkan (beberapa hari), tolak, atau cabut izin. Juga bisa membuka langsung tanpa permintaan.
create or replace function public.putuskan_buka_kunci(p_id uuid, aksi text, hari int default null, catatan text default null)
returns date language plpgsql security definer set search_path = '' as $$
declare h int; batas date;
begin
  if not private.is_pimpinan() then raise exception 'Hanya kepala sekolah atau operator yang dapat memutuskan.'; end if;
  if aksi = 'izinkan' then
    h := greatest(1, least(14, coalesce(hari, (select hari_diminta from public.permintaan_buka_kunci where id = p_id), 3)));
    batas := current_date + h - 1;
    update public.permintaan_buka_kunci set status = 'diizinkan', sampai = batas, diputuskan_oleh = auth.uid(), diputuskan_pada = now(),
      catatan_kepsek = nullif(trim(coalesce(catatan, '')), '')
    where id = p_id and status = 'menunggu';
  elsif aksi = 'tolak' then
    update public.permintaan_buka_kunci set status = 'ditolak', diputuskan_oleh = auth.uid(), diputuskan_pada = now(),
      catatan_kepsek = nullif(trim(coalesce(catatan, '')), '')
    where id = p_id and status = 'menunggu';
  elsif aksi = 'cabut' then
    update public.permintaan_buka_kunci set status = 'dicabut', sampai = current_date - 1, diputuskan_oleh = auth.uid(), diputuskan_pada = now()
    where id = p_id and status = 'diizinkan';
  else
    raise exception 'Aksi tidak dikenal';
  end if;
  if not found then raise exception 'Permintaan tidak ditemukan atau sudah diputuskan.'; end if;
  return batas;
end $$;
revoke all on function public.putuskan_buka_kunci(uuid, text, int, text) from public, anon;
grant execute on function public.putuskan_buka_kunci(uuid, text, int, text) to authenticated;

create or replace function private.kunci_dibuka(r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.permintaan_buka_kunci
    where rombel_id = r and semester_id = s and status = 'diizinkan' and sampai >= current_date
  );
$$;
revoke all on function private.kunci_dibuka(uuid, uuid) from public, anon;
grant execute on function private.kunci_dibuka(uuid, uuid) to authenticated;

-- Hak isi kini juga terbuka selama izin buka kunci kelas itu berlaku.
create or replace function private.boleh_isi_nilai(r uuid, m uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (
    (private.semester_terbuka(s) or private.kunci_dibuka(r, s)) and (
      r in (select private.rombel_wali())
      or exists (
        select 1 from public.pengampu p
        where p.rombel_id = r and p.mapel_id = m and p.semester_id = s and p.guru_id = (select auth.uid())
      )
    )
  );
$$;

create or replace function private.boleh_isi_rapor(r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or ((private.semester_terbuka(s) or private.kunci_dibuka(r, s)) and r in (select private.rombel_wali()));
$$;

create or replace function private.boleh_isi_p5(r uuid, s uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.boleh_isi_rapor(r, s) or (private.is_koordinator_p5() and (private.semester_terbuka(s) or private.kunci_dibuka(r, s)));
$$;

-- ── Keputusan rapor semester 2 ────────────────────────────────
alter table public.rapor add column if not exists keputusan public.keputusan_akhir;

-- Kelengkapan: semester 2 wajib berisi keputusan; catatan wali juga wajib.
create or replace function private.kekurangan_rapor(siswa uuid, r uuid, s uuid)
returns text language sql stable security definer set search_path = '' as $$
  select nullif(concat_ws('; ',
    (select format('%s penilaian kosong', count(*)) from public.komponen_nilai k
      where k.rombel_id = r and k.semester_id = s
        and not exists (select 1 from public.nilai_komponen n where n.komponen_id = k.id and n.siswa_id = siswa and n.nilai is not null)
      having count(*) > 0),
    (select format('%s TP belum dicentang', count(*)) from public.tujuan_pembelajaran t
      where t.rombel_id = r and t.semester_id = s
        and not exists (select 1 from public.capaian_tp c where c.tp_id = t.id and c.siswa_id = siswa)
      having count(*) > 0),
    (select format('%s nilai akhir kosong', count(*)) from (
        select distinct mapel_id from public.komponen_nilai where rombel_id = r and semester_id = s
        union select distinct mapel_id from public.tujuan_pembelajaran where rombel_id = r and semester_id = s
      ) m
      where not exists (select 1 from public.nilai_akhir a where a.siswa_id = siswa and a.mapel_id = m.mapel_id and a.semester_id = s and a.nilai is not null)
      having count(*) > 0),
    (select 'keputusan kenaikan belum diisi' from public.semester sm
      where sm.id = s and sm.nomor = 2
        and not exists (select 1 from public.rapor x where x.siswa_id = siswa and x.semester_id = s and x.keputusan is not null))
  ), '');
$$;

-- keputusan juga diperiksa dari baris yang sedang disimpan (belum ada di tabel saat INSERT)
create or replace function private.cek_rapor_lengkap()
returns trigger language plpgsql security definer set search_path = '' as $$
declare kurang text; nama text;
begin
  if new.status in ('diajukan', 'final')
     and (tg_op = 'INSERT' or old.status = 'draf')
     and not private.is_admin() then
    kurang := private.kekurangan_rapor(new.siswa_id, new.rombel_id, new.semester_id);
    if new.keputusan is not null then
      kurang := nullif(trim(both '; ' from replace(coalesce(kurang, ''), 'keputusan kenaikan belum diisi', '')), '');
    elsif exists (select 1 from public.semester where id = new.semester_id and nomor = 2) and coalesce(kurang, '') not like '%keputusan%' then
      kurang := concat_ws('; ', kurang, 'keputusan kenaikan belum diisi');
    end if;
    if kurang is not null then
      select s.nama into nama from public.siswa s where s.id = new.siswa_id;
      raise exception 'Rapor % belum bisa diajukan: %. Lengkapi di menu Nilai/Rapor.', coalesce(nama, 'murid'), kurang
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
