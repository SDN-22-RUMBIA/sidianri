// Rapor untuk orang tua lewat tautan/QR: wali kelas membuat tautan per murid (berlaku 60 hari), mengirim lewat WhatsApp,
// mencetak kartu QR untuk dibagikan saat pembagian rapor, atau mencabutnya. Hanya rapor yang sudah disetujui yang bisa dibuka.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "../cetak/cetak.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Copy, Link2, MessageCircle, Printer, QrCode, Undo2 } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { bukaWa, nomorOrtu, salamPembuka } from "../lib/wa";
import { tanggalPanjang } from "../lib/format";
import type { MuridKelas } from "../lib/kelas";
import type { Rombel, Semester, TautanRapor } from "../lib/types";
import { Lembar, Pesan, useToast } from "./ui";

export const alamatRapor = (token: string) => `${window.location.origin}/r/${token}`;

export function GambarQR({ teks, ukuran = 160 }: { teks: string; ukuran?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(teks, { margin: 1, width: 360, errorCorrectionLevel: "M" }).then(setSrc).catch(() => setSrc("")); }, [teks]);
  return src ? <img src={src} alt="Kode QR rapor" width={ukuran} height={ukuran} style={{ imageRendering: "pixelated" }} /> : <div style={{ width: ukuran, height: ukuran }} />;
}

export function TautanOrtu({ r, semester, murid, sekolahNama }: { r: Rombel; semester: Semester; murid: MuridKelas[]; sekolahNama: string }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const [qr, setQr] = useState<{ s: MuridKelas; t: TautanRapor } | null>(null);
  const [kartu, setKartu] = useState(false);
  // saat kartu QR dibuka, isi aplikasi lain disembunyikan ketika dicetak (supaya tidak ada halaman kosong)
  useEffect(() => {
    if (!kartu) return;
    document.body.classList.add("cetak-portal");
    return () => document.body.classList.remove("cetak-portal");
  }, [kartu]);
  const data = useQuery({
    queryKey: ["tautan_rapor", r.id, semester.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("tautan_rapor").select("*").eq("semester_id", semester.id).in("siswa_id", murid.map((m) => m.id));
      if (error) throw error;
      return (data ?? []) as TautanRapor[];
    },
  });
  const peta = new Map((data.data ?? []).map((t) => [t.siswa_id, t]));
  const hari = new Date().toISOString().slice(0, 10);
  const berlaku = (t?: TautanRapor) => Boolean(t && !t.dicabut && t.kedaluwarsa >= hari);
  const segarkan = () => qc.invalidateQueries({ queryKey: ["tautan_rapor", r.id, semester.id] });

  async function buatSemua() {
    const perlu = murid.filter((m) => !berlaku(peta.get(m.id)));
    if (!perlu.length) return kabar("Semua murid sudah punya tautan", "info");
    // tautan lama (dicabut/kedaluwarsa) dihapus dulu supaya token baru terbit
    const lama = perlu.map((m) => peta.get(m.id)?.id).filter(Boolean) as string[];
    if (lama.length) { const d = await supabase.from("tautan_rapor").delete().in("id", lama); if (d.error) return kabar(pesanGalat(d.error), "salah"); }
    const { error } = await supabase.from("tautan_rapor").insert(perlu.map((m) => ({ siswa_id: m.id, semester_id: semester.id })));
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar(`${perlu.length} tautan rapor dibuat (berlaku 60 hari)`);
  }
  async function cabut(t: TautanRapor, nama: string) {
    if (!(await tanya({ judul: "Cabut tautan?", isi: `Tautan rapor ${nama} tidak bisa dibuka lagi. Anda bisa membuat tautan baru kapan saja.`, ya: "Cabut", bahaya: true }))) return;
    const { error } = await supabase.from("tautan_rapor").update({ dicabut: true }).eq("id", t.id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }
  const pesanWa = (s: MuridKelas, t: TautanRapor) =>
    `${salamPembuka()} Bapak/Ibu orang tua/wali Ananda ${s.nama}.\n\nRapor semester ${semester.nomor} Ananda di kelas ${r.nama} sudah bisa dilihat lewat tautan berikut (berlaku sampai ${tanggalPanjang(t.kedaluwarsa)}):\n${alamatRapor(t.token)}\n\nMohon tautan ini tidak disebarkan. Rapor cetak tetap dibagikan di sekolah.\n\nTerima kasih.\nWali kelas ${r.nama}, ${sekolahNama}`;
  async function salin(t: TautanRapor) {
    try { await navigator.clipboard.writeText(alamatRapor(t.token)); kabar("Tautan disalin"); } catch { kabar("Tidak bisa menyalin; tekan lama tautannya", "salah"); }
  }
  const adaTautan = murid.filter((m) => berlaku(peta.get(m.id)));
  const isiKartu = (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "4mm", background: "#fff", padding: "4mm" }}>
            {adaTautan.map((s) => {
              const t = peta.get(s.id)!;
              return (
                <div key={s.id} className="tanpa-pecah" style={{ border: "1px dashed #000", padding: "3mm", display: "flex", gap: "3mm", alignItems: "center", fontSize: "9.5pt" }}>
                  <GambarQR teks={alamatRapor(t.token)} ukuran={96} />
                  <div>
                    <div style={{ fontWeight: 700 }}>Rapor {s.nama}</div>
                    <div>Kelas {r.nama} · Semester {semester.nomor}</div>
                    <div>{sekolahNama}</div>
                    <div style={{ fontSize: "8pt" }}>Pindai dengan kamera HP. Berlaku s.d. {tanggalPanjang(t.kedaluwarsa)}.</div>
                  </div>
                </div>
              );
            })}
          </div>
  );

  return (
    <div className="kartu" style={{ gap: 10 }}>
      <h2 style={{ margin: 0, display: "flex", gap: 8, alignItems: "center" }}><Link2 size={20} color="var(--biru)" /> Rapor untuk orang tua (tautan/QR)</h2>
      <p className="kecil-teks redup" style={{ margin: 0 }}>Orang tua membuka rapor di HP tanpa akun. Tautan berlaku 60 hari dan bisa dicabut. Hanya nilai, deskripsi, ekskul, kehadiran, dan catatan wali yang tampil.</p>
      <div className="baris-tombol">
        <button className="tombol utama kecil" onClick={buatSemua}><Link2 size={18} /> Buat tautan semua murid</button>
        {adaTautan.length > 0 && <button className="tombol kedua kecil" onClick={() => setKartu(true)}><Printer size={18} /> Cetak kartu QR</button>}
      </div>
      {data.isLoading ? null : (
        <div className="daftar-menu">
          {murid.map((s) => {
            const t = peta.get(s.id);
            const ok = berlaku(t);
            return (
              <div key={s.id} className="baris-orang" style={{ cursor: "default", minHeight: 56, flexWrap: "wrap" }}>
                <span className="teks">
                  <div className="tebal">{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</div>
                  <div className="ket">{!t ? "Belum ada tautan" : t.dicabut ? "Dicabut" : !ok ? "Kedaluwarsa" : `Berlaku s.d. ${tanggalPanjang(t.kedaluwarsa)} · dibuka ${t.dibuka}×`}</div>
                </span>
                {ok && t && <>
                  <button className="tombol wa kecil" onClick={() => bukaWa(pesanWa(s, t), nomorOrtu(s))}><MessageCircle size={16} /> Kirim</button>
                  <button className="tombol-ikon" aria-label={`Kode QR ${s.nama}`} onClick={() => setQr({ s, t })}><QrCode size={18} /></button>
                  <button className="tombol-ikon" aria-label={`Salin tautan ${s.nama}`} onClick={() => salin(t)}><Copy size={18} /></button>
                  <button className="tombol-ikon" aria-label={`Cabut tautan ${s.nama}`} style={{ color: "var(--merah)" }} onClick={() => cabut(t, s.nama)}><Undo2 size={18} /></button>
                </>}
              </div>
            );
          })}
        </div>
      )}
      {qr && (
        <Lembar judul={`QR rapor ${qr.s.nama}`} tutup={() => setQr(null)}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            <GambarQR teks={alamatRapor(qr.t.token)} ukuran={240} />
            <p className="kecil-teks redup" style={{ wordBreak: "break-all", textAlign: "center" }}>{alamatRapor(qr.t.token)}</p>
            <Pesan>Orang tua memindai kode ini dengan kamera HP.</Pesan>
          </div>
        </Lembar>
      )}
      {kartu && (
        <Lembar judul="Kartu QR rapor" tutup={() => setKartu(false)} lebar
          kaki={<><button className="tombol kedua" onClick={() => setKartu(false)}>Tutup</button><button className="tombol utama" onClick={() => window.print()}><Printer size={18} /> Cetak</button></>}>
          <p className="kecil-teks redup">Gunting per kartu dan bagikan bersama rapor cetak.</p>
          {isiKartu}
          {createPortal(<div className="area-cetak hanya-cetak">{isiKartu}</div>, document.body)}
        </Lembar>
      )}
    </div>
  );
}
