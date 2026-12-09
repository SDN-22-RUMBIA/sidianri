import type { Sekolah } from "../lib/types";
import { useGambar } from "../lib/gambar";

/** Kop surat/rapor: logo kiri dan kanan dekat teks, baris teks dengan ukuran masing-masing, garis penutup. */
export function Kop({ sekolah, skala = 1 }: { sekolah: Pick<Sekolah, "kop" | "kop_garis" | "logo_path" | "logo_pemda_path">; skala?: number }) {
  const kiri = useGambar(sekolah.logo_pemda_path);
  const kanan = useGambar(sekolah.logo_path);
  const tinggiLogo = 76 * skala;
  return (
    <div className="kop-cetak" style={{ color: "#000", fontFamily: "'Times New Roman', Times, serif" }}>
      {/* logo mengapit teks dengan jarak tetap, tidak terdorong ke tepi kertas; sisi kosong tetap diberi ruang agar teks di tengah */}
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14 * skala }}>
        <div style={{ width: tinggiLogo, height: tinggiLogo, flex: "none", display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
          {kiri && <img src={kiri} alt="" style={{ maxHeight: tinggiLogo, maxWidth: tinggiLogo }} />}
        </div>
        <div style={{ textAlign: "center", lineHeight: 1.2, flex: "0 1 auto", minWidth: 0 }}>
          {(sekolah.kop ?? []).map((b, i) => (
            <div key={i} style={{ fontSize: b.ukuran * skala, fontWeight: b.tebal ? 700 : 400 }}>{b.teks}</div>
          ))}
        </div>
        <div style={{ width: tinggiLogo, height: tinggiLogo, flex: "none", display: "flex", alignItems: "center", justifyContent: "flex-start" }}>
          {kanan && <img src={kanan} alt="" style={{ maxHeight: tinggiLogo, maxWidth: tinggiLogo }} />}
        </div>
      </div>
      {sekolah.kop_garis === "ganda" && <div style={{ borderTop: "3px solid #000", borderBottom: "1px solid #000", height: 2, marginTop: 6 }} />}
      {sekolah.kop_garis === "tunggal" && <div style={{ borderTop: "2px solid #000", marginTop: 6 }} />}
    </div>
  );
}
