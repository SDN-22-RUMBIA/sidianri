// Antrean kirim offline: simpan dulu di HP, kirim otomatis saat ada sinyal.
// Dipakai untuk absensi, nilai, dan data rapor (semua berupa upsert).
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export interface Tugas {
  id: string;
  tabel: string;
  baris: Record<string, unknown>[];
  onConflict: string;
  waktu: number;
  label?: string;
}

const KUNCI = "sidianri-antrean";
const PERISTIWA = "sidianri-antrean-berubah";

function baca(): Tugas[] {
  try {
    return JSON.parse(localStorage.getItem(KUNCI) ?? "[]");
  } catch {
    return [];
  }
}
function tulis(t: Tugas[]) {
  localStorage.setItem(KUNCI, JSON.stringify(t));
  window.dispatchEvent(new Event(PERISTIWA));
}

const galatJaringan = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? String(e);
  return !navigator.onLine || /Failed to fetch|NetworkError|Load failed|network|timeout|fetch/i.test(m);
};

/** Kunci gabungan baris agar isian baru menimpa isian lama di antrean (bukan menumpuk). */
function kunciBaris(b: Record<string, unknown>, onConflict: string) {
  return onConflict.split(",").map((k) => String(b[k.trim()])).join("|");
}

/**
 * Upsert ke Supabase; bila tidak ada sinyal, simpan di antrean.
 * Hasil: "terkirim" atau "antre". Galat lain (izin, aturan) dilempar.
 */
export async function simpanAtauAntre(tabel: string, baris: Record<string, unknown>[], onConflict: string, label?: string): Promise<"terkirim" | "antre"> {
  if (!baris.length) return "terkirim";
  if (navigator.onLine) {
    try {
      const { error } = await supabase.from(tabel).upsert(baris, { onConflict });
      if (!error) return "terkirim";
      if (!galatJaringan(error)) throw error;
    } catch (e) {
      if (!galatJaringan(e)) throw e;
    }
  }
  const semua = baca();
  // gabungkan dengan tugas antre yang sama tabelnya: baris yang sama ditimpa
  const ada = semua.find((t) => t.tabel === tabel && t.onConflict === onConflict);
  if (ada) {
    const peta = new Map(ada.baris.map((b) => [kunciBaris(b, onConflict), b]));
    baris.forEach((b) => peta.set(kunciBaris(b, onConflict), { ...peta.get(kunciBaris(b, onConflict)), ...b }));
    ada.baris = [...peta.values()];
    ada.waktu = Date.now();
    tulis(semua);
  } else {
    tulis([...semua, { id: crypto.randomUUID(), tabel, baris, onConflict, waktu: Date.now(), label }]);
  }
  return "antre";
}

let sedangKirim = false;
/** Kirim semua yang menunggu. Mengembalikan jumlah baris yang berhasil terkirim. */
export async function kirimAntrean(): Promise<{ terkirim: number; gagal: string[] }> {
  if (sedangKirim || !navigator.onLine) return { terkirim: 0, gagal: [] };
  sedangKirim = true;
  let terkirim = 0;
  const gagal: string[] = [];
  try {
    for (const t of baca()) {
      const { error } = await supabase.from(t.tabel).upsert(t.baris, { onConflict: t.onConflict });
      if (error && galatJaringan(error)) break;
      // berhasil, atau ditolak aturan (mis. semester terkunci): keluarkan dari antrean
      if (error) gagal.push(`${t.label ?? t.tabel}: ${error.message}`);
      else terkirim += t.baris.length;
      tulis(baca().filter((x) => x.id !== t.id));
    }
  } finally {
    sedangKirim = false;
  }
  return { terkirim, gagal };
}

export function jumlahMenunggu(): number {
  return baca().reduce((n, t) => n + t.baris.length, 0);
}

export function useAntrean() {
  const [n, setN] = useState(jumlahMenunggu());
  useEffect(() => {
    const ubah = () => setN(jumlahMenunggu());
    window.addEventListener(PERISTIWA, ubah);
    window.addEventListener("storage", ubah);
    return () => {
      window.removeEventListener(PERISTIWA, ubah);
      window.removeEventListener("storage", ubah);
    };
  }, []);
  return n;
}

/** Nilai yang sedang menunggu di antrean untuk satu tabel (untuk ditampilkan di layar saat offline). */
export function barisMenunggu(tabel: string): Record<string, unknown>[] {
  return baca().filter((t) => t.tabel === tabel).flatMap((t) => t.baris);
}
