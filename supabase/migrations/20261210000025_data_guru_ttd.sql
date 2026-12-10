-- Data guru untuk statistik sekolah
alter table public.profil
  add column jk text check (jk in ('L', 'P')),
  add column tanggal_lahir date,
  add column status_pegawai text check (status_pegawai in ('PNS', 'PPPK', 'Honorer', 'GTT', 'Lainnya')),
  add column pendidikan text check (pendidikan in ('SMA', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3')),
  add column golongan text check (char_length(golongan) <= 12),
  add column sertifikasi boolean not null default false;

-- Gambar tanda tangan dan stempel kepala sekolah (opsional; hanya tampil bila diaktifkan pimpinan)
alter table public.sekolah
  add column ttd_kepsek_path text,
  add column stempel_path text,
  add column ttd_digital boolean not null default false;

create or replace function public.atur_ttd_digital(p_aktif boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_pimpinan() then
    raise exception 'Hanya kepala sekolah atau admin yang dapat mengatur tanda tangan digital.';
  end if;
  update public.sekolah set ttd_digital = p_aktif where id is not null;
end $$;
revoke all on function public.atur_ttd_digital(boolean) from public, anon;
grant execute on function public.atur_ttd_digital(boolean) to authenticated;
