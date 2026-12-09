-- SIDIANRI · buku induk digital (wali kelas baru melihat riwayat murid sejak kelas 1) dan proses kenaikan kelas

-- murid di kelas yang diwalikan pengguna ini pada tahun pelajaran aktif
create or replace function private.siswa_wali_kini()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select ar.siswa_id from public.anggota_rombel ar
  join public.rombel r on r.id = ar.rombel_id
  join public.tahun_ajaran t on t.id = r.tahun_ajaran_id and t.aktif
  where r.wali_kelas_id = (select auth.uid()) and private.aktif();
$$;
revoke all on function private.siswa_wali_kini() from public, anon;
grant execute on function private.siswa_wali_kini() to authenticated;

-- riwayat (tahun-tahun sebelumnya) ikut terbaca oleh wali kelas sekarang
drop policy na_lihat on public.nilai_akhir;
create policy na_lihat on public.nilai_akhir for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));

drop policy rapor_lihat on public.rapor;
create policy rapor_lihat on public.rapor for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));

drop policy ne_lihat on public.nilai_ekskul;
create policy ne_lihat on public.nilai_ekskul for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));

drop policy abs_lihat on public.absensi_harian;
create policy abs_lihat on public.absensi_harian for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait()) or siswa_id in (select private.siswa_wali_kini()));

drop policy ar_lihat on public.anggota_rombel;
create policy ar_lihat on public.anggota_rombel for select to authenticated
  using ((select private.is_pimpinan()) or rombel_id in (select private.rombel_terkait())
         or siswa_id in (select private.siswa_asuh()) or siswa_id in (select private.siswa_wali_kini()));

-- ── Proses kenaikan kelas ────────────────────────────────────
-- p_rencana: [{siswa_id, keputusan: naik|tinggal|lulus, rombel_baru}]; aman dijalankan ulang.
create or replace function public.proses_kenaikan(p_ta_lama uuid, p_ta_baru uuid, p_rencana jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  x jsonb;
  sid uuid;
  kep text;
  rb uuid;
  n_naik int := 0;
  n_tinggal int := 0;
  n_lulus int := 0;
begin
  if not private.is_admin() then raise exception 'Proses kenaikan kelas hanya dapat dijalankan superadmin.'; end if;
  if p_ta_lama = p_ta_baru then raise exception 'Tahun pelajaran baru harus berbeda dari tahun pelajaran lama.'; end if;
  if not exists (select 1 from public.tahun_ajaran where id = p_ta_baru) then raise exception 'Tahun pelajaran baru tidak ditemukan.'; end if;

  for x in select * from jsonb_array_elements(p_rencana) loop
    sid := (x->>'siswa_id')::uuid;
    kep := x->>'keputusan';
    rb := nullif(x->>'rombel_baru', '')::uuid;
    if kep is null or kep not in ('naik', 'tinggal', 'lulus') then raise exception 'Keputusan tidak dikenal untuk salah satu murid.'; end if;

    update public.anggota_rombel ar set keputusan = kep::public.keputusan_akhir
    from public.rombel r where r.id = ar.rombel_id and r.tahun_ajaran_id = p_ta_lama and ar.siswa_id = sid;

    -- hapus penempatan lama di tahun baru (bila proses diulang dengan tujuan berbeda)
    delete from public.anggota_rombel ar using public.rombel r
    where r.id = ar.rombel_id and r.tahun_ajaran_id = p_ta_baru and ar.siswa_id = sid and ar.rombel_id is distinct from rb;

    if kep = 'lulus' then
      update public.siswa set status = 'lulus' where id = sid and status = 'aktif';
      n_lulus := n_lulus + 1;
    else
      if rb is null or not exists (select 1 from public.rombel where id = rb and tahun_ajaran_id = p_ta_baru) then
        raise exception 'Kelas tujuan di tahun pelajaran baru belum dipilih untuk sebagian murid.';
      end if;
      update public.siswa set status = 'aktif' where id = sid and status = 'lulus';
      insert into public.anggota_rombel (rombel_id, siswa_id) values (rb, sid) on conflict (rombel_id, siswa_id) do nothing;
      if kep = 'naik' then n_naik := n_naik + 1; else n_tinggal := n_tinggal + 1; end if;
    end if;
  end loop;

  return jsonb_build_object('naik', n_naik, 'tinggal', n_tinggal, 'lulus', n_lulus);
end $$;
revoke all on function public.proses_kenaikan(uuid, uuid, jsonb) from public, anon;
grant execute on function public.proses_kenaikan(uuid, uuid, jsonb) to authenticated;
