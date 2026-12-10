const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI"];

export function tanggalPanjang(d: Date | string | null | undefined, denganHari = false): string {
  if (!d) return "–";
  const t = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  if (isNaN(t.getTime())) return "–";
  const s = `${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
  return denganHari ? `${HARI[t.getDay()]}, ${s}` : s;
}

export function sapaan(): string {
  const j = new Date().getHours();
  if (j < 11) return "Selamat pagi";
  if (j < 15) return "Selamat siang";
  if (j < 18) return "Selamat sore";
  return "Selamat malam";
}

// Tampilan tingkat kelas mengikuti setelan sekolah: Romawi (V) atau angka (5).
let gayaKelas: "romawi" | "angka" = (() => { try { return localStorage.getItem("sidianri-gaya-kelas") === "angka" ? "angka" : "romawi"; } catch { return "romawi"; } })();
export function aturGayaKelas(g?: string | null) {
  const baru = g === "angka" ? "angka" : "romawi";
  gayaKelas = baru;
  try { localStorage.setItem("sidianri-gaya-kelas", baru); } catch { /* abaikan */ }
}
/** Tingkat kelas untuk tampilan (Romawi atau angka sesuai setelan sekolah). */
export function romawi(n: number): string {
  return gayaKelas === "angka" ? String(n) : ROMAWI[n] ?? String(n);
}
/** Selalu Romawi (bulan pada nomor surat, dsb.). */
export function romawiAsli(n: number): string {
  return ROMAWI[n] ?? String(n);
}

export function inisial(nama: string): string {
  const k = nama.replace(/[^A-Za-z\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  return ((k[0]?.[0] ?? "") + (k[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** Kosongkan string kosong menjadi null supaya database rapi. */
export function rapikan<T extends Record<string, unknown>>(o: T): T {
  const hasil: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) hasil[k] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v;
  return hasil as T;
}

export const urutNama = (a: { nama: string }, b: { nama: string }) => a.nama.localeCompare(b.nama, "id");

/** Nomor induk murid untuk cetakan: NISN bila ada, selain itu NIS (tidak pernah keduanya). */
export function nomorMurid(s: { nisn?: string | null; nis?: string | null }): { label: "NISN" | "NIS"; nilai: string } {
  const nisn = (s.nisn ?? "").trim(), nis = (s.nis ?? "").trim();
  if (nisn) return { label: "NISN", nilai: nisn };
  if (nis) return { label: "NIS", nilai: nis };
  return { label: "NISN", nilai: "-" };
}
/** Judul kolom nomor induk untuk daftar murid: NISN bila ada murid ber-NISN, NIS bila semuanya hanya ber-NIS. */
export function judulNomor(daftar: { nisn?: string | null; nis?: string | null }[]): string {
  const adaNisn = daftar.some((x) => (x.nisn ?? "").trim());
  const adaNis = daftar.some((x) => !(x.nisn ?? "").trim() && (x.nis ?? "").trim());
  return adaNisn && adaNis ? "NISN/NIS" : adaNisn || !adaNis ? "NISN" : "NIS";
}
