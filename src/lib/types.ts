export type Peran = "superadmin" | "kepala_sekolah" | "wali_kelas" | "guru_mapel";
export type StatusSiswa = "aktif" | "lulus" | "pindah" | "keluar";

export const LABEL_PERAN: Record<Peran, string> = {
  superadmin: "Admin (operator)",
  kepala_sekolah: "Kepala sekolah",
  wali_kelas: "Wali kelas",
  guru_mapel: "Guru mapel",
};
export const SEMUA_PERAN: Peran[] = ["superadmin", "kepala_sekolah", "wali_kelas", "guru_mapel"];

export const IZIN_TAMBAHAN: { kode: string; label: string }[] = [
  { kode: "guru_asuh", label: "Guru asuh" },
  { kode: "koordinator_p5", label: "Koordinator P5" },
];

export interface BarisKop {
  teks: string;
  ukuran: number;
  tebal: boolean;
}

export interface Sekolah {
  id: number;
  nama: string;
  npsn: string | null;
  nss: string | null;
  status: string | null;
  akreditasi: string | null;
  alamat: string | null;
  desa: string | null;
  kecamatan: string | null;
  kabupaten: string | null;
  provinsi: string | null;
  kode_pos: string | null;
  telepon: string | null;
  email: string | null;
  website: string | null;
  kepala_nama: string | null;
  kepala_nip: string | null;
  logo_path: string | null;
  logo_pemda_path: string | null;
  ttd_kepsek_path?: string | null;
  stempel_path?: string | null;
  ttd_digital?: boolean;
  kop: BarisKop[];
  kop_garis: "tunggal" | "ganda" | "tanpa";
  kertas: "A4" | "F4";
  hari_sekolah: 5 | 6;
  /** hari aktif belajar per pekan, 1 = Senin … 7 = Minggu (null = ikut hari_sekolah) */
  hari_aktif?: number[] | null;
  margin_mm: number;
  modul: Record<string, boolean>;
  format_nomor_sertifikat: string;
  format_nomor_surat: string;
  kode_surat: Record<string, string>;
  margin?: { atas: number; bawah: number; kiri: number; kanan: number } | null;
  gaya_kelas?: "romawi" | "angka";
  persetujuan_lisan?: boolean;
  izin_buka_maks?: number;
}

export interface Profil {
  id: string;
  nama: string;
  email: string | null;
  nip: string | null;
  no_wa: string | null;
  jabatan: string | null;
  username: string | null;
  peran: Peran[];
  izin: string[];
  aktif: boolean;
  sandi_sementara?: boolean;
  jk?: "L" | "P" | null;
  tanggal_lahir?: string | null;
  status_pegawai?: "PNS" | "PPPK" | "Honorer" | "GTT" | "Lainnya" | null;
  pendidikan?: "SMA" | "D1" | "D2" | "D3" | "D4" | "S1" | "S2" | "S3" | null;
  golongan?: string | null;
  sertifikasi?: boolean;
  nuptk?: string | null;
}

export interface TahunAjaran {
  id: string;
  nama: string;
  aktif: boolean;
}

export interface Semester {
  id: string;
  tahun_ajaran_id: string;
  nomor: 1 | 2;
  aktif: boolean;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  tanggal_rapor: string | null;
  batas_input: string | null;
  kunci_otomatis: string | null;
}

export interface Rombel {
  id: string;
  tahun_ajaran_id: string;
  tingkat: number;
  nama: string;
  fase: "A" | "B" | "C";
  wali_kelas_id: string | null;
  aktif: boolean;
}

export interface Siswa {
  id: string;
  nisn: string | null;
  nis: string | null;
  nik: string | null;
  nama: string;
  nama_panggilan: string | null;
  jk: "L" | "P" | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  agama: string | null;
  anak_ke: number | null;
  status_keluarga: string | null;
  pendidikan_sebelumnya: string | null;
  alamat: string | null;
  rt: string | null;
  rw: string | null;
  dusun: string | null;
  desa: string | null;
  kecamatan: string | null;
  kode_pos: string | null;
  hp: string | null;
  nama_ayah: string | null;
  pekerjaan_ayah: string | null;
  nama_ibu: string | null;
  pekerjaan_ibu: string | null;
  alamat_ortu: string | null;
  telp_ortu: string | null;
  nama_wali: string | null;
  pekerjaan_wali: string | null;
  alamat_wali: string | null;
  telp_wali: string | null;
  tanggal_masuk: string | null;
  diterima_di_kelas: number | null;
  status: StatusSiswa;
  foto_path: string | null;
  data_dapodik: Record<string, unknown>;
}

export interface AnggotaRombel {
  id: string;
  rombel_id: string;
  siswa_id: string;
  no_absen: number | null;
  keputusan: "naik" | "tinggal" | "lulus" | null;
}

export interface Mapel {
  id: string;
  kode: string | null;
  nama: string;
  singkatan: string | null;
  kelompok: "umum" | "muatan_lokal" | "pilihan";
  urutan: number;
  kktp: number;
  tingkat: number[];
  aktif: boolean;
}

export interface Pengampu {
  id: string;
  rombel_id: string;
  mapel_id: string;
  semester_id: string;
  guru_id: string | null;
  urutan: number | null;
  kktp: number | null;
}

export interface Akses {
  peran: Peran[];
  aktif: boolean;
  rombel_wali: string[];
  rombel_terkait: string[];
  rombel_pengganti?: string[];
  jumlah_asuh?: number;
}

export interface NilaiAkhir {
  id: string;
  siswa_id: string;
  rombel_id: string;
  mapel_id: string;
  semester_id: string;
  nilai: number | null;
  capaian: string | null;
}

export interface Rapor {
  id: string;
  siswa_id: string;
  rombel_id: string;
  semester_id: string;
  sakit: number;
  izin: number;
  alpa: number;
  kokurikuler: string | null;
  catatan_wali: string | null;
  status: "draf" | "diajukan" | "final";
  cara_setuju: "akun" | "lisan" | null;
  pakta: string | null;
  tanggal_lisan: string | null;
  disetujui_oleh: string | null;
  diketahui_pada: string | null;
  catatan_kembali: string | null;
  wali_nama: string | null;
  wali_nip: string | null;
  kepsek_nama: string | null;
  kepsek_nip: string | null;
  tanggal_rapor: string | null;
  difinalkan_pada: string | null;
  keputusan: "naik" | "tinggal" | "lulus" | null;
}

export interface Ekskul {
  id: string;
  nama: string;
  pembina: string | null;
  wajib: boolean;
  aktif: boolean;
}

export interface NilaiEkskul {
  id: string;
  siswa_id: string;
  rombel_id: string;
  semester_id: string;
  ekskul_id: string;
  predikat: string | null;
  keterangan: string | null;
}

export type StatusHadir = "H" | "S" | "I" | "A";

export interface Absensi {
  id: string;
  siswa_id: string;
  rombel_id: string;
  tanggal: string;
  status: StatusHadir;
  keterangan: string | null;
}

export interface HariLibur {
  id: string;
  tanggal: string;
  keterangan: string;
  /** libur = libur nasional/sekolah; tidak_efektif = sekolah buka tetapi tidak ada kegiatan belajar */
  jenis?: "libur" | "tidak_efektif";
}

export interface Jurnal {
  id: string;
  rombel_id: string;
  semester_id: string;
  mapel_id: string | null;
  guru_id: string;
  tanggal: string;
  jam_ke: string;
  tp: string | null;
  tp_id: string | null;
  kegiatan: string | null;
  refleksi: string | null;
  kendala: string | null;
  tindak_lanjut: string | null;
  catatan_kepsek: string | null;
}

export interface Pengumuman {
  id: string;
  judul: string;
  isi: string;
  sasaran: Peran[];
  wajib_baca: boolean;
  mulai: string;
  selesai: string | null;
  dibuat_oleh: string | null;
  dibuat_pada: string;
}

export interface AbsensiMapel {
  id: string;
  siswa_id: string;
  rombel_id: string;
  semester_id: string;
  mapel_id: string | null;
  tanggal: string;
  jam_ke: string;
  status: StatusHadir;
}

export interface AksesPengganti {
  id: string;
  rombel_id: string;
  guru_id: string;
  mulai: string;
  selesai: string;
  alasan: string | null;
  dibuat_oleh: string | null;
  dibatalkan: boolean;
}

export type KategoriCatatan = "perkembangan_positif" | "kesulitan_belajar" | "sosial_emosional" | "kesehatan" | "pelanggaran" | "lainnya";
export const LABEL_KATEGORI: Record<KategoriCatatan, string> = {
  perkembangan_positif: "Perkembangan positif",
  kesulitan_belajar: "Kesulitan belajar",
  sosial_emosional: "Sosial-emosional",
  kesehatan: "Kesehatan",
  pelanggaran: "Pelanggaran",
  lainnya: "Lainnya",
};

export interface CatatanMurid {
  id: string;
  siswa_id: string;
  rombel_id: string;
  jenis: "anekdot" | "laporan";
  kategori: KategoriCatatan;
  tanggal: string;
  kejadian: string;
  penting: boolean;
  tindak_lanjut: string | null;
  ortu_dilibatkan: boolean;
  status: "baru" | "ditindaklanjuti" | "selesai";
  dibuat_oleh: string;
  dibuat_pada: string;
}

export interface Mutasi {
  id: string;
  siswa_id: string;
  rombel_id: string | null;
  jenis: "masuk" | "pindah" | "keluar";
  tanggal: string;
  sekolah_lain: string | null;
  alasan: string | null;
  nomor_surat: string | null;
  dicatat_oleh: string | null;
}

export interface SiswaAsuh {
  id: string;
  siswa_id: string;
  guru_id: string;
  tahun_ajaran_id: string;
}

export type JenisPembinaan = "pertemuan" | "kunjungan_rumah" | "komunikasi_ortu" | "lainnya";
export const LABEL_PEMBINAAN: Record<JenisPembinaan, string> = {
  pertemuan: "Pertemuan / bimbingan",
  kunjungan_rumah: "Kunjungan rumah",
  komunikasi_ortu: "Komunikasi orang tua",
  lainnya: "Rujukan / lainnya",
};

export const LABEL_MASALAH: Record<string, string> = {
  akademik: "Akademik", perilaku: "Perilaku", kehadiran: "Kehadiran", sosial_emosional: "Sosial-emosional", keluarga_ekonomi: "Keluarga/ekonomi", kesehatan: "Kesehatan",
};
export interface RencanaPembinaan {
  id: string; siswa_id: string; tahun_ajaran_id: string; masalah: string[]; tujuan: string | null; rencana: string | null; status: "aktif" | "selesai";
}

export interface Pembinaan {
  id: string;
  siswa_id: string;
  guru_id: string;
  tanggal: string;
  jenis: JenisPembinaan;
  topik: string;
  uraian: string | null;
  tindak_lanjut: string | null;
  bertemu_dengan: string | null;
  foto_path: string | null;
  rujukan_ke: string | null;
}

export type TingkatPrestasi = "sekolah" | "gugus" | "kecamatan" | "kabupaten" | "provinsi" | "nasional" | "internasional";
export const LABEL_TINGKAT: Record<TingkatPrestasi, string> = {
  sekolah: "Sekolah",
  gugus: "Gugus",
  kecamatan: "Kecamatan",
  kabupaten: "Kabupaten",
  provinsi: "Provinsi",
  nasional: "Nasional",
  internasional: "Internasional",
};

export interface Prestasi {
  id: string;
  siswa_id: string;
  nama_kegiatan: string;
  bidang: "akademik" | "non_akademik";
  cabang: string | null;
  tingkat: TingkatPrestasi;
  peringkat: string;
  penyelenggara: string | null;
  tanggal: string;
  bukti_path: string | null;
  keterangan: string | null;
  dicatat_oleh: string;
}

export type JenisSertifikat = "prestasi" | "teladan" | "peringkat" | "partisipasi" | "lainnya";
export const LABEL_SERTIFIKAT: Record<JenisSertifikat, string> = {
  prestasi: "Prestasi lomba",
  teladan: "Murid teladan",
  peringkat: "Peringkat kelas",
  partisipasi: "Partisipasi",
  lainnya: "Lainnya",
};

export interface Sertifikat {
  id: string;
  kode: string;
  tahun: number;
  urut: number;
  nomor: string;
  jenis: JenisSertifikat;
  siswa_id: string;
  prestasi_id: string | null;
  judul: string;
  predikat: string;
  keterangan: string | null;
  kelas: string | null;
  tanggal: string;
  tempat: string | null;
  kepala_nama: string | null;
  kepala_nip: string | null;
  dibatalkan: boolean;
  alasan_batal: string | null;
  dibuat_oleh: string | null;
  dibuat_pada: string;
}

export type Dimensi = "keimanan" | "kewargaan" | "penalaran_kritis" | "kreativitas" | "kolaborasi" | "kemandirian" | "kesehatan" | "komunikasi";
/** 8 dimensi profil lulusan: label pendek dan frasa untuk kalimat rapor. */
export const DIMENSI: { kode: Dimensi; label: string; frasa: string }[] = [
  { kode: "keimanan", label: "Keimanan dan ketakwaan", frasa: "keimanan dan ketakwaan kepada Tuhan Yang Maha Esa" },
  { kode: "kewargaan", label: "Kewargaan", frasa: "kewargaan" },
  { kode: "penalaran_kritis", label: "Penalaran kritis", frasa: "penalaran kritis" },
  { kode: "kreativitas", label: "Kreativitas", frasa: "kreativitas" },
  { kode: "kolaborasi", label: "Kolaborasi", frasa: "kolaborasi" },
  { kode: "kemandirian", label: "Kemandirian", frasa: "kemandirian" },
  { kode: "kesehatan", label: "Kesehatan", frasa: "kesehatan" },
  { kode: "komunikasi", label: "Komunikasi", frasa: "komunikasi" },
];
export type Capaian = "sangat_baik" | "baik" | "perlu_penguatan";
export const LABEL_CAPAIAN: Record<Capaian, string> = { sangat_baik: "Sangat baik", baik: "Baik", perlu_penguatan: "Perlu penguatan" };

export interface Kokurikuler {
  id: string;
  rombel_id: string;
  semester_id: string;
  nama: string;
  deskripsi: string | null;
  dimensi: Dimensi[];
  urutan: number;
}

export interface NilaiKokurikuler {
  id: string;
  kokurikuler_id: string;
  siswa_id: string;
  rombel_id: string;
  semester_id: string;
  dimensi: Dimensi;
  capaian: Capaian;
}

export type JenisAgenda = "kegiatan" | "ujian" | "rapat" | "rapor" | "upacara" | "peringatan" | "kokurikuler" | "lomba" | "pelatihan" | "mpls" | "ekskul" | "supervisi" | "lainnya";
export const LABEL_AGENDA: Record<JenisAgenda, string> = {
  kegiatan: "Kegiatan sekolah", ujian: "Ujian/asesmen", rapat: "Rapat", rapor: "Pembagian rapor", upacara: "Upacara",
  peringatan: "Peringatan hari besar", kokurikuler: "Kokurikuler/projek", lomba: "Lomba", pelatihan: "Pelatihan/KKG",
  mpls: "MPLS", ekskul: "Ekstrakurikuler", supervisi: "Supervisi/kunjungan", lainnya: "Lainnya",
};
export interface Agenda {
  id: string;
  mulai: string;
  selesai: string;
  judul: string;
  jenis: JenisAgenda;
  keterangan: string | null;
  warna?: string | null;
  dibuat_oleh: string | null;
}

export type StatusGuru = "H" | "S" | "I" | "DL" | "C" | "A";
export const LABEL_STATUS_GURU: Record<StatusGuru, string> = { H: "Hadir", S: "Sakit", I: "Izin", DL: "Dinas luar", C: "Cuti", A: "Tanpa keterangan" };
export interface AbsensiGuru {
  id: string;
  guru_id: string;
  tanggal: string;
  status: StatusGuru;
  jam_datang: string | null;
  keterangan: string | null;
  izin_status: "menunggu" | "disetujui" | "ditolak" | null;
  catatan_kepsek: string | null;
  dicatat_oleh: string | null;
  diputuskan_oleh: string | null;
}

export interface TautanRapor {
  id: string;
  token: string;
  siswa_id: string;
  semester_id: string;
  kedaluwarsa: string;
  dicabut: boolean;
  dibuka: number;
  terakhir_dibuka: string | null;
}

export type StatusBantuan = "usulan" | "penerima" | "cair" | "tidak_layak" | "dicabut";
export const LABEL_BANTUAN: Record<StatusBantuan, string> = { usulan: "Diusulkan", penerima: "Penerima", cair: "Sudah cair", tidak_layak: "Tidak layak", dicabut: "Dicabut" };
export interface BantuanSiswa {
  id: string;
  siswa_id: string;
  tahun_ajaran_id: string;
  program: string;
  status: StatusBantuan;
  nominal: number | null;
  tahap: string | null;
  tanggal_cair: string | null;
  keterangan: string | null;
}

export type JenisRapat = "dinas" | "komite" | "orang_tua" | "kkg" | "lainnya";
export const LABEL_RAPAT: Record<JenisRapat, string> = { dinas: "Rapat dinas guru", komite: "Rapat komite", orang_tua: "Rapat orang tua murid", kkg: "KKG", lainnya: "Lainnya" };
export interface Rapat {
  id: string;
  tanggal: string;
  waktu: string | null;
  tempat: string | null;
  judul: string;
  jenis: JenisRapat;
  pimpinan_rapat: string | null;
  notulis: string | null;
  agenda: string | null;
  pembahasan: string | null;
  keputusan: string | null;
  tindak_lanjut: string | null;
  peserta: string[];
  peserta_lain: string | null;
  dibuat_oleh: string | null;
  diubah_pada: string;
}
