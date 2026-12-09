// Keputusan rapor semester 2: naik, tinggal, atau lulus (kelas 6).
export type Keputusan = "naik" | "tinggal" | "lulus";
const TERBILANG = ["", "I (Satu)", "II (Dua)", "III (Tiga)", "IV (Empat)", "V (Lima)", "VI (Enam)"];

/** Kalimat keputusan untuk rapor, mis. "Naik ke kelas V (Lima)". */
export function teksKeputusan(k: Keputusan | null, tingkat: number) {
  if (!k) return null;
  if (k === "lulus") return "Lulus";
  if (k === "naik") return `Naik ke kelas ${TERBILANG[tingkat + 1] ?? tingkat + 1}`;
  return `Tinggal di kelas ${TERBILANG[tingkat] ?? tingkat}`;
}

/** Pilihan keputusan yang masuk akal untuk tingkat kelas itu. */
export const pilihanKeputusan = (tingkat: number): Keputusan[] => (tingkat >= 6 ? ["lulus", "tinggal"] : ["naik", "tinggal"]);
