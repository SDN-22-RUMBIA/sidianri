// Tur panduan: menyorot bagian layar satu per satu dan menjelaskan cara memakainya.
// Muncul otomatis sekali saat pertama masuk; bisa diulang dari Panduan/Akun dan dimatikan.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useSekolah } from "../lib/data";
import { ajakanPasangTerbuka } from "./PasangAplikasi";

type Langkah = { bagian: string; jalur?: string; sasaran?: string; judul: string; isi: string; opsional?: boolean };
type StatusTur = "selesai" | "mati" | null;

const KUNCI = "sidianri-tur";
export function bacaStatusTur(): StatusTur {
  try { return (localStorage.getItem(KUNCI) as StatusTur) ?? null; } catch { return null; }
}
export function aturStatusTur(s: StatusTur) {
  try { if (s) localStorage.setItem(KUNCI, s); else localStorage.removeItem(KUNCI); } catch { /* abaikan */ }
}

type Peran = { wali: boolean; isAdmin: boolean; isPimpinan: boolean; bina: boolean; p5: boolean; prestasi: boolean; surat: boolean };

/** Tur lengkap: berkeliling ke setiap menu yang boleh dipakai pengguna, sesuai perannya. */
function susunLangkah(o: Peran): Langkah[] {
  const L: Langkah[] = [];
  const tambah = (syarat: boolean, ...x: Langkah[]) => { if (syarat) L.push(...x); };
  const K = "[data-tur='kepala']";

  tambah(true,
    { bagian: "Beranda", jalur: "/", judul: "Selamat datang di SIDIANRI", isi: "Tur ini mengajak Anda berkeliling ke setiap menu yang bisa Anda pakai, sekitar 3–5 menit. Tekan Lanjut, gunakan “Lewati bagian” untuk melompat, atau Tutup kapan saja. Tur bisa diulang dari Panduan atau Akun." },
    { bagian: "Beranda", jalur: "/", sasaran: "[data-tur='cari']", judul: "Cari apa saja", isi: "Ketik nama menu atau nama murid di sini untuk langsung membukanya." },
    { bagian: "Beranda", jalur: "/", sasaran: "[data-tur='pengingat']", opsional: true, judul: "Pengingat", isi: "Hal yang perlu dikerjakan hari ini muncul di sini: kehadiran, jurnal, izin yang menunggu, pembagian rapor, dan agenda dekat. Ketuk untuk langsung membukanya." },
    { bagian: "Beranda", jalur: "/", sasaran: "[data-tur='menu']", judul: "Menu utama", isi: "Menu tampil 12 per halaman (3 baris). Setiap menu punya gambar yang berbeda." },
    { bagian: "Beranda", jalur: "/", sasaran: ".geser-titik", opsional: true, judul: "Geser untuk menu lainnya", isi: "Geser menu ke kiri untuk membuka halaman menu berikutnya. Titik di bawah menunjukkan halaman yang sedang dibuka; titik juga bisa diketuk. Di tablet atau laptop semua menu langsung tampil." },
    { bagian: "Beranda", jalur: "/", sasaran: "[data-tur='sinkron']", judul: "Tanda tersinkron", isi: "Hijau berarti semua data sudah terkirim. Oranye berarti ada data yang menunggu sinyal; aplikasi mengirimnya sendiri." },
  );

  // ── Absensi ──
  tambah(true, { bagian: "Absensi", jalur: "/", sasaran: "[data-tur='nav-absensi']", judul: "Absensi harian", isi: "Di HP, tombol bulat di tengah membuka absensi kelas. Di laptop, buka kelompok Kegiatan harian di menu samping. Isi setiap pagi pada hari efektif." });
  tambah(o.wali,
    { bagian: "Absensi", jalur: "/absensi", sasaran: "[data-tur='absen-murid']", opsional: true, judul: "Tandai yang tidak hadir", isi: "Semua murid otomatis Hadir. Ketuk Sakit, Izin, atau Alpa hanya untuk murid yang tidak masuk." },
    { bagian: "Absensi", jalur: "/absensi", sasaran: "[data-tur='absen-simpan']", opsional: true, judul: "Simpan absensi", isi: "Tekan Simpan. Tanpa sinyal pun data tersimpan di HP dan terkirim sendiri setelah tersambung." },
  );
  tambah(true, { bagian: "Absensi", jalur: "/absensi", sasaran: "[data-tur='tab-absensi']", opsional: true, judul: "Rekap dan guru pengganti", isi: "Tab Rekap: pilih bulanan, pekanan, triwulan, semester, atau rentang tanggal, lalu unduh Excel. Tab Guru pengganti: tunjuk guru yang menggantikan saat wali kelas berhalangan." });

  // ── Jurnal & kehadiran guru ──
  tambah(true,
    { bagian: "Jurnal", jalur: "/jurnal", sasaran: K, judul: "Jurnal mengajar", isi: "Setiap selesai mengajar, catat kelas, jam, mapel, TP/materi, dan kegiatan. Kendala boleh ditulis singkat." },
    { bagian: "Jurnal", jalur: "/jurnal", sasaran: "[data-tur='tab-jurnal']", opsional: true, judul: "Rekap jurnal", isi: "Rekap saya menampilkan jurnal Anda per bulan, pekan, triwulan, semester, atau rentang tanggal, dan bisa diunduh Excel." },
    { bagian: "Kehadiran guru", jalur: "/kehadiran-guru", sasaran: "[data-tur='hadir-guru']", opsional: true, judul: "Kehadiran guru", isi: "Tekan Saya hadir hari ini saat tiba di sekolah. Berhalangan? Ajukan izin, sakit, dinas luar, atau cuti; kepala sekolah yang menyetujui." },
  );
  tambah(o.isPimpinan, { bagian: "Kehadiran guru", jalur: "/kehadiran-guru", sasaran: K, judul: "Kehadiran semua guru", isi: "Kepala sekolah/operator mengisi kehadiran semua guru (H, S, I, DL, C, A), menyetujui ajuan izin, dan mengunduh rekap dari tab Rekap." });
  tambah(true, { bagian: "Kalender", jalur: "/kalender", sasaran: ".kalender-kisi", opsional: true, judul: "Kalender akademik", isi: "Tanggal merah = libur (tidak dihitung hari efektif). Titik berwarna = agenda: ujian, rapat, pembagian rapor. Ketuk tanggal untuk melihat rinciannya." + (o.isPimpinan ? " Tekan Tambah untuk mencatat libur atau agenda." : "") });

  // ── Nilai ──
  tambah(true,
    { bagian: "Nilai", jalur: "/nilai", sasaran: K, judul: "Nilai", isi: "Pilih kelas dan mata pelajaran di atas. Mapel bertanda bulatan merah berarti masih ada nilai yang kosong." },
    { bagian: "Nilai", jalur: "/nilai", sasaran: "[data-tur='leger']", opsional: true, judul: "Leger Excel", isi: "Unduh leger semua mapel, isi atau tempel nilai dari tabel Anda, lalu unggah kembali. Bisa juga mengunggah banyak file Excel per mapel sekaligus." },
    { bagian: "Nilai", jalur: "/nilai", sasaran: "[data-tur='tab-nilai']", opsional: true, judul: "Langkah mengisi nilai", isi: "Daftar TP → Input nilai (per TP dan komponen) → Centang TP yang tercapai. Nilai akhir dan deskripsi tersusun otomatis di tab Nilai akhir. Remedi untuk nilai di bawah KKTP. Pilih Dengan nama atau Tanpa nama untuk sebutan murid di deskripsi." },
  );

  // ── Rapor & cetak ──
  tambah(o.wali || o.isAdmin,
    { bagian: "Rapor", jalur: "/rapor", sasaran: "[data-tur='tab-rapor']", opsional: true, judul: "Rapor wali kelas", isi: "Isi berurutan: Kehadiran, Ekskul, Kokurikuler, Catatan wali (ada draf otomatis), lalu Ajukan & cetak. Setelah kepala sekolah menyetujui, rapor terkunci." },
    { bagian: "Rapor", jalur: "/rapor", sasaran: K, judul: "Rapor untuk orang tua", isi: "Di Ajukan & cetak, setelah rapor disetujui, buat tautan rapor untuk orang tua: kirim lewat WhatsApp atau cetak kartu QR. Tautan berlaku 60 hari dan bisa dicabut." },
  );
  tambah(true,
    { bagian: "Cetak", jalur: "/cetak", sasaran: K, judul: "Cetak dokumen", isi: "Pilih kelas dan jenis dokumen: rapor, leger, daftar hadir, buku induk, dan lainnya. Pilih kertas F4/A4 dan orientasi, lalu Cetak atau simpan sebagai PDF." },
    { bagian: "Cetak", jalur: "/cetak", sasaran: "[data-tur='bagian-cetak']", opsional: true, judul: "Bagian rapor", isi: "Pilih bagian yang dicetak: sampul, identitas, hasil belajar, grafik. Watermark logo bisa dinyalakan, diatur kepekatan dan ukurannya." },
  );

  // ── Murid & pendukung ──
  tambah(true, { bagian: "Murid", jalur: "/kelas", sasaran: K, judul: "Data murid", isi: "Lihat daftar murid per kelas dan buka profil lengkap: identitas, orang tua, kehadiran, nilai, catatan, dan prestasi." });
  tambah(o.wali || o.isPimpinan, { bagian: "Murid", jalur: "/sikap", sasaran: K, judul: "Sikap", isi: "Catat sikap yang menonjol atau perlu dibina. Catatan ini membantu menyusun catatan wali kelas." });
  tambah(true,
    { bagian: "Murid", jalur: "/catatan", sasaran: K, judul: "Catatan murid", isi: "Tulis catatan anekdot singkat tentang murid kapan saja. Wali kelas ikut membacanya." },
    { bagian: "Murid", jalur: "/grafik", sasaran: K, judul: "Grafik capaian", isi: "Lihat rata-rata kelas per mapel dan per TP untuk mengetahui materi yang perlu diulang." },
  );
  tambah(o.prestasi, { bagian: "Murid", jalur: "/prestasi", sasaran: K, judul: "Prestasi dan sertifikat", isi: "Catat lomba dan juara murid, terbitkan sertifikat bernomor dengan QR, dan unduh Excel." });
  tambah(o.bina, { bagian: "Murid", jalur: "/pembinaan", sasaran: K, judul: "Pembinaan", isi: "Catat pembinaan murid asuh dan kunjungan rumah. Catatan pembinaan bersifat rahasia dan tidak dikirim lewat WhatsApp." });
  tambah(o.p5, { bagian: "Murid", jalur: "/p5", sasaran: K, judul: "Rapor P5", isi: "Nilai projek profil pelajar Pancasila per dimensi dan cetak rapornya." });
  tambah(o.wali || o.isPimpinan, { bagian: "Murid", jalur: "/bantuan", sasaran: K, judul: "Bantuan murid (PIP)", isi: "Daftar murid penerima PIP/KIP dan bantuan lain. Diisi kepala sekolah/operator; wali kelas melihat murid kelasnya." });
  tambah(o.surat && (o.wali || o.isPimpinan), { bagian: "Persuratan", jalur: "/surat", sasaran: K, judul: "Persuratan", isi: "Buat surat keterangan aktif, pindah, rekomendasi, dan lainnya dengan nomor surat otomatis, lalu cetak." });
  tambah(true, { bagian: "Rapat", jalur: "/rapat", sasaran: K, judul: "Notulen rapat", isi: "Catat jalannya rapat, keputusan, dan guru yang hadir, lalu cetak notulen beserta daftar hadir bertanda tangan." });

  // ── Pimpinan & admin ──
  tambah(o.isPimpinan,
    { bagian: "Kepala sekolah", jalur: "/pantauan", sasaran: K, judul: "Pantauan", isi: "Kelengkapan nilai dan rapor tiap kelas, rapor yang menunggu persetujuan, permintaan buka kunci, murid yang perlu perhatian, dan jurnal tiap guru. Tanda tangan digital dinyalakan di sini." },
    { bagian: "Kepala sekolah", jalur: "/statistik", sasaran: K, judul: "Statistik sekolah", isi: "Keadaan murid dan guru (L/P, agama, usia, status, pendidikan) untuk laporan. Bisa dicetak atau diunduh Excel." },
    { bagian: "Kepala sekolah", jalur: "/pengumuman", sasaran: K, judul: "Pengumuman", isi: "Kirim pengumuman ke semua guru; tampil di Beranda." },
  );
  tambah(o.isAdmin, { bagian: "Admin", jalur: "/pengaturan", sasaran: K, judul: "Pengaturan", isi: "Profil sekolah (kop, logo, kertas, margin, tulisan kelas, setelan rapor), tahun ajaran, rombel, akun guru dan pendaftaran baru, mapel, impor Dapodik dan PTK, cadangan Drive, serta log aktivitas." });

  // ── Penutup ──
  tambah(true,
    { bagian: "Penutup", jalur: "/periode", sasaran: K, judul: "Ganti periode", isi: "Buka semester atau tahun lalu (arsip). Pita kuning menandai mode arsip; kembali ke periode aktif dari menu ini." },
    { bagian: "Penutup", jalur: "/", sasaran: "[data-tur='nav-akun']", judul: "Akun Anda", isi: "Ubah data diri dan data kepegawaian, ganti kata sandi, kirim saran atau laporan masalah, dan atur tur ini." },
    { bagian: "Penutup", jalur: "/", sasaran: "[data-tur='bantuan']", judul: "Butuh bantuan?", isi: "Tombol ini membuka Panduan bergambar. Tur ini bisa diulang dari sana. Selamat bekerja!" },
  );
  return L;
}

type Konteks = { mulai: () => void };
const TurCtx = createContext<Konteks>({ mulai: () => undefined });
export const useTur = () => useContext(TurCtx);

export function PenyediaTur({ children }: { children: ReactNode }) {
  const { isAdmin, isPimpinan, akses, profil } = useAuth();
  const sekolah = useSekolah();
  const wali = (akses?.rombel_wali?.length ?? 0) > 0;
  const modul = sekolah.data?.modul;
  const p5 = modul?.p5 !== false && (isAdmin || wali || (profil?.izin ?? []).includes("koordinator_p5"));
  const bina = isPimpinan || wali || (akses?.jumlah_asuh ?? 0) > 0;
  const prestasi = modul?.sertifikat !== false;
  const surat = modul?.surat !== false;
  const langkah = useMemo(() => susunLangkah({ wali, isAdmin, isPimpinan, bina, p5, prestasi, surat }), [wali, isAdmin, isPimpinan, bina, p5, prestasi, surat]);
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
  const arah = useRef(1);
  const pindah = (n: number) => { arah.current = n < ke ? -1 : 1; setKe(n); };
  const bagianBerikut = langkah.findIndex((x, i) => i > ke && x.bagian !== l.bagian);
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
      } else if (n > 30) {
        window.clearInterval(t);
        // bagian yang tidak ada di layar ini (mis. belum ada kelas) dilewati otomatis
        if (l.opsional) setKe(arah.current < 0 ? Math.max(0, ke - 1) : Math.min(langkah.length - 1, ke + 1));
        else setSiap(true);
      }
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
          <span className="kecil-teks redup" style={{ flex: 1 }}><strong style={{ color: "var(--biru)" }}>{l.bagian}</strong> · {ke + 1} dari {langkah.length}</span>
          <button className="tombol-ikon" style={{ width: 36, height: 36, minHeight: 36 }} onClick={() => tutup()} aria-label="Tutup tur"><X size={20} /></button>
        </div>
        <h3 style={{ margin: 0, fontSize: 18 }}>{l.judul}</h3>
        <p style={{ margin: 0 }}>{l.isi}</p>
        <div aria-hidden style={{ height: 6, borderRadius: 3, background: "var(--garis, #e3e9f2)", overflow: "hidden" }}>
          <div style={{ width: `${((ke + 1) / langkah.length) * 100}%`, height: "100%", background: "var(--biru)", transition: "width .25s" }} />
        </div>
        {bagianBerikut > 0 && <button className="tombol tipis" style={{ alignSelf: "flex-start", minHeight: 36, padding: 0 }} onClick={() => pindah(bagianBerikut)}>Lewati bagian {l.bagian} →</button>}
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" checked={jangan} onChange={(e) => setJangan(e.target.checked)} style={{ width: 18, height: 18 }} />
          Jangan tampilkan tur ini lagi
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {ke > 0 ? <button className="tombol kedua" style={{ minHeight: 44 }} onClick={() => pindah(ke - 1)}><ArrowLeft size={18} /> Kembali</button>
            : <button className="tombol kedua" style={{ minHeight: 44 }} onClick={() => tutup()}>Lewati</button>}
          <button className="tombol utama" style={{ flex: 1, minHeight: 44 }} onClick={() => (akhir ? tutup(true) : pindah(ke + 1))}>
            {akhir ? <><Check size={18} /> Selesai</> : <>Lanjut <ArrowRight size={18} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
