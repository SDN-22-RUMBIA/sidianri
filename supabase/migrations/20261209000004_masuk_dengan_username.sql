-- Masuk dengan username: aplikasi menukar username menjadi email, lalu login biasa.
create or replace function public.email_dari_username(u text)
returns text language sql stable security definer set search_path = '' as $$
  select email from public.profil where username = lower(trim(u)) and aktif limit 1;
$$;
revoke all on function public.email_dari_username(text) from public;
grant execute on function public.email_dari_username(text) to anon, authenticated;
