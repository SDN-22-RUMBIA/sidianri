// Tanggal lokal (WITA/zona perangkat) dalam format yyyy-mm-dd, tanpa geser zona waktu.
export function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function hariIni(): string {
  return iso(new Date());
}
export function keDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function geser(s: string, hari: number): string {
  const d = keDate(s);
  d.setDate(d.getDate() + hari);
  return iso(d);
}
/** Hari aktif belajar per pekan: 1 = Senin … 7 = Minggu (atau 5/6 hari dari setelan lama). */
export type HariAktif = 5 | 6 | number[];
export const NAMA_HARI_PEKAN = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
/** Hari aktif dari setelan sekolah (hari_aktif bila diatur, selain itu 5/6 hari). */
export function hariAktif(s?: { hari_aktif?: number[] | null; hari_sekolah?: 5 | 6 } | null): number[] {
  if (s?.hari_aktif?.length) return [...s.hari_aktif].sort();
  return (s?.hari_sekolah ?? 6) === 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
}
const keDaftar = (a: HariAktif) => (Array.isArray(a) ? a : a === 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6]);
/** Nomor hari pekan 1 = Senin … 7 = Minggu. */
export const nomorHari = (t: string) => ((keDate(t).getDay() + 6) % 7) + 1;
/** Apakah tanggal ini hari aktif belajar (bukan hari tanpa kegiatan pekanan dan bukan tanggal libur/tidak efektif). */
export function hariAktifBelajar(t: string, aktif: HariAktif, libur: Set<string>): boolean {
  return keDaftar(aktif).includes(nomorHari(t)) && !libur.has(t);
}
/** Hari sekolah efektif antara dua tanggal: hanya hari aktif pekanan, tanpa hari libur/tidak efektif. */
export function hariEfektif(dari: string, sampai: string, aktif: HariAktif, libur: Set<string>): string[] {
  const daftar = keDaftar(aktif);
  const hasil: string[] = [];
  for (let t = dari; t <= sampai; t = geser(t, 1)) {
    if (!daftar.includes(nomorHari(t)) || libur.has(t)) continue;
    hasil.push(t);
  }
  return hasil;
}
export function awalBulan(s: string): string {
  return s.slice(0, 8) + "01";
}
export function akhirBulan(s: string): string {
  const d = keDate(s);
  return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}
