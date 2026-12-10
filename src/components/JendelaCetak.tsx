// Jendela pratinjau cetak layar penuh (bergaya gelap): kertas di tengah, tombol aksi di kepala.
// Dipakai semua halaman cetak. Isi dirender ke <body> sehingga saat dicetak hanya kertas yang keluar.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minus, Plus, Printer, X } from "lucide-react";
import "../cetak/cetak.css";

export const UKURAN_KERTAS = { F4: [215, 330], A4: [210, 297] } as const;
export type Kertas = keyof typeof UKURAN_KERTAS;

/** Tombol ikon di kepala jendela (label tampil sebagai keterangan). */
export function AksiCetak({ ikon, label, onClick, warna, disabled }: { ikon: ReactNode; label: string; onClick: () => void; warna?: "hijau" | "biru"; disabled?: boolean }) {
  return (
    <button className={"jc-tombol" + (warna ? " " + warna : "")} onClick={onClick} disabled={disabled} title={label} aria-label={label}>
      {ikon}<span className="jc-label">{label}</span>
    </button>
  );
}

export function JendelaCetak({
  judul, kertas, lanskap = false, gaya, kelas = "", tutup, aksi, children, font = "Arial",
}: {
  judul: string;
  kertas: Kertas;
  lanskap?: boolean;
  /** variabel CSS halaman (--lebar, --tinggi, --margin, watermark) */
  gaya?: CSSProperties;
  kelas?: string;
  tutup: () => void;
  aksi?: ReactNode;
  children: ReactNode;
  font?: string;
}) {
  const badan = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [pas, setPas] = useState(1);
  const [skala, setSkala] = useState<number | null>(null);
  const [jumlah, setJumlah] = useState({ semua: 0, datar: 0 });
  const [w, h] = UKURAN_KERTAS[kertas];
  const lebarMm = lanskap ? h : w;

  const tutupRef = useRef(tutup);
  tutupRef.current = tutup;
  useEffect(() => {
    document.body.classList.add("cetak-portal");
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && tutupRef.current();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.classList.remove("cetak-portal");
      document.body.style.overflow = lama;
      window.removeEventListener("keydown", esc);
    };
  }, []);

  useLayoutEffect(() => {
    const hitung = () => {
      const lebar = badan.current?.clientWidth ?? 900;
      setPas(Math.min(1.25, (lebar - 48) / ((lebarMm / 25.4) * 96)));
    };
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [lebarMm]);

  // hitung jumlah lembar yang tampil (untuk keterangan di kepala)
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ukur = () => {
      const hal = el.querySelectorAll(".halaman-cetak");
      const datar = [...hal].filter((x) => x.classList.contains("lanskap")).length;
      setJumlah((j) => (j.semua === hal.length && j.datar === datar ? j : { semua: hal.length, datar }));
    };
    ukur();
    const mo = new MutationObserver(ukur);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  const zoom = skala ?? Math.min(1, pas);
  const ubah = (d: number) => setSkala(Math.max(0.3, Math.min(2, Math.round((zoom + d) * 10) / 10)));
  const datarTeks = lanskap ? "mendatar" : jumlah.datar ? `${jumlah.semua - jumlah.datar} tegak, ${jumlah.datar} mendatar` : "tegak";

  return createPortal(
    <div className="jendela-cetak" role="dialog" aria-modal="true" aria-label={judul}>
      <header className="jc-kepala">
        <div className="jc-judul">
          <h2>{judul}</h2>
          <div className="jc-sub">Kertas {kertas} {w} × {h} mm · {jumlah.semua} halaman ({datarTeks}) · {font}</div>
        </div>
        <div className="jc-aksi">
          <div className="jc-zoom">
            <button onClick={() => ubah(-0.1)} aria-label="Perkecil" title="Perkecil"><Minus size={18} /></button>
            <button className="jc-persen" onClick={() => setSkala(null)} title="Sesuaikan lebar layar">{Math.round(zoom * 100)}%</button>
            <button onClick={() => ubah(0.1)} aria-label="Perbesar" title="Perbesar"><Plus size={18} /></button>
            <button onClick={() => setSkala(null)} aria-label="Pas layar" title="Pas layar"><Maximize2 size={16} /></button>
          </div>
          {aksi}
          <AksiCetak ikon={<Printer size={22} />} label="Cetak / PDF" warna="biru" onClick={() => window.print()} />
          <button className="jc-tutup" onClick={tutup} aria-label="Tutup pratinjau" title="Tutup (Esc)"><X size={28} /></button>
        </div>
      </header>
      <div className="jc-badan" ref={badan} onMouseDown={(e) => e.target === e.currentTarget && tutup()}>
        <div className="pratinjau jc-kertas">
          <div ref={area} className={"area-cetak " + kelas} style={{ zoom, ...gaya }}>{children}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
