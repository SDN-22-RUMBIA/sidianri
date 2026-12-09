-- Jumlah hari sekolah per pekan (5 = Senin–Jumat, 6 = Senin–Sabtu), untuk menghitung hari efektif absensi.
alter table public.sekolah add column hari_sekolah smallint not null default 6 check (hari_sekolah in (5, 6));
