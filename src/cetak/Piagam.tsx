// Piagam / sertifikat penghargaan murid (lanskap), dengan QR untuk memeriksa keaslian.
import { AreaTtd } from "./DokumenRapor";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useGambar } from "../lib/gambar";
import { tanggalPanjang } from "../lib/format";
import type { Sekolah, Sertifikat } from "../lib/types";

export const tautanVerifikasi = (kode: string) => `${window.location.origin}/v/${kode}`;

const KALIMAT: Record<Sertifikat["jenis"], string> = {
  prestasi: "atas prestasinya sebagai",
  teladan: "atas keteladanannya sebagai",
  peringkat: "atas prestasinya meraih",
  partisipasi: "atas partisipasinya sebagai",
  lainnya: "sebagai",
};

export function Qr({ teks, ukuran }: { teks: string; ukuran: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(teks, { margin: 0, width: 300, errorCorrectionLevel: "M" }).then(setSrc).catch(() => setSrc(""));
  }, [teks]);
  return src ? <img src={src} alt="QR verifikasi" style={{ width: `${ukuran}mm`, height: `${ukuran}mm` }} /> : <div style={{ width: `${ukuran}mm`, height: `${ukuran}mm` }} />;
}

export type DataPiagam = Sertifikat & { nama: string; nisn: string | null };

export function Piagam({ s, sekolah, lebar, tinggi }: { s: DataPiagam; sekolah: Sekolah; lebar: number; tinggi: number }) {
  const logo = useGambar(sekolah.logo_path);
  const pemda = useGambar(sekolah.logo_pemda_path);
  const emas = "#B8862B";
  const biru = "#0E2A57";
  const serif = "Georgia, 'Times New Roman', Times, serif";
  return (
    <section className="halaman-cetak lanskap piagam"
      style={{ width: `${lebar}mm`, height: `${tinggi - 0.6}mm`, minHeight: 0, padding: 0, position: "relative", overflow: "hidden" }}>
      {/* bingkai */}
      <div style={{ position: "absolute", inset: "7mm", border: `2.2mm solid ${biru}` }} />
      <div style={{ position: "absolute", inset: "11mm", border: `0.6mm solid ${emas}` }} />
      {(["kiri-atas", "kanan-atas", "kiri-bawah", "kanan-bawah"] as const).map((p) => (
        <div key={p} style={{
          position: "absolute", width: "16mm", height: "16mm", border: `0.6mm solid ${emas}`, transform: "rotate(45deg)", background: "#fff",
          top: p.includes("atas") ? "4mm" : undefined, bottom: p.includes("bawah") ? "4mm" : undefined,
          left: p.includes("kiri") ? "4mm" : undefined, right: p.includes("kanan") ? "4mm" : undefined,
        }}><div style={{ position: "absolute", inset: "3mm", background: emas, opacity: 0.85 }} /></div>
      ))}
      {s.dibatalkan && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2, pointerEvents: "none" }}>
          <span style={{ fontSize: "42pt", fontWeight: 800, color: "rgba(200,30,30,.35)", border: "3mm solid rgba(200,30,30,.35)", padding: "4mm 12mm", transform: "rotate(-18deg)", fontFamily: "Arial, sans-serif" }}>DIBATALKAN</span>
        </div>
      )}

      <div style={{ position: "absolute", inset: "16mm 26mm 17mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", color: "#111" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6mm" }}>
          {pemda && <img src={pemda} alt="" style={{ height: "18mm" }} />}
          {logo && <img src={logo} alt="" style={{ height: "18mm" }} />}
        </div>
        <div style={{ marginTop: "2mm", fontFamily: "Arial, sans-serif", fontWeight: 700, fontSize: "12pt", letterSpacing: "0.06em", color: biru, textTransform: "uppercase" }}>{sekolah.nama}</div>
        <div style={{ fontFamily: "Arial, sans-serif", fontSize: "9.5pt" }}>
          {[sekolah.kecamatan && `Kecamatan ${sekolah.kecamatan}`, sekolah.kabupaten && `Kabupaten ${sekolah.kabupaten}`].filter(Boolean).join(" · ")}
          {sekolah.npsn ? ` · NPSN ${sekolah.npsn}` : ""}
        </div>

        <div style={{ marginTop: "5mm", fontFamily: serif, fontSize: "30pt", fontWeight: 700, letterSpacing: "0.08em", color: biru, lineHeight: 1.05 }}>{s.judul}</div>
        <div style={{ width: "70mm", height: "0.7mm", background: emas, margin: "2.5mm 0 1.5mm" }} />
        <div style={{ fontFamily: "Arial, sans-serif", fontSize: "10pt" }}>Nomor: {s.nomor}</div>

        <div style={{ marginTop: "5mm", fontFamily: serif, fontSize: "13pt", fontStyle: "italic" }}>diberikan kepada</div>
        <div style={{ marginTop: "1.5mm", fontFamily: serif, fontSize: "27pt", fontWeight: 700, color: "#111", lineHeight: 1.1, borderBottom: `0.5mm solid ${emas}`, padding: "0 8mm 1mm" }}>{s.nama}</div>
        <div style={{ marginTop: "1.5mm", fontFamily: "Arial, sans-serif", fontSize: "10.5pt" }}>
          {[s.nisn && `NISN ${s.nisn}`, s.kelas && `Kelas ${s.kelas}`].filter(Boolean).join(" · ")}
        </div>

        <div style={{ marginTop: "4mm", fontFamily: serif, fontSize: "13pt" }}>{KALIMAT[s.jenis]}</div>
        <div style={{ marginTop: "1mm", fontFamily: serif, fontSize: "18pt", fontWeight: 700, color: biru, maxWidth: "200mm", lineHeight: 1.25 }}>{s.predikat}</div>
        {s.keterangan && <div style={{ marginTop: "2mm", fontFamily: serif, fontSize: "11.5pt", maxWidth: "190mm" }}>{s.keterangan}</div>}

        <div style={{ flex: 1 }} />
        <div style={{ width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between", fontFamily: "Arial, sans-serif" }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "3mm", textAlign: "left" }}>
            <Qr teks={tautanVerifikasi(s.kode)} ukuran={22} />
            <div style={{ fontSize: "7.5pt", lineHeight: 1.3, maxWidth: "48mm", color: "#333" }}>
              Pindai kode QR untuk memeriksa keaslian sertifikat ini.<br />Kode: <strong>{s.kode}</strong>
            </div>
          </div>
          <div style={{ textAlign: "left", fontSize: "11pt", minWidth: "70mm", paddingLeft: "20mm" }}>
            <div>{s.tempat || sekolah.kabupaten || ""}, {tanggalPanjang(s.tanggal)}</div>
            <div>Kepala Sekolah,</div>
            <AreaTtd kepsek tinggi="17mm" />
            <div style={{ fontWeight: 700, textDecoration: "underline" }}>{s.kepala_nama || "...................................."}</div>
            <div>NIP. {s.kepala_nip || "-"}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
