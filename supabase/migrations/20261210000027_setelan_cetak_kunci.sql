-- Setelan sekolah tambahan dari blueprint:
-- margin per sisi, tampilan kelas angka/Romawi, persetujuan lisan nyala/mati, batas lama izin buka kunci.
alter table public.sekolah
  add column margin jsonb,
  add column gaya_kelas text not null default 'romawi' check (gaya_kelas in ('romawi', 'angka')),
  add column persetujuan_lisan boolean not null default true,
  add column izin_buka_maks int not null default 7 check (izin_buka_maks between 1 and 14);

alter table public.sekolah add constraint sekolah_margin_valid check (
  margin is null or (
    jsonb_typeof(margin) = 'object'
    and (margin->>'atas')::numeric between 5 and 50 and (margin->>'bawah')::numeric between 5 and 50
    and (margin->>'kiri')::numeric between 5 and 50 and (margin->>'kanan')::numeric between 5 and 50
  )
);

-- Bila persetujuan lisan dimatikan, rapor tidak bisa lagi disetujui lewat pakta (harus lewat akun kepala sekolah).
create or replace function private.jaga_persetujuan_lisan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.cara_setuju = 'lisan' and (tg_op = 'INSERT' or old.cara_setuju is distinct from 'lisan')
     and not coalesce((select persetujuan_lisan from public.sekolah limit 1), true) then
    raise exception 'Persetujuan lisan sedang dimatikan. Ajukan rapor lewat akun kepala sekolah.';
  end if;
  return new;
end $$;
revoke all on function private.jaga_persetujuan_lisan() from public;
create trigger jaga_persetujuan_lisan before insert or update on public.rapor
  for each row execute function private.jaga_persetujuan_lisan();

-- Lama izin buka kunci mengikuti batas sekolah.
do $$
declare d text;
begin
  select pg_get_functiondef('public.putuskan_buka_kunci(uuid, text, int, text)'::regprocedure) into d;
  d := replace(d, 'greatest(1, least(14,', 'greatest(1, least(coalesce((select izin_buka_maks from public.sekolah limit 1), 14),');
  execute d;
end $$;
