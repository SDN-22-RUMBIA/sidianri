-- SIDIANRI · (1) rapor tidak bisa diajukan/disetujui bila penilaian, centang TP, atau nilai akhir masih kosong
--            (2) jurnal mengajar menautkan TP dari Daftar TP
-- Migrasi ini hanya menambah (kolom, fungsi, trigger); tidak mengubah policy.

-- ── (1) Penjaga kelengkapan rapor ──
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
      having count(*) > 0)
  ), '');
$$;
revoke all on function private.kekurangan_rapor(uuid, uuid, uuid) from public, anon;
grant execute on function private.kekurangan_rapor(uuid, uuid, uuid) to authenticated;

create or replace function private.cek_rapor_lengkap()
returns trigger language plpgsql security definer set search_path = '' as $$
declare kurang text; nama text;
begin
  -- hanya saat berpindah dari draf ke diajukan/final; operator boleh melewati
  if new.status in ('diajukan', 'final')
     and (tg_op = 'INSERT' or old.status = 'draf')
     and not private.is_admin() then
    kurang := private.kekurangan_rapor(new.siswa_id, new.rombel_id, new.semester_id);
    if kurang is not null then
      select s.nama into nama from public.siswa s where s.id = new.siswa_id;
      raise exception 'Rapor % belum bisa diajukan: %. Lengkapi di menu Nilai.', coalesce(nama, 'murid'), kurang
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.cek_rapor_lengkap() from public, anon;

create trigger rapor_harus_lengkap before insert or update of status on public.rapor
  for each row execute function private.cek_rapor_lengkap();

-- ── (2) Jurnal: TP dari Daftar TP ──
alter table public.jurnal_mengajar add column if not exists tp_id uuid references public.tujuan_pembelajaran (id) on delete set null;
create index if not exists jurnal_tp_idx on public.jurnal_mengajar (tp_id);

-- TP harus milik kelas, mapel, dan semester yang sama dengan jurnal
create or replace function private.cek_jurnal_tp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tp_id is not null and not exists (
    select 1 from public.tujuan_pembelajaran t
    where t.id = new.tp_id and t.rombel_id = new.rombel_id and t.semester_id = new.semester_id
      and t.mapel_id is not distinct from new.mapel_id
  ) then
    raise exception 'TP tidak cocok dengan kelas/mapel jurnal ini' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function private.cek_jurnal_tp() from public, anon;

create trigger jurnal_tp_cocok before insert or update of tp_id, rombel_id, mapel_id, semester_id on public.jurnal_mengajar
  for each row execute function private.cek_jurnal_tp();
