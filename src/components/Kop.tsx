import type { Sekolah } from "../lib/types";
import { useGambar } from "../lib/gambar";

/** Kop surat/rapor: logo kiri dan kanan, baris teks dengan ukuran masing-masing, garis penutup. */
export function Kop({ sekolah, skala = 1 }: { sekolah: Pick<Sekolah, "kop" | "kop_garis" | "logo_path" | "logo_pemda_path">; skala?: number }) {
  const kiri = useGambar(sekolah.logo_pemda_path);
  const kanan = useGambar(sekolah.logo_path);
  const tinggiLogo = 76 * skala;
  return (
    <div className="kop-cetak" style={{ color: "#000", fontFamily: "'Times New Roman', Times, serif" }}>
      <div style={{ display: "grid", gridTemplateColumns: `${tinggiLogo + 6}px 1fr ${tinggiLogo + 6}px`, alignItems: "center", gap: 8 }}>
        <div style={{ height: tinggiLogo, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {kiri && <img src={kiri} alt="" style={{ maxHeight: tinggiLogo, maxWidth: tinggiLogo }} />}
        </div>
        <div style={{ textAlign: "center", lineHeight: 1.2 }}>
          {(sekolah.kop ?? []).map((b, i) => (
            <div key={i} style={{ fontSize: b.ukuran * skala, fontWeight: b.tebal ? 700 : 400 }}>{b.teks}</div>
          ))}
        </div>
        <div style={{ height: tinggiLogo, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {kanan && <img src={kanan} alt="" style={{ maxHeight: tinggiLogo, maxWidth: tinggiLogo }} />}
        </div>
      </div>
      {sekolah.kop_garis === "ganda" && <div style={{ borderTop: "3px solid #000", borderBottom: "1px solid #000", height: 2, marginTop: 6 }} />}
      {sekolah.kop_garis === "tunggal" && <div style={{ borderTop: "2px solid #000", marginTop: 6 }} />}
    </div>
  );
}
