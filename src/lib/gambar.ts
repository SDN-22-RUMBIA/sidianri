// Menampilkan gambar dari tiga sumber: tautan internet, Google Drive sekolah ("drive:<id>"), atau storage lama.
import { useEffect, useState } from "react";
import { supabase, urlAset } from "./supabase";

/** Tautan berbagi Google Drive → tautan gambar langsung (untuk file yang dibagikan "siapa saja yang punya link"). */
export function tautanLangsung(url: string): string {
  const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  if (m) return `https://lh3.googleusercontent.com/d/${m[1]}`;
  return url;
}

const cache = new Map<string, Promise<string>>();

/** Ambil berkas Drive lewat fungsi server (memeriksa hak akses), hasilnya blob URL. */
export function ambilDrive(driveId: string): Promise<string> {
  if (!cache.has(driveId)) {
    const p = (async () => {
      const { data: s } = await supabase.auth.getSession();
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/drive?id=${encodeURIComponent(driveId)}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${s.session?.access_token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY } });
      if (!r.ok) throw new Error("Gambar tidak bisa dimuat");
      return URL.createObjectURL(await r.blob());
    })();
    p.catch(() => cache.delete(driveId));
    cache.set(driveId, p);
  }
  return cache.get(driveId)!;
}

export function useGambar(sumber?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let batal = false;
    if (!sumber) return setUrl(null);
    if (/^https?:\/\//i.test(sumber)) return setUrl(tautanLangsung(sumber));
    if (sumber.startsWith("drive:")) {
      setUrl(null);
      ambilDrive(sumber.slice(6)).then((u) => !batal && setUrl(u)).catch(() => !batal && setUrl(null));
      return () => { batal = true; };
    }
    setUrl(urlAset(sumber));
  }, [sumber]);
  return url;
}

/** Unggah berkas ke Google Drive sekolah lewat fungsi server. Hasil: "drive:<id>". */
export async function unggahDrive(file: File, jenis: "logo" | "foto_murid" | "dokumen", terkaitId?: string, terkaitTabel?: "prestasi" | "pembinaan"): Promise<string> {
  const data = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
  const { data: hasil, error } = await supabase.functions.invoke("drive", {
    body: { aksi: "unggah", jenis, nama: file.name, mime: file.type || "application/octet-stream", data, terkait_id: terkaitId, terkait_tabel: terkaitTabel },
  });
  if (error) {
    let pesan = error.message;
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) pesan = j.error;
    } catch { /* biarkan */ }
    throw new Error(pesan);
  }
  return `drive:${(hasil as { drive_id: string }).drive_id}`;
}

/** Perkecil foto sebelum diunggah (hemat kuota dan sinyal). */
export async function perkecilGambar(file: File, sisiMaks = 900): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, sisiMaks / Math.max(bmp.width, bmp.height));
  if (skala === 1 && file.size < 400_000) return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * skala);
  c.height = Math.round(bmp.height * skala);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.85));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}
