// Margin cetak per sisi (atas, kanan, bawah, kiri) dari setelan sekolah; jatuh ke margin_mm bila belum diatur.
import type { Sekolah } from "./types";

export type Margin = { atas: number; kanan: number; bawah: number; kiri: number };

/** batas: margin maksimum (mis. 12 mm untuk lanskap, 15 mm untuk buku induk). */
export function marginSekolah(s?: Sekolah | null, batas?: number): Margin {
  const dasar = s?.margin_mm ?? 20;
  const m = s?.margin ?? { atas: dasar, bawah: dasar, kiri: dasar, kanan: dasar };
  const b = (v: number) => (batas ? Math.min(v, batas) : v);
  return { atas: b(m.atas), kanan: b(m.kanan), bawah: b(m.bawah), kiri: b(m.kiri) };
}

/** "atas kanan bawah kiri" dalam mm, untuk @page margin dan padding pratinjau. */
export const teksMargin = (m: Margin) => `${m.atas}mm ${m.kanan}mm ${m.bawah}mm ${m.kiri}mm`;
