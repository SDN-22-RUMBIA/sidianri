import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, HelpCircle, MessageSquareWarning, KeyRound, LogOut, Save, Smartphone } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase, pesanGalat } from "../lib/supabase";
import { LABEL_PERAN } from "../lib/types";
import { Isian, KepalaHalaman, Pesan, useToast } from "../components/ui";

type PromptPasang = Event & { prompt: () => Promise<void> };

export default function Akun() {
  const { profil, keluar, muatUlang } = useAuth();
  const { kabar, tanya } = useToast();
  const [nama, setNama] = useState(profil?.nama ?? "");
  const [nip, setNip] = useState(profil?.nip ?? "");
  const [wa, setWa] = useState(profil?.no_wa ?? "");
  const [username, setUsername] = useState(profil?.username ?? "");
  const [sandi, setSandi] = useState("");
  const [sandi2, setSandi2] = useState("");
  const [proses, setProses] = useState(false);
  const [pasang, setPasang] = useState<PromptPasang | null>(null);
  const terpasang = window.matchMedia?.("(display-mode: standalone)").matches;

  useEffect(() => {
    const t = (e: Event) => {
      e.preventDefault();
      setPasang(e as PromptPasang);
    };
    window.addEventListener("beforeinstallprompt", t);
    return () => window.removeEventListener("beforeinstallprompt", t);
  }, []);

  async function simpanProfil() {
    setProses(true);
    const { error } = await supabase.from("profil").update({ nama: nama.trim(), nip: nip.trim() || null, no_wa: wa.trim() || null, username: username.trim() || null }).eq("id", profil!.id);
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
    setSandi("");
    setSandi2("");
    kabar("Kata sandi diganti");
  }

  async function konfirmasiKeluar() {
    if (await tanya({ judul: "Keluar dari akun?", isi: "Anda perlu memasukkan email dan kata sandi lagi untuk masuk.", ya: "Keluar", bahaya: true })) keluar();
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
            <Isian label="NIP" inputMode="numeric" value={nip} onChange={(e) => setNip(e.target.value)} bantuan="Kosongkan bila belum ada" />
            <Isian label="Username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))} bantuan="Bisa dipakai untuk masuk selain email" />
            <Isian label="Nomor WhatsApp" inputMode="tel" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="08…" />
          </div>
          <button className="tombol utama" onClick={simpanProfil} disabled={proses}><Save size={20} /> Simpan</button>
        </div>

        <div className="kartu">
          <h2>Ganti kata sandi</h2>
          <div className="kisi-isian dua">
            <Isian label="Kata sandi baru" type="password" autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} bantuan="Minimal 8 karakter" />
            <Isian label="Ulangi kata sandi baru" type="password" autoComplete="new-password" value={sandi2} onChange={(e) => setSandi2(e.target.value)} />
          </div>
          <button className="tombol kedua" onClick={gantiSandi} disabled={proses || !sandi}><KeyRound size={20} /> Ganti kata sandi</button>
        </div>

        <div className="kartu">
          <h2>Pasang di HP</h2>
          {terpasang ? (
            <Pesan jenis="berhasil">SIDIANRI sudah terpasang di perangkat ini.</Pesan>
          ) : pasang ? (
            <button className="tombol pelita" onClick={() => pasang.prompt()}><Download size={20} /> Pasang SIDIANRI</button>
          ) : (
            <Pesan>
              <Smartphone size={18} style={{ display: "none" }} />
              Buka menu browser (titik tiga di Chrome, atau tombol Bagikan di iPhone), lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
            </Pesan>
          )}
        </div>

        <Link className="tombol kedua penuh" to="/panduan"><HelpCircle size={20} /> Panduan memakai SIDIANRI</Link>
        <Link className="tombol kedua penuh" to="/saran?dari=/akun"><MessageSquareWarning size={20} /> Laporkan masalah / kirim saran</Link>
        <button className="tombol bahaya penuh" onClick={konfirmasiKeluar}><LogOut size={20} /> Keluar</button>
        <p className="redup kecil-teks" style={{ textAlign: "center" }}>SIDIANRI versi {__VERSI__}</p>
      </main>
    </>
  );
}
