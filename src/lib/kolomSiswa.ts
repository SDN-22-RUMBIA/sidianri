// Satu daftar kolom data murid untuk formulir, ekspor Excel, dan impor (templat SIDIANRI maupun Dapodik).
import type { Siswa } from "./types";
import { normalJudul } from "./excel";

export type TipeKolom = "teks" | "tanggal" | "angka" | "jk" | "status" | "agama";

export interface KolomSiswa {
  kunci: keyof Siswa;
  label: string;
  kelompok: "Identitas" | "Alamat" | "Orang tua" | "Wali murid" | "Sekolah";
  tipe?: TipeKolom;
  lebar?: number;
  /** Judul kolom lain yang dianggap sama (sudah dinormalkan), termasuk judul Dapodik. */
  alias?: string[];
}

export const KOLOM_SISWA: KolomSiswa[] = [
  { kunci: "nama", label: "Nama lengkap", kelompok: "Identitas", lebar: 32, alias: ["nama", "nama peserta didik", "nama siswa", "nama murid", "nama lengkap peserta didik"] },
  { kunci: "nama_panggilan", label: "Nama panggilan", kelompok: "Identitas" },
  { kunci: "nisn", label: "NISN", kelompok: "Identitas", alias: ["nisn"] },
  { kunci: "nis", label: "NIS", kelompok: "Identitas", alias: ["nipd", "nis", "nis lokal", "nomor induk", "no induk"] },
  { kunci: "nik", label: "NIK", kelompok: "Identitas", lebar: 20, alias: ["nik", "nik peserta didik"] },
  { kunci: "jk", label: "Jenis kelamin (L/P)", kelompok: "Identitas", tipe: "jk", alias: ["jk", "jenis kelamin", "l p", "kelamin"] },
  { kunci: "tempat_lahir", label: "Tempat lahir", kelompok: "Identitas", alias: ["tempat lahir"] },
  { kunci: "tanggal_lahir", label: "Tanggal lahir", kelompok: "Identitas", tipe: "tanggal", alias: ["tanggal lahir", "tgl lahir"] },
  { kunci: "agama", label: "Agama", kelompok: "Identitas", tipe: "agama", alias: ["agama"] },
  { kunci: "anak_ke", label: "Anak ke-", kelompok: "Identitas", tipe: "angka", alias: ["anak ke berapa", "anak ke"] },
  { kunci: "status_keluarga", label: "Status dalam keluarga", kelompok: "Identitas", alias: ["status dalam keluarga"] },
  { kunci: "hp", label: "Nomor HP", kelompok: "Identitas", alias: ["hp", "no hp", "nomor hp"] },

  { kunci: "alamat", label: "Alamat (jalan)", kelompok: "Alamat", lebar: 30, alias: ["alamat", "alamat jalan", "alamat peserta didik"] },
  { kunci: "rt", label: "RT", kelompok: "Alamat", lebar: 8, alias: ["rt"] },
  { kunci: "rw", label: "RW", kelompok: "Alamat", lebar: 8, alias: ["rw"] },
  { kunci: "dusun", label: "Dusun", kelompok: "Alamat", alias: ["dusun", "nama dusun"] },
  { kunci: "desa", label: "Desa/kelurahan", kelompok: "Alamat", alias: ["kelurahan", "desa", "desa kelurahan", "kelurahan desa"] },
  { kunci: "kecamatan", label: "Kecamatan", kelompok: "Alamat", alias: ["kecamatan"] },
  { kunci: "kode_pos", label: "Kode pos", kelompok: "Alamat", lebar: 10, alias: ["kode pos"] },

  { kunci: "nama_ayah", label: "Nama ayah", kelompok: "Orang tua", lebar: 26, alias: ["data ayah nama", "nama ayah", "ayah nama"] },
  { kunci: "pekerjaan_ayah", label: "Pekerjaan ayah", kelompok: "Orang tua", alias: ["data ayah pekerjaan", "pekerjaan ayah", "ayah pekerjaan"] },
  { kunci: "nama_ibu", label: "Nama ibu", kelompok: "Orang tua", lebar: 26, alias: ["data ibu nama", "nama ibu", "nama ibu kandung", "ibu nama"] },
  { kunci: "pekerjaan_ibu", label: "Pekerjaan ibu", kelompok: "Orang tua", alias: ["data ibu pekerjaan", "pekerjaan ibu", "ibu pekerjaan"] },
  { kunci: "alamat_ortu", label: "Alamat orang tua", kelompok: "Orang tua", lebar: 30, alias: ["alamat orang tua"] },
  { kunci: "telp_ortu", label: "Telepon orang tua", kelompok: "Orang tua", alias: ["telepon", "telp orang tua", "no telp orang tua", "telepon orang tua"] },

  { kunci: "nama_wali", label: "Nama wali murid", kelompok: "Wali murid", alias: ["data wali nama", "nama wali", "wali nama"] },
  { kunci: "pekerjaan_wali", label: "Pekerjaan wali murid", kelompok: "Wali murid", alias: ["data wali pekerjaan", "pekerjaan wali", "wali pekerjaan"] },
  { kunci: "alamat_wali", label: "Alamat wali murid", kelompok: "Wali murid", alias: ["alamat wali"] },
  { kunci: "telp_wali", label: "Telepon wali murid", kelompok: "Wali murid", alias: ["telp wali", "telepon wali"] },

  { kunci: "pendidikan_sebelumnya", label: "Pendidikan sebelumnya", kelompok: "Sekolah", alias: ["sekolah asal", "pendidikan sebelumnya", "asal sekolah"] },
  { kunci: "tanggal_masuk", label: "Tanggal masuk", kelompok: "Sekolah", tipe: "tanggal", alias: ["tanggal masuk", "tgl masuk"] },
  { kunci: "diterima_di_kelas", label: "Diterima di kelas", kelompok: "Sekolah", tipe: "angka", alias: ["diterima di kelas"] },
  { kunci: "status", label: "Status (aktif/lulus/pindah/keluar)", kelompok: "Sekolah", tipe: "status", alias: ["status", "status siswa", "status murid"] },
];

export const KELOMPOK = ["Identitas", "Alamat", "Orang tua", "Wali murid", "Sekolah"] as const;

/** Judul kolom khusus (bukan kolom tabel siswa). */
export const ALIAS_ROMBEL = ["rombel saat ini", "rombel", "kelas", "rombongan belajar"];
export const ALIAS_ID = ["id sidianri"];
/** Kolom Dapodik yang sengaja TIDAK disimpan (data rekening). */
export const KOLOM_DIABAIKAN = ["bank", "nomor rekening bank", "rekening atas nama", "no", "no urut"];

export const AGAMA = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Khonghucu"];

const peta = new Map<string, keyof Siswa>();
for (const k of KOLOM_SISWA) {
  peta.set(normalJudul(k.label), k.kunci);
  for (const a of k.alias ?? []) peta.set(a, k.kunci);
}
export function cocokKolom(judulNormal: string): keyof Siswa | undefined {
  return peta.get(judulNormal);
}

const ROMAWI: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6" };
/** "Kelas 4A", "IV A", "4-a" → "4a" agar nama rombel bisa dicocokkan. */
export function normalRombel(s: string): string {
  let t = s.toLowerCase().replace(/kelas|rombel/g, " ").trim();
  const m = t.match(/^(vi|iv|v|iii|ii|i)\b\s*(.*)$/);
  if (m) t = ROMAWI[m[1]] + " " + m[2];
  return t.replace(/[^a-z0-9]/g, "");
}

/** Tebak tingkat dari nama rombel: "IV A" → 4, "Kelas 2B" → 2. */
export function tingkatDariNama(s: string): number | null {
  const n = normalRombel(s).match(/^([1-6])/);
  return n ? Number(n[1]) : null;
}
