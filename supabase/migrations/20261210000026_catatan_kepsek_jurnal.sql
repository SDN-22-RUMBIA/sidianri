-- Kepala sekolah memberi catatan pada jurnal mengajar guru (tanpa mengubah isi jurnal)
create or replace function public.catat_jurnal_kepsek(p_id uuid, p_catatan text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_pimpinan() then
    raise exception 'Hanya kepala sekolah atau admin yang dapat memberi catatan jurnal.';
  end if;
  update public.jurnal_mengajar
     set catatan_kepsek = nullif(btrim(left(coalesce(p_catatan, ''), 500)), '')
   where id = p_id;
end $$;
revoke all on function public.catat_jurnal_kepsek(uuid, text) from public, anon;
grant execute on function public.catat_jurnal_kepsek(uuid, text) to authenticated;
