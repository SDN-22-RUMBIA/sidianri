import { useState } from "react";
import { IsianDataGuru, ambilDataGuru, rapikanDataGuru } from "../components/IsianDataGuru";
import { Link } from "react-router-dom";
import { Compass, HelpCircle, History, MessageSquareWarning, KeyRound, LogOut, Save } from "lucide-react";
import { aturStatusTur, bacaStatusTur, useTur } from "../components/Tur";
import { useAuth } from "../lib/auth";
import { jumlahMenunggu } from "../lib/antrean";
import { supabase, pesanGalat } from "../lib/supabase";
import { LABEL_PERAN } from "../lib/types";
import { Isian, KepalaHalaman, useToast } from "../components/ui";

export default function Akun() {
  const { profil, keluar, muatUlang } = useAuth();
  const { kabar, tanya } = useToast();
  const [nama, setNama] = useState(profil?.nama ?? "");
  const [nip, setNip] = useState(profil?.nip ?? "");
  const [wa, setWa] = useState(profil?.no_wa ?? "");
  const [username, setUsername] = useState(profil?.username ?? "");
  const [dataGuru, setDataGuru] = useState(ambilDataGuru(profil ?? {}));
  const [sandi, setSandi] = useState("");
  const [sandi2, setSandi2] = useState("");
  const [proses, setProses] = useState(false);
  const { mulai: mulaiTur } = useTur();
  const [turAktif, setTurAktif] = useState(bacaStatusTur() !== "mati");

  async function simpanProfil() {
    setProses(true);
    const { error } = await supabase.from("profil").update({ nama: nama.trim(), nip: nip.trim() || null, no_wa: wa.trim() || null, username: username.trim() || null, ...rapikanDataGuru(dataGuru) }).eq("id", profil!.id);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    await muatUlang();
    kabar("Profil tersimpan");
  }

  async function gantiSandi() {
    if (sandi.length < 8) return kabar("Kata sandi minimal 8 karakter", "salah");
    if (sandi !== sandi2) return kabar("Kedua kata sandi belum sama", "salah");
    setProses(true);
    const { error } = await supabase.auth.updateUser({ password: sandi });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    if (profil?.sandi_sementara) {
      await supabase.from("profil").update({ sandi_sementara: false }).eq("id", profil.id);
      await muatUlang();
    }
    setSandi("");
    setSandi2("");
    kabar("Kata sandi diganti");
  }

  async function konfirmasiKeluar() {
    if (await tanya({ judul: "Keluar dari akun?", isi: jumlahMenunggu(profil?.id) ? `Masih ada ${jumlahMenunggu(profil?.id)} data yang belum terkirim. Data itu tetap tersimpan di HP ini dan terkirim setelah Anda masuk lagi.` : "Anda perlu memasukkan email dan kata sandi lagi untuk masuk.", ya: "Keluar", bahaya: true })) keluar();
  }

  return (
    <>
      <KepalaHalaman judul="Akun saya" kembali={false} />
      <main className="isi">
        <div className="kartu">
          <h2>{profil?.nama}</h2>
          <p className="redup">{profil?.email}</p>
          <div className="pilih-chip">
            {profil?.peran.map((p) => <span key={p} className="lencana biru">{LABEL_PERAN[p]}</span>)}
          </div>
        </div>

        <div className="kartu">
          <h2>Data diri</h2>
          <div className="kisi-isian dua">
            <Isian label="Nama lengkap dan gelar" value={nama} onChange={(e) => setNama(e.target.value)} />
            <Isian label="NIP" inputMode="numeric" value={nip} onChange={(e) => setNip(e.target.value)} />
            <Isian label="Username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))} />
            <Isian label="Nomor WhatsApp" inputMode="tel" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="contoh: 081234567890" />
          </div>
          <p className="kecil-teks redup" style={{ margin: 0 }}>Data kepegawaian</p>
          <IsianDataGuru d={dataGuru} ubah={setDataGuru} />
          <button className="tombol utama" onClick={simpanProfil} disabled={proses}><Save size={20} /> Simpan</button>
        </div>

        <div className="kartu">
          <h2>Ganti kata sandi</h2>
          <div className="kisi-isian dua">
            <Isian label="Kata sandi baru" type="password" autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} />
            <Isian label="Ulangi kata sandi baru" type="password" autoComplete="new-password" value={sandi2} onChange={(e) => setSandi2(e.target.value)} />
          </div>
          <button className="tombol kedua" onClick={gantiSandi} disabled={proses || !sandi}><KeyRound size={20} /> Ganti kata sandi</button>
        </div>

        <div className="kartu">
          <h2>Tur panduan</h2>
          <p className="redup" style={{ margin: 0 }}>Tur menyorot bagian layar satu per satu dan menjelaskan cara memakai SIDIANRI.</p>
          <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input type="checkbox" checked={turAktif} style={{ width: 22, height: 22 }}
              onChange={(e) => { setTurAktif(e.target.checked); aturStatusTur(e.target.checked ? null : "mati"); }} />
            Tampilkan tur saat membuka aplikasi bila belum selesai
          </label>
          <button className="tombol kedua" onClick={mulaiTur}><Compass size={20} /> Mulai tur sekarang</button>
        </div>

        <Link className="tombol kedua penuh" to="/periode"><History size={20} /> Ganti periode (buka semester/tahun lalu)</Link>
        <Link className="tombol kedua penuh" to="/panduan"><HelpCircle size={20} /> Panduan memakai SIDIANRI</Link>
        <Link className="tombol kedua penuh" to="/saran?dari=/akun"><MessageSquareWarning size={20} /> Laporkan masalah / kirim saran</Link>
        <button className="tombol bahaya penuh" onClick={konfirmasiKeluar}><LogOut size={20} /> Keluar</button>
        <p className="redup kecil-teks" style={{ textAlign: "center" }}>SIDIANRI versi {__VERSI__}</p>
      </main>
    </>
  );
}
