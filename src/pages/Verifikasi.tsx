// Halaman publik (tanpa login) untuk memeriksa keaslian sertifikat atau surat dari QR. Kode surat diawali huruf S.
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, ShieldAlert, ShieldX } from "lucide-react";
import { supabase } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { Memuat } from "../components/ui";
import { labelSurat, type JenisSurat } from "../lib/surat";

type Hasil = {
  nomor: string; judul?: string; predikat?: string; kelas?: string | null; tanggal: string; jenis?: string;
  nama: string; sekolah: string; npsn: string | null; kepala: string | null; dibatalkan: boolean; terbit: string;
};

export default function Verifikasi() {
  const { kode = "" } = useParams();
  const surat = /^s/i.test(kode.trim());
  const benda = surat ? "Surat" : "Sertifikat";
  const q = useQuery({
    queryKey: ["verifikasi", kode],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(surat ? "verifikasi_surat" : "verifikasi_sertifikat", { k: kode });
      if (error) throw error;
      return (data ?? null) as Hasil | null;
    },
  });
  const h = q.data;
  const baris = (l: string, v?: string | null) => v ? (
    <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 8, padding: "8px 0", borderTop: "1px solid var(--garis)" }}>
      <span className="redup">{l}</span><strong style={{ overflowWrap: "anywhere" }}>{v}</strong>
    </div>
  ) : null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--latar)", padding: "24px 16px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ textAlign: "center", color: "var(--malam)" }}>
          <div style={{ fontWeight: 800, fontSize: 20 }}>SIDIANRI</div>
          <div className="kecil-teks redup">Pemeriksaan keaslian {benda.toLowerCase()}</div>
        </div>
        {q.isLoading ? <Memuat teks="Memeriksa…" /> : q.isError ? (
          <div className="kartu" style={{ alignItems: "center", textAlign: "center" }}>
            <ShieldAlert size={48} color="#E08A00" />
            <h2>Belum bisa memeriksa</h2>
            <p>Periksa sambungan internet, lalu muat ulang halaman ini.</p>
          </div>
        ) : !h ? (
          <div className="kartu" style={{ alignItems: "center", textAlign: "center" }}>
            <ShieldX size={52} color="var(--merah)" />
            <h2>{benda} tidak terdaftar</h2>
            <p>Kode <strong>{kode.toUpperCase()}</strong> tidak ditemukan. {benda} ini tidak diterbitkan melalui SIDIANRI.</p>
          </div>
        ) : (
          <div className="kartu" style={{ gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              {h.dibatalkan ? <ShieldX size={48} color="var(--merah)" /> : <BadgeCheck size={48} color="var(--hijau)" />}
              <div>
                <h2 style={{ color: h.dibatalkan ? "var(--merah)" : "var(--hijau-teks)" }}>{h.dibatalkan ? `${benda} telah dibatalkan` : `${benda} asli`}</h2>
                <div className="kecil-teks redup">Terdaftar di {h.sekolah}{h.npsn ? ` (NPSN ${h.npsn})` : ""}</div>
              </div>
            </div>
            {baris("Nomor", h.nomor)}
            {h.jenis && baris("Jenis", labelSurat(h.jenis as JenisSurat))}
            {baris(surat ? "Murid" : "Diberikan kepada", h.nama)}
            {baris("Kelas", h.kelas)}
            {h.judul && baris(h.judul, h.predikat)}
            {baris("Tanggal", tanggalPanjang(h.tanggal))}
            {baris("Kepala sekolah", h.kepala)}
            {h.dibatalkan && <p className="kecil-teks" style={{ marginTop: 8 }}>{benda} dengan nomor ini sudah tidak berlaku. Hubungi sekolah untuk keterangan.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
