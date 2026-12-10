// Persuratan: jenis surat, isian per jenis, dan data murid yang dibekukan (snapshot) saat surat dibuat.
import type { MuridTerlihat } from "./kelas";
import { romawi, romawiAsli } from "./format";

export type JenisSurat = "skl" | "nilai" | "aktif" | "rekomendasi" | "pindah" | "keluar";

export const JENIS_SURAT: { k: JenisSurat; judul: string; label: string; ket: string }[] = [
  { k: "aktif", judul: "SURAT KETERANGAN AKTIF BELAJAR", label: "Keterangan aktif belajar", ket: "Bukti murid masih bersekolah (beasiswa, BPJS, tunjangan orang tua, dll.)" },
  { k: "nilai", judul: "SURAT KETERANGAN HASIL NILAI RAPOR", label: "Daftar nilai rapor (transkrip)", ket: "Nilai akhir rapor per mapel dari semester yang dipilih" },
  { k: "skl", judul: "SURAT KETERANGAN LULUS", label: "Surat keterangan lulus (SKL)", ket: "Untuk murid kelas 6 yang lulus; berlaku sampai ijazah terbit" },
  { k: "rekomendasi", judul: "SURAT REKOMENDASI", label: "Surat rekomendasi", ket: "Mis. untuk lomba, beasiswa, atau mendaftar sekolah lanjutan" },
  { k: "pindah", judul: "SURAT KETERANGAN PINDAH SEKOLAH", label: "Keterangan pindah sekolah", ket: "Murid pindah ke sekolah lain atas permohonan orang tua" },
  { k: "keluar", judul: "SURAT KETERANGAN KELUAR", label: "Keterangan keluar / mengundurkan diri", ket: "Murid keluar bukan karena pindah sekolah" },
];
export const judulSurat = (k: JenisSurat) => JENIS_SURAT.find((x) => x.k === k)?.judul ?? "SURAT KETERANGAN";
export const labelSurat = (k: JenisSurat) => JENIS_SURAT.find((x) => x.k === k)?.label ?? k;

export type KolomNilai = { kunci: string; label: string };
export type BarisNilai = { mapel: string; nilai: Record<string, number | null> };

/** Isi surat yang disimpan (dibekukan) di kolom surat.data. */
export type DataSurat = {
  nama: string; nisn: string | null; nis: string | null; jk: string | null; ttl: string; agama: string | null;
  kelas: string; tahun_pelajaran: string; ortu: string; pekerjaan_ortu: string | null; alamat: string;
  keperluan?: string; alasan?: string; sekolah_tujuan?: string; alamat_tujuan?: string; tanggal_peristiwa?: string;
  nomor_sk?: string; rata?: string; catatan?: string;
  kolom?: KolomNilai[]; baris?: BarisNilai[];
};

export type Surat = {
  id: string; kode: string; nomor: string; jenis: JenisSurat; siswa_id: string; data: DataSurat; tanggal: string; tempat: string | null;
  kepala_nama: string | null; kepala_nip: string | null; dibatalkan: boolean; alasan_batal: string | null; dibuat_pada: string; dibuat_oleh: string | null;
};

const TERBILANG = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam"];
export const kelasLengkap = (tingkat?: number | null, nama?: string | null) =>
  tingkat ? `${romawi(tingkat)} (${TERBILANG[tingkat]})${nama && ![romawiAsli(tingkat), String(tingkat)].includes(nama.replace(/\s/g, "").toUpperCase()) ? ` — rombel ${nama}` : ""}` : nama ?? "-";

function tglId(s?: string | null) {
  if (!s) return "";
  const b = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return `${d} ${b[m - 1]} ${y}`;
}

/** Data identitas murid yang dibekukan di surat. */
export function dataMurid(s: MuridTerlihat, tahunPelajaran: string): DataSurat {
  const ortu = [s.nama_ayah, s.nama_ibu].filter(Boolean).join(" / ") || s.nama_wali || "-";
  const alamat = [s.alamat, s.rt || s.rw ? `RT ${s.rt ?? "-"}/RW ${s.rw ?? "-"}` : null, s.dusun, s.desa ? `Desa/Kel. ${s.desa}` : null, s.kecamatan ? `Kec. ${s.kecamatan}` : null]
    .filter(Boolean).join(", ") || "-";
  return {
    nama: s.nama, nisn: s.nisn, nis: s.nis, jk: s.jk === "L" ? "Laki-laki" : s.jk === "P" ? "Perempuan" : null,
    ttl: [s.tempat_lahir, tglId(s.tanggal_lahir)].filter(Boolean).join(", ") || "-", agama: s.agama,
    kelas: kelasLengkap(s.rombel?.tingkat, s.rombel?.nama), tahun_pelajaran: tahunPelajaran,
    ortu, pekerjaan_ortu: s.pekerjaan_ayah || s.pekerjaan_ibu || s.pekerjaan_wali || null, alamat,
  };
}
