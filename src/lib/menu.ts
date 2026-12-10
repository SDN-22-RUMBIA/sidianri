// Daftar menu aplikasi per peran (dipakai beranda dan pencarian).
import type { NamaIkon } from "../components/IkonWarna";
import { useAuth } from "./auth";
import { useSekolah } from "./data";

export type Grup = "harian" | "rapor" | "murid" | "pimpinan" | "pengaturan" | "bantuan";
export type ItemMenu = { ke: string; label: string; ikon: NamaIkon; kata?: string; grup?: Grup };

/** Kelompok menu untuk sidebar laptop (urut tampil). */
export const GRUP: { id: Grup; label: string }[] = [
  { id: "harian", label: "Kegiatan harian" },
  { id: "rapor", label: "Penilaian & rapor" },
  { id: "murid", label: "Kesiswaan" },
  { id: "pimpinan", label: "Pimpinan" },
  { id: "pengaturan", label: "Pengaturan" },
  { id: "bantuan", label: "Bantuan" },
];

const GRUP_MENU: Record<string, Grup> = {
  "/absensi": "harian", "/absensi?tab=pengganti": "harian", "/jurnal": "harian", "/kehadiran-guru": "harian", "/kalender": "harian", "/rapat": "harian",
  "/nilai": "rapor", "/rapor": "rapor", "/sikap": "rapor", "/grafik": "rapor", "/kokurikuler": "rapor", "/p5": "rapor", "/cetak": "rapor",
  "/kelas": "murid", "/catatan": "murid", "/prestasi": "murid", "/pembinaan": "murid", "/surat": "murid", "/bantuan": "murid",
  "/pantauan": "pimpinan", "/statistik": "pimpinan", "/pengumuman": "pimpinan", "/rapor-pendidikan": "pimpinan", "/pengaturan/log": "pimpinan",
  "/pengaturan": "pengaturan", "/pengaturan/kenaikan": "pengaturan", "/periode": "pengaturan",
  "/saran": "bantuan", "/panduan": "bantuan",
};

export function daftarMenu(o: { isAdmin: boolean; isPimpinan: boolean; wali: boolean; bina: boolean; p5?: boolean; sertifikat?: boolean; raporPendidikan?: boolean; surat?: boolean }): ItemMenu[] {
  const m: ItemMenu[] = [
    ...(o.isPimpinan ? [{ ke: "/pantauan", label: "Pantauan", ikon: "pantauan" as const, kata: "dasbor kepala sekolah rekap" }] : []),
    ...(o.isPimpinan ? [{ ke: "/statistik", label: "Statistik sekolah", ikon: "statistik" as const, kata: "statistik data guru murid siswa jumlah laporan keadaan sekolah l p agama usia" }] : []),
    ...(o.isAdmin ? [{ ke: "/pengaturan", label: "Pengaturan", ikon: "pengaturan" as const, kata: "sekolah rombel akun guru mapel dapodik drive" }] : []),
    { ke: "/absensi", label: "Absensi", ikon: "absensi", kata: "kehadiran hadir sakit izin alpa rekap bulanan" },
    ...(o.wali || o.isPimpinan ? [{ ke: "/absensi?tab=pengganti", label: "Guru pengganti", ikon: "pengganti" as const, kata: "guru pengganti kode berhalangan izin sakit diklat tunjuk" }] : []),
    { ke: "/jurnal", label: "Jurnal", ikon: "jurnal", kata: "jurnal mengajar materi tp" },
    { ke: "/kehadiran-guru", label: "Kehadiran guru", ikon: "guru", kata: "absensi guru hadir izin sakit dinas luar cuti presensi pegawai" },
    { ke: "/kalender", label: "Kalender akademik", ikon: "kalender", kata: "kalender agenda libur ujian rapat jadwal hari efektif" },
    { ke: "/nilai", label: "Nilai", ikon: "nilai", kata: "nilai akhir deskripsi capaian" },
    { ke: "/rapor", label: "Rapor", ikon: "rapor", kata: "rapor catatan wali ekskul ajukan" },
    ...(o.wali || o.isPimpinan ? [{ ke: "/sikap", label: "Sikap", ikon: "sikap" as const, kata: "sikap perilaku karakter menonjol dibina teladan" }] : []),
    { ke: "/grafik", label: "Grafik capaian", ikon: "grafik", kata: "grafik capaian rata-rata kelas mapel tp analisis" },
    { ke: "/kelas", label: "Murid", ikon: "murid", kata: "murid siswa kelas data" },
    ...(o.wali || o.isAdmin ? [{ ke: "/kokurikuler", label: "Kokurikuler", ikon: "kokurikuler" as const, kata: "profil lulusan dimensi" }] : []),
    ...(o.p5 ? [{ ke: "/p5", label: "Rapor P5", ikon: "projek" as const, kata: "projek profil pelajar pancasila p5" }] : []),
    { ke: "/catatan", label: "Catatan murid", ikon: "catatan", kata: "anekdot laporan guru" },
    ...(o.sertifikat === false ? [] : [{ ke: "/prestasi", label: "Prestasi", ikon: "prestasi", kata: "lomba juara sertifikat piagam" } as ItemMenu]),
    ...(o.bina ? [{ ke: "/pembinaan", label: "Pembinaan", ikon: "pembinaan" as const, kata: "guru asuh kunjungan rumah" }] : []),
    ...(o.surat !== false && (o.wali || o.isPimpinan) ? [{ ke: "/surat", label: "Persuratan", ikon: "surat" as const, kata: "surat keterangan aktif skl lulus pindah keluar rekomendasi nilai transkrip nomor" }] : []),
    ...(o.wali || o.isPimpinan ? [{ ke: "/bantuan", label: "Bantuan murid (PIP)", ikon: "bantuan" as const, kata: "pip kip pkh bantuan beasiswa penerima" }] : []),
    { ke: "/rapat", label: "Notulen rapat", ikon: "rapat", kata: "rapat notulen daftar hadir komite orang tua dinas" },
    { ke: "/cetak", label: "Cetak", ikon: "cetak", kata: "cetak rapor leger daftar hadir mutasi pdf" },
    { ke: "/periode", label: "Ganti periode", ikon: "periode", kata: "periode semester tahun ajaran arsip lalu lama riwayat sebelumnya" },
    ...(o.isPimpinan ? [{ ke: "/pengumuman", label: "Pengumuman", ikon: "pengumuman" as const, kata: "info guru" }] : []),
    ...(o.isPimpinan ? [{ ke: "/pengaturan/log", label: "Log aktivitas", ikon: "log" as const, kata: "log riwayat perubahan siapa mengubah audit" }] : []),
    ...(o.isAdmin ? [
      { ke: "/pengaturan/kenaikan", label: "Kenaikan kelas", ikon: "kenaikan" as const, kata: "naik kelas lulus tahun baru" },
    ] : []),
    ...(o.raporPendidikan === false ? [] : [{ ke: "/rapor-pendidikan", label: "Rapor Pendidikan", ikon: "mutu" as const, kata: "mutu sekolah pbd asesmen nasional fokus" }]),
    { ke: "/saran", label: "Saran & masalah", ikon: "saran", kata: "lapor masalah error saran usul pertanyaan bantuan uji coba" },
    { ke: "/panduan", label: "Panduan", ikon: "panduan", kata: "bantuan cara" },
  ];
  return m.map((x) => ({ ...x, grup: GRUP_MENU[x.ke] ?? "bantuan" }));
}

/** Menu yang boleh dipakai pengguna yang sedang masuk. */
export function useMenuSaya(): ItemMenu[] {
  const { profil, isAdmin, isPimpinan, akses } = useAuth();
  const sekolah = useSekolah();
  const wali = (akses?.rombel_wali?.length ?? 0) > 0;
  const bina = isPimpinan || wali || (akses?.jumlah_asuh ?? 0) > 0;
  const p5 = sekolah.data?.modul?.p5 !== false && (isAdmin || wali || (profil?.izin ?? []).includes("koordinator_p5"));
  return daftarMenu({ isAdmin, isPimpinan, wali, bina, p5, sertifikat: sekolah.data?.modul?.sertifikat, raporPendidikan: sekolah.data?.modul?.rapor_pendidikan, surat: sekolah.data?.modul?.surat });
}
