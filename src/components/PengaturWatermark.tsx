// Pilihan watermark di layar cetak: nyala/mati, logo, transparansi, ukuran.
import type { useWatermark } from "../lib/watermark";
import { Pesan } from "./ui";

export function PengaturWatermark({ wm, nama = "dokumen" }: { wm: ReturnType<typeof useWatermark>; nama?: string }) {
  const s = wm.setelan;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label className="saklar"><input type="checkbox" checked={s.aktif} onChange={(e) => wm.ubah({ aktif: e.target.checked })} />Watermark logo di setiap halaman {nama}</label>
      {s.aktif && (
        <>
          <div className="pilih-chip" style={{ paddingLeft: 4 }}>
            <button className={"chip" + (s.logo === "pemda" ? " terpilih" : "")} onClick={() => wm.ubah({ logo: "pemda" })}>Logo kabupaten/Kemendikbud (logo kiri)</button>
            <button className={"chip" + (s.logo === "sekolah" ? " terpilih" : "")} onClick={() => wm.ubah({ logo: "sekolah" })}>Logo sekolah (logo kanan)</button>
          </div>
          <div className="kisi-isian dua">
            <label className="isian"><span>Kepekatan: {s.opasitas}%</span>
              <input type="range" min={3} max={25} step={1} value={s.opasitas} onChange={(e) => wm.ubah({ opasitas: Number(e.target.value) })} /></label>
            <label className="isian"><span>Ukuran: {s.ukuran} mm</span>
              <input type="range" min={50} max={180} step={5} value={s.ukuran} onChange={(e) => wm.ubah({ ukuran: Number(e.target.value) })} /></label>
          </div>
          {!wm.adaLogo && <Pesan jenis="peringatan">Logo {s.logo === "pemda" ? "kiri (kabupaten/Kemendikbud)" : "kanan (sekolah)"} belum diatur atau belum termuat. Atur di Pengaturan → Profil sekolah.</Pesan>}
        </>
      )}
    </div>
  );
}
