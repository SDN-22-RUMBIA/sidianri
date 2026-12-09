import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, KeyRound, LogIn, Send, ShieldCheck, UserPlus } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { Logo } from "../components/Logo";
import { Isian, Pesan, useDaring } from "../components/ui";

type Mode = "masuk" | "admin-pertama" | "daftar" | "lupa";

/** Panggil fungsi publik akun-publik (daftar, lupa sandi); pesan galat dari server diteruskan apa adanya. */
async function akunPublik<T = { ok: boolean; pesan?: string }>(isi: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("akun-publik", { body: isi });
  if (error) {
    let pesan = error.message;
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) pesan = j.error;
    } catch { /* abaikan */ }
    throw new Error(pesan);
  }
  return data as T;
}

const PERAN_DAFTAR = [
  { nilai: "wali_kelas", label: "Wali kelas" },
  { nilai: "guru_mapel", label: "Guru mapel" },
];

function FormDaftar({ kembali }: { kembali: () => void }) {
  const [d, setD] = useState({ nama: "", nip: "", email: "", username: "", no_wa: "", keterangan: "", situs: "" });
  const [peran, setPeran] = useState<string[]>(["wali_kelas"]);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState("");
  const [terkirim, setTerkirim] = useState(false);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat("");
    if (!peran.length) return setGalat("Pilih peran Anda di sekolah.");
    setProses(true);
    try {
      await akunPublik({ aksi: "daftar", ...d, peran_diminta: peran });
      setTerkirim(true);
    } catch (err) {
      setGalat(pesanGalat(err));
    } finally {
      setProses(false);
    }
  }

  if (terkirim) {
    return (
      <div className="kartu menonjol">
        <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><Send color="var(--hijau-teks)" /> Pendaftaran terkirim</h2>
        <Pesan jenis="berhasil">
          Terima kasih, {d.nama.split(",")[0]}. Admin sekolah akan memeriksa pendaftaran Anda. Setelah disetujui, data masuk dan kata sandi sementara dikirim ke WhatsApp <strong>{d.no_wa}</strong>.
        </Pesan>
        <button className="tombol kedua penuh" onClick={kembali}><ArrowLeft size={20} /> Kembali ke halaman masuk</button>
      </div>
    );
  }

  return (
    <form className="kartu menonjol" onSubmit={kirim}>
      <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><UserPlus color="var(--biru)" /> Daftar akun guru</h2>
      <p className="redup kecil-teks" style={{ margin: 0 }}>Isi data Anda. Akun aktif setelah disetujui admin sekolah; kabar persetujuan dikirim lewat WhatsApp.</p>
      {galat && <Pesan jenis="salah">{galat}</Pesan>}
      <Isian label="Nama lengkap dan gelar" value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} required autoComplete="name" placeholder="Contoh: Hasnah, S.Pd." />
      <Isian label="Email" type="email" inputMode="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} required autoComplete="email" bantuan="Disarankan email belajar.id. Dipakai bila lupa kata sandi." />
      <Isian label="Nomor WhatsApp" type="tel" inputMode="tel" value={d.no_wa} onChange={(e) => setD({ ...d, no_wa: e.target.value })} required placeholder="08…" bantuan="Untuk menerima kabar akun aktif" />
      <Isian label="Username (opsional)" autoCapitalize="none" autoCorrect="off" value={d.username}
        onChange={(e) => setD({ ...d, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, "") })} bantuan="Huruf kecil, angka, titik. Untuk masuk tanpa email." />
      <Isian label="NIP (opsional)" inputMode="numeric" value={d.nip} onChange={(e) => setD({ ...d, nip: e.target.value })} />
      <div className="isian">
        <span>Peran di sekolah</span>
        <div className="pilih-chip">
          {PERAN_DAFTAR.map((p) => (
            <button type="button" key={p.nilai} className={"chip" + (peran.includes(p.nilai) ? " terpilih" : "")}
              onClick={() => setPeran(peran.includes(p.nilai) ? peran.filter((x) => x !== p.nilai) : [...peran, p.nilai])}>{p.label}</button>
          ))}
        </div>
      </div>
      <label className="isian">
        <span>Keterangan (opsional)</span>
        <textarea value={d.keterangan} maxLength={300} style={{ minHeight: 64 }} onChange={(e) => setD({ ...d, keterangan: e.target.value })} placeholder="Contoh: wali kelas 4, juga mengajar PJOK kelas 4–6" />
      </label>
      {/* jebakan robot: tidak terlihat oleh manusia */}
      <input type="text" name="situs" tabIndex={-1} autoComplete="off" value={d.situs} onChange={(e) => setD({ ...d, situs: e.target.value })}
        style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} aria-hidden="true" />
      <button className="tombol utama penuh" disabled={proses}><Send size={20} /> {proses ? "Mengirim…" : "Kirim pendaftaran"}</button>
      <button type="button" className="tombol tipis penuh" onClick={kembali}><ArrowLeft size={18} /> Sudah punya akun? Masuk</button>
    </form>
  );
}

function FormLupa({ kembali }: { kembali: () => void }) {
  const [identitas, setIdentitas] = useState("");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState("");
  const [terkirim, setTerkirim] = useState(false);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat("");
    setProses(true);
    try {
      await akunPublik({ aksi: "lupa_sandi", identitas: identitas.trim() });
      setTerkirim(true);
    } catch (err) {
      setGalat(pesanGalat(err));
    } finally {
      setProses(false);
    }
  }

  return (
    <form className="kartu menonjol" onSubmit={kirim}>
      <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><KeyRound color="var(--biru)" /> Lupa kata sandi</h2>
      {terkirim ? (
        <Pesan jenis="berhasil">
          Bila akun dengan data itu terdaftar dan aktif, tautan untuk membuat kata sandi baru sudah dikirim ke emailnya. Periksa kotak masuk (juga folder Spam). Tautan berlaku 1 jam.
        </Pesan>
      ) : (
        <>
          <p className="redup kecil-teks" style={{ margin: 0 }}>Ketik email atau username Anda. Kami kirim tautan untuk membuat kata sandi baru ke email akun.</p>
          {galat && <Pesan jenis="salah">{galat}</Pesan>}
          <Isian label="Email atau username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
            value={identitas} onChange={(e) => setIdentitas(e.target.value)} required />
          <button className="tombol utama penuh" disabled={proses || identitas.trim().length < 3}><Send size={20} /> {proses ? "Mengirim…" : "Kirim tautan ke email"}</button>
        </>
      )}
      <button type="button" className="tombol tipis penuh" onClick={kembali}><ArrowLeft size={18} /> Kembali ke halaman masuk</button>
    </form>
  );
}

export default function Masuk() {
  const daring = useDaring();
  const [mode, setMode] = useState<Mode>(() => (new URLSearchParams(location.search).get("lupa") ? "lupa" : "masuk"));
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
          setInfo("Akun admin dibuat. Buka email Anda, tekan tautan konfirmasi, lalu kembali ke sini untuk masuk.");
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
      {mode === "daftar" ? <FormDaftar kembali={() => setMode("masuk")} /> : mode === "lupa" ? <FormLupa kembali={() => setMode("masuk")} /> : (
        <form className="kartu menonjol" onSubmit={kirim}>
          {mode === "admin-pertama" ? (
            <>
              <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><ShieldCheck color="var(--biru)" /> Buat akun operator</h2>
              <Pesan>Aplikasi ini belum punya pengguna. Akun pertama otomatis menjadi <strong>admin</strong> (operator sekolah). Akun guru dibuat kemudian dari menu Pengaturan.</Pesan>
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
            <>
              <button type="button" className="tombol tipis penuh" onClick={() => { setGalat(""); setMode("lupa"); }}><KeyRound size={18} /> Lupa kata sandi?</button>
              <div style={{ borderTop: "1px solid var(--garis)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
                <span className="redup kecil-teks">Guru baru dan belum punya akun?</span>
                <button type="button" className="tombol kedua penuh" onClick={() => { setGalat(""); setMode("daftar"); }}><UserPlus size={20} /> Daftar akun guru</button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
