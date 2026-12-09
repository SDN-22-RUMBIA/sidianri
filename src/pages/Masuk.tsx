import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, LogIn, ShieldCheck } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { Logo } from "../components/Logo";
import { Isian, Pesan, useDaring } from "../components/ui";

type Mode = "masuk" | "admin-pertama";

export default function Masuk() {
  const daring = useDaring();
  const [mode, setMode] = useState<Mode>("masuk");
  const [namaSekolah, setNamaSekolah] = useState("UPT SD Negeri 22 Rumbia");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [nama, setNama] = useState("");
  const [lihat, setLihat] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    supabase.rpc("status_awal").then(({ data }) => {
      if (!data) return;
      if (data.nama_sekolah) setNamaSekolah(data.nama_sekolah);
      if (!data.ada_pengguna) setMode("admin-pertama");
    });
  }, []);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat("");
    setInfo("");
    setProses(true);
    try {
      if (mode === "masuk") {
        let surel = email.trim();
        if (!surel.includes("@")) {
          const { data, error: e1 } = await supabase.rpc("email_dari_username", { u: surel });
          if (e1) throw e1;
          if (!data) throw new Error("Username tidak ditemukan. Periksa ejaannya atau pakai email.");
          surel = data as string;
        }
        const { error } = await supabase.auth.signInWithPassword({ email: surel, password: sandi });
        if (error) throw error;
      } else {
        if (sandi.length < 8) throw new Error("Kata sandi minimal 8 karakter.");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: sandi,
          options: { data: { nama: nama.trim() }, emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo("Akun superadmin dibuat. Buka email Anda, tekan tautan konfirmasi, lalu kembali ke sini untuk masuk.");
          setMode("masuk");
        }
      }
    } catch (err) {
      setGalat(pesanGalat(err));
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="halaman-masuk">
      <div className="atas">
        <Logo ukuran={84} />
        <div className="nama-app">si<span className="dian">dian</span>ri</div>
        <p>Sistem Informasi Data Induk, Absensi, Nilai dan Rapor Pendidikan<br /><strong style={{ color: "#fff" }}>{namaSekolah}</strong></p>
      </div>
      <form className="kartu menonjol" onSubmit={kirim}>
        {mode === "admin-pertama" ? (
          <>
            <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><ShieldCheck color="var(--biru)" /> Buat akun operator</h2>
            <Pesan>Aplikasi ini belum punya pengguna. Akun pertama otomatis menjadi <strong>superadmin</strong> (operator sekolah). Akun guru dibuat kemudian dari menu Pengaturan.</Pesan>
            <Isian label="Nama lengkap" value={nama} onChange={(e) => setNama(e.target.value)} required autoComplete="name" />
          </>
        ) : (
          <h2>Masuk</h2>
        )}
        {!daring && <Pesan jenis="peringatan">Tidak ada sinyal. Masuk pertama kali memerlukan internet.</Pesan>}
        {info && <Pesan jenis="berhasil">{info}</Pesan>}
        {galat && <Pesan jenis="salah">{galat}</Pesan>}
        {mode === "masuk" ? (
          <Isian label="Email atau username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
            value={email} onChange={(e) => setEmail(e.target.value)} required />
        ) : (
          <Isian label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        )}
        <label className="isian">
          <span>Kata sandi</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type={lihat ? "text" : "password"}
              autoComplete={mode === "masuk" ? "current-password" : "new-password"}
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
              required
              minLength={mode === "masuk" ? undefined : 8}
            />
            <button type="button" className="tombol-ikon" style={{ height: 52, width: 52 }} onClick={() => setLihat(!lihat)} aria-label={lihat ? "Sembunyikan sandi" : "Lihat sandi"}>
              {lihat ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        <button className="tombol utama penuh" disabled={proses}>
          <LogIn size={22} /> {proses ? "Sebentar…" : mode === "masuk" ? "Masuk" : "Buat akun dan lanjutkan"}
        </button>
        {mode === "masuk" && (
          <p className="redup kecil-teks" style={{ textAlign: "center" }}>
            Lupa kata sandi? Hubungi operator sekolah untuk dibuatkan sandi baru.
          </p>
        )}
      </form>
    </div>
  );
}
