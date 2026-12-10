import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type InputHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Award, BarChart3, CalendarCheck2, Camera, Check, CheckCircle2, CheckSquare, ChevronLeft, ChevronRight, Gavel, HandCoins, HeartPulse, History, Info, LayoutList, ListChecks, Loader2, MapPin, MoreHorizontal, NotebookPen, PencilLine, Plus, Printer, RotateCcw, School, Search, Sparkles, Trash2, Trophy, User, UserCheck, UserPlus, Users, X, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { kirimAntrean, useAntrean } from "../lib/antrean";

/* ── Kepala halaman dengan tombol Kembali ───────────── */
export function KepalaHalaman({ judul, sub, kembali = "/", aksi }: { judul: string; sub?: string; kembali?: string | false; aksi?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="kepala" data-tur="kepala">
      {kembali !== false && (
        <button className="tombol-ikon" aria-label="Kembali" onClick={() => (window.history.length > 1 ? nav(-1) : nav(kembali))}>
          <ChevronLeft size={26} />
        </button>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1>{judul}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {aksi}
    </header>
  );
}

/* ── Isian berlabel ─────────────────────────────────── */
type IsianProps = InputHTMLAttributes<HTMLInputElement> & { label: string; bantuan?: string; salah?: string };
export function Isian({ label, bantuan, salah, ...rest }: IsianProps) {
  return (
    <label className={"isian" + (salah ? " salah" : "")}>
      <span>{label}</span>
      <input {...rest} />
      {salah ? <small style={{ color: "var(--merah)" }}>{salah}</small> : bantuan && <small>{bantuan}</small>}
    </label>
  );
}

export function Pilihan({
  label, nilai, ubah, pilihan, kosong, bantuan,
}: {
  label: string;
  nilai: string | number | null | undefined;
  ubah: (v: string) => void;
  pilihan: { nilai: string | number; label: string }[];
  kosong?: string;
  bantuan?: string;
}) {
  return (
    <label className="isian">
      <span>{label}</span>
      <select value={nilai ?? ""} onChange={(e) => ubah(e.target.value)}>
        {kosong !== undefined && <option value="">{kosong}</option>}
        {pilihan.map((p) => (
          <option key={p.nilai} value={p.nilai}>{p.label}</option>
        ))}
      </select>
      {bantuan && <small>{bantuan}</small>}
    </label>
  );
}

export function Cari({ nilai, ubah, placeholder = "Cari nama…" }: { nilai: string; ubah: (v: string) => void; placeholder?: string }) {
  return (
    <div className="cari">
      <Search size={20} />
      <input type="search" value={nilai} onChange={(e) => ubah(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

/* ── Baris menu besar ───────────────────────────────── */
export function BarisMenu({
  ke, onClick, ikon: Ikon, warna, latar, judul, ket, kanan,
}: {
  ke?: string; onClick?: () => void; ikon: LucideIcon; warna: string; latar: string; judul: string; ket?: string; kanan?: ReactNode;
}) {
  const isi = (
    <>
      <span className="ikon" style={{ background: latar }}><Ikon size={24} color={warna} /></span>
      <span className="teks">
        <span className="judul">{judul}</span>
        {ket && <span className="ket">{ket}</span>}
      </span>
      {kanan ?? <ChevronRight size={22} color="var(--teks-2)" />}
    </>
  );
  return ke ? <Link className="baris-menu" to={ke}>{isi}</Link> : <button className="baris-menu" onClick={onClick}>{isi}</button>;
}

/* ── Ikon untuk tab/sub-menu, ditebak dari labelnya ── */
const IKON_LABEL: [RegExp, LucideIcon][] = [
  [/kehadiran|absensi|hadir/i, CalendarCheck2], [/ekskul|ekstrakurikuler/i, Trophy], [/kokurikuler|projek|p5/i, Sparkles],
  [/catatan/i, NotebookPen], [/ajukan|cetak/i, Printer], [/keputusan|kenaikan/i, Gavel], [/nilai akhir/i, Award], [/daftar tp/i, ListChecks],
  [/input/i, PencilLine], [/centang/i, CheckSquare], [/remedi/i, RotateCcw], [/^isi/i, PencilLine], [/rekap/i, BarChart3],
  [/semua guru/i, Users], [/saya/i, UserCheck], [/pengganti/i, UserPlus], [/pribadi|identitas|diri/i, User], [/orang tua|ayah|ibu|wali/i, Users],
  [/alamat|tempat tinggal/i, MapPin], [/sekolah|pendidikan/i, School], [/kesehatan|jasmani/i, HeartPulse], [/riwayat/i, History],
  [/buat|tambah|kirim/i, Plus], [/semua/i, LayoutList], [/foto/i, Camera], [/bantuan|pip/i, HandCoins], [/lain/i, MoreHorizontal],
];
export function IkonLabel({ teks, ukuran = 16 }: { teks: string; ukuran?: number }) {
  const I = IKON_LABEL.find(([r]) => r.test(teks))?.[1];
  return I ? <I size={ukuran} style={{ verticalAlign: -3, marginRight: 5, flex: "none" }} /> : null;
}

/* ── Kartu angka ringkas berwarna ───────────────── */
export type WarnaStat = "biru" | "hijau" | "oranye" | "ungu" | "merah" | "teal" | "emas" | "pink";
export function UbinStat({ ikon: Ikon, nilai, label, warna = "biru", kecil }: { ikon: LucideIcon; nilai: ReactNode; label: ReactNode; warna?: WarnaStat; kecil?: boolean }) {
  return (
    <div className={"ubin-stat warna-" + warna}>
      <span className="us-ikon"><Ikon size={22} /></span>
      <strong style={kecil ? { fontSize: 20 } : undefined}>{nilai}</strong>
      <span className="us-label">{label}</span>
    </div>
  );
}

/* ── Pesan dan status ───────────────────────────────── */
export function Pesan({ jenis = "info", children }: { jenis?: "info" | "peringatan" | "salah" | "berhasil"; children: ReactNode }) {
  const Ikon = { info: Info, peringatan: AlertTriangle, salah: XCircle, berhasil: CheckCircle2 }[jenis];
  return (
    <div className={"pesan " + jenis} role={jenis === "salah" ? "alert" : undefined}>
      <Ikon size={20} />
      <div>{children}</div>
    </div>
  );
}

export function Memuat({ teks = "Memuat…" }: { teks?: string }) {
  return (
    <div className="memuat">
      <Loader2 size={36} className="putar" color="var(--biru)" />
      <span>{teks}</span>
    </div>
  );
}

export function Kosong({ ikon: Ikon, judul, ket, aksi }: { ikon: LucideIcon; judul: string; ket?: string; aksi?: ReactNode }) {
  return (
    <div className="kosong">
      <Ikon size={44} color="var(--biru)" />
      <div className="tebal" style={{ fontSize: 18, color: "var(--teks)" }}>{judul}</div>
      {ket && <p>{ket}</p>}
      {aksi}
    </div>
  );
}

/* ── Lembar dialog ──────────────────────────────────── */
export function Lembar({
  judul, tutup, children, kaki, lebar, tanpaTutup,
}: { judul: string; tutup: () => void; children: ReactNode; kaki?: ReactNode; lebar?: boolean; tanpaTutup?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    window.addEventListener("keydown", esc);
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = lama;
    };
  }, [tutup]);
  return (
    <div className="latar-lembar" onMouseDown={(e) => e.target === e.currentTarget && tutup()}>
      <div className={"lembar" + (lebar ? " lebar" : "")} role="dialog" aria-modal="true" aria-label={judul}>
        <div className="lembar-kepala">
          <h2>{judul}</h2>
          {!tanpaTutup && <button className="tombol-ikon" onClick={tutup} aria-label="Tutup"><X size={24} /></button>}
        </div>
        <div className="lembar-isi">{children}</div>
        {kaki && <div className="lembar-kaki">{kaki}</div>}
      </div>
    </div>
  );
}

/* ── Notifikasi singkat dan konfirmasi ──────────────── */
type Toast = { id: number; jenis: "berhasil" | "salah" | "info"; teks: string };
type Konfirmasi = { judul: string; isi: string; ya: string; bahaya?: boolean; selesai: (v: boolean) => void };
const ToastCtx = createContext<{
  kabar: (teks: string, jenis?: Toast["jenis"]) => void;
  tanya: (o: Omit<Konfirmasi, "selesai">) => Promise<boolean>;
} | null>(null);

export function PenyediaToast({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<Toast[]>([]);
  const [konf, setKonf] = useState<Konfirmasi | null>(null);
  const kabar = useCallback((teks: string, jenis: Toast["jenis"] = "berhasil") => {
    const id = Date.now() + Math.random();
    setDaftar((d) => [...d, { id, jenis, teks }]);
    setTimeout(() => setDaftar((d) => d.filter((t) => t.id !== id)), jenis === "salah" ? 6000 : 3000);
  }, []);
  const tanya = useCallback(
    (o: Omit<Konfirmasi, "selesai">) => new Promise<boolean>((res) => setKonf({ ...o, selesai: res })),
    [],
  );
  const jawab = (v: boolean) => {
    konf?.selesai(v);
    setKonf(null);
  };
  return (
    <ToastCtx.Provider value={{ kabar, tanya }}>
      {children}
      <div className="tumpukan-toast" aria-live="polite">
        {daftar.map((t) => (
          <div key={t.id} className={"toast " + t.jenis}>
            {t.jenis === "berhasil" ? <CheckCircle2 size={22} /> : t.jenis === "salah" ? <XCircle size={22} /> : <Info size={22} />}
            {t.teks}
          </div>
        ))}
      </div>
      {konf && (
        <Lembar
          judul={konf.judul}
          tutup={() => jawab(false)}
          kaki={
            <>
              <button className="tombol kedua" onClick={() => jawab(false)}><X size={18} /> Batal</button>
              <button className={"tombol " + (konf.bahaya ? "hapus" : "utama")} onClick={() => jawab(true)}>{konf.bahaya ? <Trash2 size={18} /> : <Check size={18} />} {konf.ya}</button>
            </>
          }
        >
          <p style={{ fontSize: 17 }}>{konf.isi}</p>
        </Lembar>
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error("useToast di luar PenyediaToast");
  return c;
}

/* ── Status sinyal ──────────────────────────────────── */
export function useDaring() {
  const [daring, setDaring] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setDaring(true);
    const off = () => setDaring(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return daring;
}

export function StatusSinkron() {
  const daring = useDaring();
  const menunggu = useAntrean();
  const baik = daring && menunggu === 0;
  return (
    <button className={"status-sinkron " + (baik ? "on" : "off")} role="status" style={{ border: 0, cursor: "pointer" }}
      onClick={() => kirimAntrean()} title="Tekan untuk mengirim data yang menunggu">
      <span className="titik" />
      {!daring ? `Offline${menunggu ? ` · ${menunggu} menunggu` : ""}` : menunggu ? `${menunggu} menunggu dikirim` : "Tersinkron"}
    </button>
  );
}

/** Pasang sekali di akar aplikasi: kirim antrean saat sinyal kembali dan saat aplikasi dibuka. */
export function PengirimAntrean() {
  const { kabar } = useToast();
  useEffect(() => {
    const kirim = async () => {
      const r = await kirimAntrean();
      if (r.terkirim) kabar(`${r.terkirim} data terkirim`);
      r.gagal.forEach((g) => kabar("Gagal dikirim: " + g, "salah"));
    };
    kirim();
    window.addEventListener("online", kirim);
    const t = setInterval(kirim, 60_000);
    return () => {
      window.removeEventListener("online", kirim);
      clearInterval(t);
    };
  }, [kabar]);
  return null;
}
