// Kabar ke orang tua lewat WhatsApp (wa.me, tanpa biaya): undangan, prestasi, atau pesan umum. Bukan untuk pembinaan.
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useSekolah } from "../lib/data";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { bukaWa, nomorOrtu, salamPembuka } from "../lib/wa";
import type { Siswa } from "../lib/types";
import { Isian, Lembar, Pesan, Pilihan } from "./ui";

type Jenis = "undangan" | "prestasi" | "umum";

export function teksPrestasi(nama: string, prestasi: string, sekolah?: string) {
  return `${salamPembuka()} Bapak/Ibu orang tua/wali Ananda ${nama}.\n\nDengan bangga kami sampaikan bahwa Ananda ${prestasi}. Terima kasih atas dukungan Bapak/Ibu di rumah. Semoga Ananda terus berprestasi.\n\nSalam,\n${sekolah ?? ""}`;
}

export function KabarOrtu({ murid, kelas }: { murid: Pick<Siswa, "id" | "nama" | "nama_panggilan" | "telp_ortu" | "telp_wali" | "hp">[]; kelas?: string }) {
  const { profil } = useAuth();
  const sekolah = useSekolah();
  const [buka, setBuka] = useState(false);
  const [d, setD] = useState({ sid: "", jenis: "undangan" as Jenis, tanggal: hariIni(), jam: "08.00", tempat: "", perihal: "", isi: "" });
  const s = murid.find((m) => m.id === d.sid);
  const nama = s ? s.nama_panggilan || s.nama : "…";
  const penutup = `\n\nTerima kasih.\n${profil?.nama ?? ""}${kelas ? `, wali kelas ${kelas}` : ""}\n${sekolah.data?.nama ?? ""}`;
  const teks = d.jenis === "undangan"
    ? `${salamPembuka()} Bapak/Ibu orang tua/wali Ananda ${nama}.\n\nDengan hormat, kami mengundang Bapak/Ibu untuk hadir di sekolah pada:\nHari/tanggal: ${tanggalPanjang(d.tanggal, true)}\nPukul: ${d.jam} WITA\nTempat: ${d.tempat || sekolah.data?.nama || "sekolah"}\nKeperluan: ${d.perihal || "…"}\n\nKehadiran Bapak/Ibu sangat kami harapkan.${penutup}`
    : d.jenis === "prestasi"
      ? teksPrestasi(nama, d.perihal || "…", `${profil?.nama ?? ""}${kelas ? `, wali kelas ${kelas}` : ""}\n${sekolah.data?.nama ?? ""}`)
      : `${salamPembuka()} Bapak/Ibu orang tua/wali Ananda ${nama}.\n\n${d.isi || "…"}${penutup}`;

  return (
    <>
      <button className="tombol kedua" onClick={() => setBuka(true)}><MessageCircle size={20} /> Kabari orang tua</button>
      {buka && (
        <Lembar judul="Kabari orang tua lewat WhatsApp" tutup={() => setBuka(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBuka(false)}>Tutup</button>
            <button className="tombol utama" disabled={!s} onClick={() => bukaWa(teks, s ? nomorOrtu(s) : null)}><MessageCircle size={20} /> Buka WhatsApp</button></>}>
          <Pilihan label="Murid" nilai={d.sid} ubah={(v) => setD({ ...d, sid: v })} kosong="— Pilih murid —"
            pilihan={murid.map((m) => ({ nilai: m.id, label: m.nama + (nomorOrtu(m) ? "" : " (nomor ortu belum ada)") }))} />
          <div className="pilih-chip">
            {([["undangan", "Undangan"], ["prestasi", "Kabar prestasi"], ["umum", "Pesan lain"]] as [Jenis, string][]).map(([k, l]) => (
              <button key={k} type="button" className={"chip" + (d.jenis === k ? " terpilih" : "")} onClick={() => setD({ ...d, jenis: k })}>{l}</button>
            ))}
          </div>
          {d.jenis === "undangan" && (
            <>
              <div className="kisi-isian dua">
                <Isian label="Tanggal" type="date" value={d.tanggal} onChange={(e) => setD({ ...d, tanggal: e.target.value })} />
                <Isian label="Pukul (WITA)" value={d.jam} onChange={(e) => setD({ ...d, jam: e.target.value })} />
              </div>
              <Isian label="Tempat" value={d.tempat} onChange={(e) => setD({ ...d, tempat: e.target.value })} placeholder={`mis. Ruang kelas ${kelas ?? ""}`} />
              <Isian label="Keperluan" value={d.perihal} onChange={(e) => setD({ ...d, perihal: e.target.value })} placeholder="mis. Penerimaan rapor semester 1" />
            </>
          )}
          {d.jenis === "prestasi" && <Isian label="Prestasi" value={d.perihal} onChange={(e) => setD({ ...d, perihal: e.target.value })} placeholder="mis. meraih Juara 2 Lomba Cerdas Cermat tingkat kecamatan" />}
          {d.jenis === "umum" && <label className="isian"><span>Pesan</span><textarea rows={4} value={d.isi} onChange={(e) => setD({ ...d, isi: e.target.value })} /></label>}
          <Pesan>Pratinjau:</Pesan>
          <div style={{ whiteSpace: "pre-wrap", background: "#E7F6EE", borderRadius: 12, padding: 12, fontSize: 14 }}>{teks}</div>
          {s && !nomorOrtu(s) && <p className="kecil-teks redup">Nomor HP orang tua belum ada di data murid; WhatsApp akan meminta Anda memilih kontak.</p>}
          <p className="kecil-teks redup">Catatan pembinaan tidak pernah dikirim lewat WhatsApp.</p>
        </Lembar>
      )}
    </>
  );
}
