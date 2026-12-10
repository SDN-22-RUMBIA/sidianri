-- Hari efektif: hari aktif belajar per pekan (1 = Senin … 7 = Minggu), jenis hari tidak efektif,
-- serta warna dan jenis tambahan untuk agenda kalender akademik.
alter table public.sekolah add column if not exists hari_aktif smallint[]
  check (hari_aktif is null or (hari_aktif <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(hari_aktif) between 1 and 7));
alter table public.hari_libur add column if not exists jenis text not null default 'libur'
  check (jenis in ('libur', 'tidak_efektif'));
alter table public.agenda add column if not exists warna text check (warna is null or warna ~ '^#[0-9A-Fa-f]{6}$');
alter table public.agenda drop constraint if exists agenda_jenis_check;
alter table public.agenda add constraint agenda_jenis_check check (jenis in (
  'kegiatan', 'ujian', 'rapat', 'rapor', 'upacara', 'peringatan', 'kokurikuler', 'lomba', 'pelatihan', 'mpls', 'ekskul', 'supervisi', 'lainnya'
));
