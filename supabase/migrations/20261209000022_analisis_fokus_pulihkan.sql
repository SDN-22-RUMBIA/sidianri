-- SIDIANRI · Fase 5: analisis murid, rekap kehadiran semester, fokus Rapor Pendidikan pada TP, pengecualian pemulihan data.
-- Hanya menambah kolom/fungsi dan mengganti isi fungsi; tidak mengubah policy.

-- ── TP yang menjadi fokus Rapor Pendidikan ──
alter table public.tujuan_pembelajaran add column if not exists rp_fokus_id uuid references public.rp_rekomendasi (id) on delete set null;
create index if not exists tp_rp_fokus_idx on public.tujuan_pembelajaran (rp_fokus_id);

-- ── Rekap kehadiran harian per murid dalam satu semester ──
create or replace function public.rekap_kehadiran_semester(p_semester uuid)
returns table (siswa_id uuid, rombel_id uuid, hadir int, sakit int, izin int, alpa int, total int)
language sql stable security definer set search_path = '' as $$
  select a.siswa_id, a.rombel_id,
    count(*) filter (where a.status = 'H')::int, count(*) filter (where a.status = 'S')::int,
    count(*) filter (where a.status = 'I')::int, count(*) filter (where a.status = 'A')::int, count(*)::int
  from public.absensi_harian a
  join public.semester s on s.id = p_semester
  join public.rombel r on r.id = a.rombel_id and r.tahun_ajaran_id = s.tahun_ajaran_id
  where a.tanggal >= coalesce(s.tanggal_mulai, '1900-01-01') and a.tanggal <= coalesce(s.tanggal_selesai, current_date)
    and (private.is_pimpinan() or a.rombel_id in (select private.rombel_terkait()))
  group by a.siswa_id, a.rombel_id;
$$;
revoke all on function public.rekap_kehadiran_semester(uuid) from public, anon;
grant execute on function public.rekap_kehadiran_semester(uuid) to authenticated;

-- ── Analisis satu murid: tiap semester sejak kelas 1 (rata-rata murid vs kelas, kehadiran) + nilai per mapel ──
create or replace function public.analisis_murid(p_siswa uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare hasil jsonb;
begin
  if not (private.is_pimpinan()
          or p_siswa in (select private.siswa_terkait())
          or p_siswa in (select private.siswa_asuh())
          or exists (select 1 from public.anggota_rombel ar join public.rombel r on r.id = ar.rombel_id
                     where ar.siswa_id = p_siswa and r.wali_kelas_id = auth.uid())) then
    raise exception 'Anda tidak berhak melihat analisis murid ini.';
  end if;

  with smt as (
    select s.id, s.nomor, s.tanggal_mulai, s.tanggal_selesai, ta.nama as ta, r.id as rombel_id, r.nama as kelas, r.tingkat
    from public.anggota_rombel ar
    join public.rombel r on r.id = ar.rombel_id
    join public.tahun_ajaran ta on ta.id = r.tahun_ajaran_id
    join public.semester s on s.tahun_ajaran_id = ta.id
    where ar.siswa_id = p_siswa
  ),
  per_smt as (
    select m.*,
      (select round(avg(n.nilai)::numeric, 1) from public.nilai_akhir n where n.siswa_id = p_siswa and n.semester_id = m.id and n.nilai is not null) as rata_murid,
      (select round(avg(n.nilai)::numeric, 1) from public.nilai_akhir n where n.rombel_id = m.rombel_id and n.semester_id = m.id and n.nilai is not null) as rata_kelas,
      (select count(*) from public.absensi_harian a where a.siswa_id = p_siswa and a.rombel_id = m.rombel_id
         and a.tanggal >= coalesce(m.tanggal_mulai, '1900-01-01') and a.tanggal <= coalesce(m.tanggal_selesai, current_date)) as hari,
      (select count(*) from public.absensi_harian a where a.siswa_id = p_siswa and a.rombel_id = m.rombel_id and a.status = 'H'
         and a.tanggal >= coalesce(m.tanggal_mulai, '1900-01-01') and a.tanggal <= coalesce(m.tanggal_selesai, current_date)) as hadir,
      (select round(100.0 * count(*) filter (where a.status = 'H') / nullif(count(*), 0), 1) from public.absensi_harian a
         where a.rombel_id = m.rombel_id and a.tanggal >= coalesce(m.tanggal_mulai, '1900-01-01') and a.tanggal <= coalesce(m.tanggal_selesai, current_date)) as hadir_kelas
    from smt m
  ),
  per_mapel as (
    select n.semester_id, n.mapel_id, mp.nama as mapel, mp.urutan, n.nilai,
      (select round(avg(x.nilai)::numeric, 1) from public.nilai_akhir x where x.rombel_id = n.rombel_id and x.semester_id = n.semester_id and x.mapel_id = n.mapel_id and x.nilai is not null) as rata_kelas,
      coalesce((select p.kktp from public.pengampu p where p.rombel_id = n.rombel_id and p.mapel_id = n.mapel_id and p.semester_id = n.semester_id limit 1), mp.kktp) as kktp
    from public.nilai_akhir n join public.mapel mp on mp.id = n.mapel_id
    where n.siswa_id = p_siswa and n.nilai is not null
  )
  select jsonb_build_object(
    'semester', coalesce((select jsonb_agg(to_jsonb(p) order by p.ta, p.nomor) from per_smt p), '[]'),
    'mapel', coalesce((select jsonb_agg(to_jsonb(x) order by x.urutan) from per_mapel x), '[]')
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.analisis_murid(uuid) from public, anon;
grant execute on function public.analisis_murid(uuid) to authenticated;

-- ── Pemulihan data oleh fungsi drive (service role, tanpa pengguna): jangan dihalangi penjaga kelengkapan rapor ──
create or replace function private.cek_rapor_lengkap()
returns trigger language plpgsql security definer set search_path = '' as $$
declare kurang text; nama text;
begin
  if auth.uid() is not null
     and new.status in ('diajukan', 'final')
     and (tg_op = 'INSERT' or old.status = 'draf')
     and not private.is_admin() then
    kurang := private.kekurangan_rapor(new.siswa_id, new.rombel_id, new.semester_id);
    if new.keputusan is not null and kurang is not null then
      kurang := nullif(trim(both '; ' from replace(kurang, 'keputusan kenaikan belum diisi', '')), '');
    end if;
    if kurang is not null then
      select s.nama into nama from public.siswa s where s.id = new.siswa_id;
      raise exception 'Rapor % belum bisa diajukan: %. Lengkapi di menu Nilai/Rapor.', coalesce(nama, 'murid'), kurang
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
