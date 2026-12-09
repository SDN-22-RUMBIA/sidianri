-- SIDIANRI · perbaikan cek kelengkapan: keputusan dibaca dari baris yang disimpan ATAU baris lama (upsert)
create or replace function private.cek_rapor_lengkap()
returns trigger language plpgsql security definer set search_path = '' as $$
declare kurang text; nama text;
begin
  if new.status in ('diajukan', 'final')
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
