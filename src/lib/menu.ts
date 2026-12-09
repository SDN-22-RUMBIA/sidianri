// Daftar menu aplikasi per peran (dipakai beranda dan pencarian).
import type { NamaIkon } from "../components/IkonWarna";

export type ItemMenu = { ke: string; label: string; ikon: NamaIkon; kata?: string };

export function daftarMenu(o: { isAdmin: boolean; isPimpinan: boolean; wali: boolean; bina: boolean }): ItemMenu[] {
  const m: ItemMenu[] = [
    ...(o.isPimpinan ? [{ ke: "/pantauan", label: "Pantauan", ikon: "pantauan" as const, kata: "dasbor kepala sekolah rekap" }] : []),
    ...(o.isAdmin ? [{ ke: "/pengaturan", label: "Pengaturan", ikon: "pengaturan" as const, kata: "sekolah rombel akun guru mapel dapodik drive" }] : []),
    { ke: "/absensi", label: "Absensi", ikon: "absensi", kata: "kehadiran hadir sakit izin alpa" },
    { ke: "/jurnal", label: "Jurnal", ikon: "jurnal", kata: "jurnal mengajar materi tp" },
    { ke: "/nilai", label: "Nilai", ikon: "nilai", kata: "nilai akhir deskripsi capaian" },
    { ke: "/rapor", label: "Rapor", ikon: "rapor", kata: "rapor catatan wali ekskul ajukan" },
    { ke: "/kelas", label: "Murid", ikon: "murid", kata: "murid siswa kelas data" },
    ...(o.wali || o.isAdmin ? [{ ke: "/kokurikuler", label: "Kokurikuler", ikon: "kokurikuler" as const, kata: "profil lulusan dimensi" }] : []),
    { ke: "/catatan", label: "Catatan murid", ikon: "catatan", kata: "anekdot laporan guru" },
    { ke: "/prestasi", label: "Prestasi", ikon: "prestasi", kata: "lomba juara sertifikat piagam" },
    ...(o.bina ? [{ ke: "/pembinaan", label: "Pembinaan", ikon: "pembinaan" as const, kata: "guru asuh kunjungan rumah" }] : []),
    { ke: "/cetak", label: "Cetak", ikon: "cetak", kata: "cetak rapor leger daftar hadir mutasi pdf" },
    ...(o.isPimpinan ? [{ ke: "/pengumuman", label: "Pengumuman", ikon: "pengumuman" as const, kata: "info guru" }] : []),
    ...(o.isAdmin ? [
      { ke: "/pengaturan/kenaikan", label: "Kenaikan kelas", ikon: "kenaikan" as const, kata: "naik kelas lulus tahun baru" },
    ] : []),
    { ke: "/panduan", label: "Panduan", ikon: "panduan", kata: "bantuan cara" },
  ];
  return m;
}
