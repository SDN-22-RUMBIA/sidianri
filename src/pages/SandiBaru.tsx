// Membuat kata sandi baru dari tautan email "lupa kata sandi".
// Tautan berisi token_hash (dari email sekolah) atau langsung membawa sesi (email cadangan Supabase).
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, KeyRound, Save } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { Logo } from "../components/Logo";
import { Isian, Memuat, Pesan } from "../components/ui";

export default function SandiBaru() {
  const nav = useNavigate();
  const [tahap, setTahap] = useState<"periksa" | "isi" | "gagal" | "selesai">("periksa");
  const [galat, setGalat] = useState("");
  const [sandi, setSandi] = useState("");
  const [sandi2, setSandi2] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      const p = new URLSearchParams(location.search);
      const token = p.get("token_hash");
      if (token) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "recovery" });
        if (batal) return;
        // buang token dari alamat agar tidak dipakai ulang saat dimuat ulang
        history.replaceState(null, "", "/sandi-baru");
        if (error) { setTahap("gagal"); return; }
        setTahap("isi");
        return;
      }
      // tautan cadangan: sesi dibaca otomatis dari bagian # alamat
      for (let i = 0; i < 20 && !batal; i++) {
        const { data } = await supabase.auth.getSession();
        if (data.session) { setTahap("isi"); return; }
        await new Promise((r) => setTimeout(r, 150));
      }
      if (!batal) setTahap("gagal");
    })();
    return () => { batal = true; };
  }, []);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    setGalat("");
    if (sandi.length < 8) return setGalat("Kata sandi minimal 8 karakter.");
    if (sandi !== sandi2) return setGalat("Kedua kata sandi belum sama.");
    setProses(true);
    const { error } = await supabase.auth.updateUser({ password: sandi });
    if (!error) {
      const { data } = await supabase.auth.getUser();
      if (data.user) await supabase.from("profil").update({ sandi_sementara: false }).eq("id", data.user.id);
    }
    setProses(false);
    if (error) return setGalat(pesanGalat(error));
    setTahap("selesai");
  }

  return (
    <div className="halaman-masuk">
      <div className="atas">
        <Logo ukuran={72} />
        <div className="nama-app">si<span className="dian">dian</span>ri</div>
      </div>
      <div className="kartu menonjol">
        {tahap === "periksa" && <Memuat teks="Memeriksa tautan…" />}
        {tahap === "gagal" && (
          <>
            <h2>Tautan tidak berlaku</h2>
            <Pesan jenis="salah">Tautan ini sudah kedaluwarsa atau sudah pernah dipakai. Tautan hanya berlaku 1 jam dan sekali pakai.</Pesan>
            <button className="tombol utama penuh" onClick={() => { location.href = "/?lupa=1"; }}>Minta tautan baru</button>
          </>
        )}
        {tahap === "isi" && (
          <form onSubmit={simpan} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 style={{ display: "flex", gap: 8, alignItems: "center", margin: 0 }}><KeyRound color="var(--biru)" /> Buat kata sandi baru</h2>
            {galat && <Pesan jenis="salah">{galat}</Pesan>}
            <Isian label="Kata sandi baru" type="password" autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} required />
            <Isian label="Ulangi kata sandi baru" type="password" autoComplete="new-password" value={sandi2} onChange={(e) => setSandi2(e.target.value)} required />
            <button className="tombol utama penuh" disabled={proses}><Save size={18} /> {proses ? "Menyimpan…" : "Simpan kata sandi"}</button>
          </form>
        )}
        {tahap === "selesai" && (
          <>
            <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 color="var(--hijau-teks)" /> Kata sandi tersimpan</h2>
            <Pesan jenis="berhasil">Mulai sekarang, masuk dengan kata sandi baru ini.</Pesan>
            <button className="tombol utama penuh" onClick={() => nav("/", { replace: true })}><ArrowRight size={18} /> Lanjut ke SIDIANRI</button>
          </>
        )}
      </div>
    </div>
  );
}
