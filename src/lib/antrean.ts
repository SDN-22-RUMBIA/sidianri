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
  /** id pengguna yang menyimpan; hanya dikirim saat pengguna yang sama masuk */
  pemilik?: string;
}

/** id pengguna yang sedang masuk (dari sesi tersimpan, tanpa jaringan). */
async function penggunaKini(): Promise<string | undefined> {
  try { return (await supabase.auth.getSession()).data.session?.user.id; } catch { return undefined; }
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

/** Sesi kedaluwarsa/belum diperbarui: jangan buang data, coba lagi setelah sesi diperbarui. */
const galatSesi = (e: unknown) => {
  const x = e as { message?: string; code?: string; status?: number };
  return x?.status === 401 || /^PGRST30/.test(x?.code ?? "") || /JWT|jwt|token/.test(x?.message ?? "");
};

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
  const pemilik = await penggunaKini();
  // gabungkan dengan tugas antre yang sama tabelnya: baris yang sama ditimpa
  const ada = semua.find((t) => t.tabel === tabel && t.onConflict === onConflict && t.pemilik === pemilik);
  if (ada) {
    const peta = new Map(ada.baris.map((b) => [kunciBaris(b, onConflict), b]));
    baris.forEach((b) => peta.set(kunciBaris(b, onConflict), { ...peta.get(kunciBaris(b, onConflict)), ...b }));
    ada.baris = [...peta.values()];
    ada.waktu = Date.now();
    tulis(semua);
  } else {
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    tulis([...semua, { id, tabel, baris, onConflict, waktu: Date.now(), label, pemilik }]);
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
    const saya = await penggunaKini();
    if (!saya) return { terkirim: 0, gagal: [] };
    for (const t of baca()) {
      if (t.pemilik && t.pemilik !== saya) continue; // milik akun lain di HP ini: tunggu pemiliknya masuk
      const { error } = await supabase.from(t.tabel).upsert(t.baris, { onConflict: t.onConflict });
      if (error && galatJaringan(error)) break;
      if (error && galatSesi(error)) { await supabase.auth.refreshSession().catch(() => null); break; }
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

export function jumlahMenunggu(pemilik?: string): number {
  return baca().filter((t) => !pemilik || !t.pemilik || t.pemilik === pemilik).reduce((n, t) => n + t.baris.length, 0);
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
