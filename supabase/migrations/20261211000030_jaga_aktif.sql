-- Ping ringan untuk menjaga proyek tetap aktif (dipanggil jadwal Vercel dan GitHub Actions).
create table if not exists private.denyut (id smallint primary key default 1 check (id = 1), terakhir timestamptz not null default now(), jumlah bigint not null default 0);
insert into private.denyut (id) values (1) on conflict do nothing;
create or replace function public.jaga_aktif()
returns timestamptz language sql security definer set search_path = '' as $$
  update private.denyut set terakhir = now(), jumlah = jumlah + 1 where id = 1 returning terakhir;
$$;
revoke all on function public.jaga_aktif() from public;
grant execute on function public.jaga_aktif() to anon, authenticated;
