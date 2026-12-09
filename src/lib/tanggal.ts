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
/** Hari sekolah efektif antara dua tanggal: tanpa Minggu (dan Sabtu bila 5 hari), tanpa hari libur. */
export function hariEfektif(dari: string, sampai: string, hariSekolah: 5 | 6, libur: Set<string>): string[] {
  const hasil: string[] = [];
  for (let t = dari; t <= sampai; t = geser(t, 1)) {
    const h = keDate(t).getDay();
    if (h === 0 || (hariSekolah === 5 && h === 6) || libur.has(t)) continue;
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
