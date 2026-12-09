-- Cadangan otomatis setiap hari pukul 21.00 WITA: pg_cron memanggil fungsi drive (aksi cadangan),
-- yang menyalin semua tabel ke spreadsheet "SIDIANRI · Cadangan Data" di Google Drive sekolah.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table private.rahasia (nama text primary key, nilai text not null);
revoke all on private.rahasia from public, anon, authenticated;
insert into private.rahasia values ('kunci_cadangan', encode(gen_random_bytes(32), 'hex'))
on conflict (nama) do nothing;

create or replace function public.cek_kunci_cadangan(k text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.rahasia where nama = 'kunci_cadangan' and nilai = k);
$$;
revoke all on function public.cek_kunci_cadangan(text) from public, anon, authenticated;
grant execute on function public.cek_kunci_cadangan(text) to service_role;

create or replace function private.jalankan_cadangan()
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://oauyamxuqvlfctnfcwqe.supabase.co/functions/v1/drive',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-kunci-cadangan', (select nilai from private.rahasia where nama = 'kunci_cadangan')),
    body := '{"aksi":"cadangan"}'::jsonb,
    timeout_milliseconds := 120000
  );
$$;
revoke all on function private.jalankan_cadangan() from public, anon, authenticated;

select cron.schedule('sidianri-cadangan-harian', '0 13 * * *', $$select private.jalankan_cadangan()$$);
