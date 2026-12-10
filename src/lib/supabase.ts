import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const kunci = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const konfigurasiAda = Boolean(url && kunci);

const BATAS_BARIS = 1000; // batas baris per permintaan di server Supabase

/**
 * Server Supabase hanya mengirim paling banyak 1.000 baris per permintaan. Untuk daftar (GET /rest/v1/…
 * tanpa limit/offset/Range), bila hasilnya tepat 1.000 baris, halaman berikutnya diambil otomatis
 * lalu digabung, sehingga rekap semester dan pantauan sekolah tidak terpotong.
 */
async function fetchBerhalaman(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const r = await fetch(input, init);
  try {
    const metode = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const alamat = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (metode !== "GET" || !r.ok || !alamat.pathname.startsWith("/rest/v1/") || alamat.pathname.startsWith("/rest/v1/rpc/")) return r;
    if (alamat.searchParams.has("limit") || alamat.searchParams.has("offset") || h.has("Range") || /vnd\.pgrst\.object/.test(h.get("Accept") ?? "")) return r;
    const pertama = await r.clone().json().catch(() => null);
    if (!Array.isArray(pertama) || pertama.length < BATAS_BARIS) return r;
    const semua: unknown[] = [...pertama];
    for (let offset = BATAS_BARIS; offset < 200_000; offset += BATAS_BARIS) {
      const u = new URL(alamat.href);
      u.searchParams.set("offset", String(offset));
      u.searchParams.set("limit", String(BATAS_BARIS));
      const lanjut = await fetch(u.href, { ...init, headers: h });
      if (!lanjut.ok) return lanjut;
      const isi = await lanjut.json();
      if (!Array.isArray(isi)) break;
      semua.push(...isi);
      if (isi.length < BATAS_BARIS) break;
    }
    const kepala = new Headers(r.headers);
    kepala.delete("content-length");
    kepala.set("content-range", `0-${semua.length - 1}/${semua.length}`);
    return new Response(JSON.stringify(semua), { status: 200, statusText: "OK", headers: kepala });
  } catch {
    return r;
  }
}

export const supabase = createClient(url ?? "https://belum-diatur.supabase.co", kunci ?? "belum-diatur", {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "sidianri-sesi" },
  global: { fetch: fetchBerhalaman },
});

/** Ubah pesan galat Supabase/Postgres menjadi bahasa sehari-hari. */
export function pesanGalat(e: unknown): string {
  const m = (e as { message?: string; code?: string })?.message ?? String(e);
  const code = (e as { code?: string })?.code;
  if (/Invalid login credentials/i.test(m)) return "Email/username atau kata sandi salah.";
  if (/Email not confirmed/i.test(m)) return "Email belum dikonfirmasi. Buka pesan konfirmasi di kotak masuk email Anda.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Tidak ada sinyal internet. Coba lagi setelah tersambung.";
  if (code === "23505" || /duplicate key/i.test(m)) {
    if (/nisn/i.test(m)) return "NISN ini sudah dipakai murid lain.";
    return "Data yang sama sudah ada.";
  }
  if (code === "23503" || /foreign key/i.test(m)) return "Data ini masih dipakai di bagian lain, jadi tidak bisa dihapus.";
  if (code === "23514" || /check constraint/i.test(m)) {
    if (/nisn/i.test(m)) return "NISN harus 10 angka.";
    return "Ada isian yang tidak sesuai aturan.";
  }
  if (code === "42501" || /row-level security|permission denied/i.test(m)) return "Anda tidak memiliki izin untuk tindakan ini.";
  if (/profil_username_key/i.test(m)) return "Username ini sudah dipakai orang lain.";
  if (/profil_username_check/i.test(m)) return "Username hanya boleh huruf kecil, angka, titik, atau garis bawah (3–30 karakter).";
  if (/Password should be at least/i.test(m)) return "Kata sandi minimal 8 karakter.";
  return m;
}

/** Panggil fungsi server kelola-pengguna (khusus admin). */
export async function kelolaPengguna<T = unknown>(isi: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("kelola-pengguna", { body: isi });
  if (error) {
    let pesan = error.message;
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) pesan = j.error;
      else if (j?.pesan) pesan = j.pesan;
    } catch {
      /* biarkan pesan bawaan */
    }
    throw new Error(pesan);
  }
  return data as T;
}

export function urlAset(path?: string | null): string | null {
  if (!path) return null;
  return supabase.storage.from("aset-sekolah").getPublicUrl(path).data.publicUrl;
}
