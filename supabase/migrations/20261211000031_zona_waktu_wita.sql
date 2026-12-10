-- current_date dan now()::date di aturan kunci semester, izin buka kunci, kode pengganti, dan rekap
-- mengikuti tanggal WITA (bukan UTC) agar penguncian tepat tengah malam waktu sekolah.
alter database postgres set timezone to 'Asia/Makassar';
alter role authenticated set timezone to 'Asia/Makassar';
alter role anon set timezone to 'Asia/Makassar';
alter role service_role set timezone to 'Asia/Makassar';
