// Watermark (logo samar) per jenis dokumen: rapor, surat, sertifikat. Setelan disimpan per perangkat.
import { useState, type CSSProperties } from "react";
import { useSekolah } from "./data";
import { useGambar } from "./gambar";

export type JenisWm = "rapor" | "surat" | "sertifikat";
export type SetelanWm = { aktif: boolean; logo: "pemda" | "sekolah"; opasitas: number; ukuran: number };
const BAKU: SetelanWm = { aktif: false, logo: "pemda", opasitas: 8, ukuran: 115 };

export function useWatermark(jenis: JenisWm) {
  const kunci = jenis === "rapor" ? "sidianri-watermark" : `sidianri-watermark-${jenis}`;
  const [s, setS] = useState<SetelanWm>(() => {
    try { return { ...BAKU, ...JSON.parse(localStorage.getItem(kunci) ?? "{}") }; } catch { return BAKU; }
  });
  const ubah = (x: Partial<SetelanWm>) => setS((w) => {
    const b = { ...w, ...x };
    try { localStorage.setItem(kunci, JSON.stringify(b)); } catch { /* abaikan */ }
    return b;
  });
  const sk = useSekolah();
  const pemda = useGambar(sk.data?.logo_pemda_path);
  const sekolah = useGambar(sk.data?.logo_path);
  const url = s.logo === "pemda" ? pemda : sekolah;
  const pakai = s.aktif && Boolean(url);
  const gaya: CSSProperties = pakai ? {
    ["--watermark" as string]: `url("${url!.replace(/"/g, "%22")}")`,
    ["--wm-opasitas" as string]: String(s.opasitas / 100),
    ["--wm-ukuran" as string]: `${s.ukuran}mm`,
  } : {};
  return { setelan: s, ubah, pakai, adaLogo: Boolean(url), kelas: pakai ? " dengan-watermark" : "", gaya };
}
