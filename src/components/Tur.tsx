// Tur panduan: menyorot bagian layar satu per satu dan menjelaskan cara memakainya.
// Muncul otomatis sekali saat pertama masuk; bisa diulang dari Panduan/Akun dan dimatikan.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { ajakanPasangTerbuka } from "./PasangAplikasi";

type Langkah = { jalur?: string; sasaran?: string; judul: string; isi: string };
type StatusTur = "selesai" | "mati" | null;

const KUNCI = "sidianri-tur";
export function bacaStatusTur(): StatusTur {
  try { return (localStorage.getItem(KUNCI) as StatusTur) ?? null; } catch { return null; }
}
export function aturStatusTur(s: StatusTur) {
  try { if (s) localStorage.setItem(KUNCI, s); else localStorage.removeItem(KUNCI); } catch { /* abaikan */ }
}

function susunLangkah(o: { wali: boolean; isAdmin: boolean; isPimpinan: boolean }): Langkah[] {
  const L: Langkah[] = [
    { jalur: "/", judul: "Selamat datang di SIDIANRI", isi: "Tur singkat ini menunjukkan bagian-bagian penting aplikasi, kira-kira satu menit. Tekan Lanjut untuk mulai, atau Lewati bila sudah paham." },
    { jalur: "/", sasaran: "[data-tur='cari']", judul: "Cari apa saja", isi: "Ketik nama menu atau nama murid di sini untuk langsung membukanya." },
    { jalur: "/", sasaran: "[data-tur='menu']", judul: "Menu utama", isi: "Semua fitur yang boleh Anda pakai ada di sini: absensi, jurnal, nilai, rapor, cetak, dan lainnya." },
    { jalur: "/", sasaran: "[data-tur='nav-absensi']", judul: "Absensi harian", isi: "Tombol tengah ini membuka absensi kelas. Isi setiap pagi." },
  ];
  if (o.wali) {
    L.push(
      { jalur: "/absensi", sasaran: "[data-tur='absen-murid']", judul: "Tandai yang tidak hadir", isi: "Semua murid otomatis Hadir. Cukup ketuk Sakit, Izin, atau Alpa untuk murid yang tidak masuk." },
      { jalur: "/absensi", sasaran: "[data-tur='absen-simpan']", judul: "Simpan absensi", isi: "Tekan Simpan. Tanpa sinyal pun data tersimpan di HP dan terkirim sendiri setelah tersambung." },
    );
  }
  L.push(
    { jalur: "/", sasaran: "[data-tur='nav-jurnal']", judul: "Jurnal mengajar", isi: "Catat materi dan TP setiap selesai mengajar. Isinya dipakai untuk rekap dan rapor." },
    { jalur: "/", sasaran: "[data-tur='nav-nilai']", judul: "Nilai", isi: "Isi nilai per TP dan centang capaian. Nilai akhir dihitung otomatis." },
  );
  if (o.isPimpinan && !o.isAdmin) L.push({ jalur: "/", sasaran: "[data-tur='menu']", judul: "Pantauan kepala sekolah", isi: "Menu Pantauan menampilkan kelengkapan tiap kelas, murid yang perlu perhatian, dan permintaan buka kunci." });
  if (o.isAdmin) L.push({ jalur: "/", sasaran: "[data-tur='menu']", judul: "Pengaturan untuk admin", isi: "Menu Pengaturan berisi data sekolah, akun guru, pendaftaran guru baru, rombel, impor Dapodik, dan cadangan Drive." });
  L.push(
    { jalur: "/", sasaran: "[data-tur='sinkron']", judul: "Tanda tersinkron", isi: "Hijau berarti semua data sudah terkirim. Bila oranye, ada data yang menunggu sinyal." },
    { jalur: "/", sasaran: "[data-tur='nav-akun']", judul: "Akun Anda", isi: "Ubah data diri, ganti kata sandi, kirim saran atau laporan masalah, dan atur tur ini." },
    { jalur: "/", sasaran: "[data-tur='bantuan']", judul: "Butuh bantuan?", isi: "Tombol ini membuka Panduan bergambar. Tur ini juga bisa diulang dari sana. Selamat bekerja!" },
  );
  return L;
}

type Konteks = { mulai: () => void };
const TurCtx = createContext<Konteks>({ mulai: () => undefined });
export const useTur = () => useContext(TurCtx);

export function PenyediaTur({ children }: { children: ReactNode }) {
  const { isAdmin, isPimpinan, akses } = useAuth();
  const wali = (akses?.rombel_wali?.length ?? 0) > 0;
  const langkah = useMemo(() => susunLangkah({ wali, isAdmin, isPimpinan }), [wali, isAdmin, isPimpinan]);
  const [ke, setKe] = useState<number | null>(null);
  const mulai = useCallback(() => setKe(0), []);
  const lokasi = useLocation();

  // mulai otomatis sekali: di Beranda, setelah ajakan pasang dan jendela lain tertutup
  useEffect(() => {
    if (bacaStatusTur() || lokasi.pathname !== "/") return;
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      if (n > 120) return window.clearInterval(t);
      if (n < 3 || ajakanPasangTerbuka() || document.querySelector(".latar-lembar")) return;
      window.clearInterval(t);
      setKe((k) => k ?? 0);
    }, 500);
    return () => window.clearInterval(t);
  }, [lokasi.pathname]);

  return (
    <TurCtx.Provider value={{ mulai }}>
      {children}
      {ke !== null && <LapisTur langkah={langkah} ke={ke} setKe={setKe} />}
    </TurCtx.Provider>
  );
}

type Kotak = { x: number; y: number; w: number; h: number } | null;

function LapisTur({ langkah, ke, setKe }: { langkah: Langkah[]; ke: number; setKe: (n: number | null) => void }) {
  const nav = useNavigate();
  const lokasi = useLocation();
  const l = langkah[ke];
  const [kotak, setKotak] = useState<Kotak>(null);
  const [siap, setSiap] = useState(false);
  const [jangan, setJangan] = useState(false);
  const kartu = useRef<HTMLDivElement>(null);
  const [tinggiKartu, setTinggiKartu] = useState(200);

  // pindah halaman bila perlu, lalu tunggu bagian yang disorot muncul
  useEffect(() => {
    setSiap(false);
    setKotak(null);
    const jalurKini = lokasi.pathname + lokasi.search;
    if (l.jalur && jalurKini !== l.jalur && lokasi.pathname !== l.jalur) { nav(l.jalur); return; }
    if (!l.sasaran) { setSiap(true); return; }
    let n = 0;
    const t = window.setInterval(() => {
      const el = Array.from(document.querySelectorAll<HTMLElement>(l.sasaran!)).find((e) => e.offsetParent !== null || e.getClientRects().length);
      n++;
      if (el) {
        window.clearInterval(t);
        el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
        window.setTimeout(() => { ukur(el); setSiap(true); }, 120);
      } else if (n > 30) { window.clearInterval(t); setSiap(true); }
    }, 100);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ke, lokasi.pathname]);

  const ukur = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setKotak({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
  };
  useEffect(() => {
    if (!l.sasaran) return;
    const ulang = () => { const el = document.querySelector<HTMLElement>(l.sasaran!); if (el) ukur(el); };
    window.addEventListener("resize", ulang);
    window.addEventListener("scroll", ulang, true);
    return () => { window.removeEventListener("resize", ulang); window.removeEventListener("scroll", ulang, true); };
  }, [l.sasaran]);
  useLayoutEffect(() => { if (kartu.current) setTinggiKartu(kartu.current.offsetHeight); }, [ke, siap]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") tutup(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });

  const tutup = (selesai = false) => {
    aturStatusTur(jangan ? "mati" : selesai ? "selesai" : bacaStatusTur() ?? "selesai");
    setKe(null);
  };
  const akhir = ke === langkah.length - 1;

  // posisi kartu: di bawah sorotan bila muat, kalau tidak di atasnya; tanpa sorotan di tengah
  const lebarLayar = window.innerWidth, tinggiLayar = window.innerHeight;
  const lebarKartu = Math.min(360, lebarLayar - 24);
  let gaya: React.CSSProperties;
  if (kotak) {
    const kiri = Math.max(12, Math.min(kotak.x + kotak.w / 2 - lebarKartu / 2, lebarLayar - lebarKartu - 12));
    const bawah = kotak.y + kotak.h + 12;
    const atas = bawah + tinggiKartu > tinggiLayar - 8 ? Math.max(8, kotak.y - tinggiKartu - 12) : bawah;
    gaya = { left: kiri, top: atas, width: lebarKartu };
  } else {
    gaya = { left: (lebarLayar - lebarKartu) / 2, top: Math.max(16, (tinggiLayar - tinggiKartu) / 2), width: lebarKartu };
  }

  return (
    <div className="tur" role="dialog" aria-modal="true" aria-label={`Tur panduan: ${l.judul}`}>
      {kotak ? <div className="tur-sorot" style={{ left: kotak.x, top: kotak.y, width: kotak.w, height: kotak.h }} /> : <div className="tur-gelap" />}
      <div ref={kartu} className="tur-kartu" style={{ ...gaya, visibility: siap ? "visible" : "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="kecil-teks redup" style={{ flex: 1 }}>Langkah {ke + 1} dari {langkah.length}</span>
          <button className="tombol-ikon" style={{ width: 36, height: 36, minHeight: 36 }} onClick={() => tutup()} aria-label="Tutup tur"><X size={20} /></button>
        </div>
        <h3 style={{ margin: 0, fontSize: 18 }}>{l.judul}</h3>
        <p style={{ margin: 0 }}>{l.isi}</p>
        <div className="tur-titik" aria-hidden>{langkah.map((_, i) => <span key={i} className={i === ke ? "aktif" : ""} />)}</div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" checked={jangan} onChange={(e) => setJangan(e.target.checked)} style={{ width: 18, height: 18 }} />
          Jangan tampilkan tur ini lagi
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {ke > 0 ? <button className="tombol kedua" style={{ minHeight: 44 }} onClick={() => setKe(ke - 1)}><ArrowLeft size={18} /> Kembali</button>
            : <button className="tombol kedua" style={{ minHeight: 44 }} onClick={() => tutup()}>Lewati</button>}
          <button className="tombol utama" style={{ flex: 1, minHeight: 44 }} onClick={() => (akhir ? tutup(true) : setKe(ke + 1))}>
            {akhir ? <><Check size={18} /> Selesai</> : <>Lanjut <ArrowRight size={18} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
