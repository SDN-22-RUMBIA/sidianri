// Jendela pratinjau cetak layar penuh (bergaya gelap): kertas di tengah, tombol aksi di kepala.
// Dipakai semua halaman cetak. Isi dirender ke <body> sehingga saat dicetak hanya kertas yang keluar.
// Tombol: kepala/kaki halaman, (Excel bila ada), Unduh PDF (berkas langsung), Cetak (printer).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FileDown, Loader2, Maximize2, Minus, PanelBottom, Plus, Printer, X } from "lucide-react";
import { KK_BAWAAN, KonteksKK, LABEL_SLOT, type IsiSlot, type SetelanKK, type Slot3 } from "../cetak/Halaman";
import { useSekolah } from "../lib/data";
import { useToast } from "./ui";
import "../cetak/cetak.css";

export const UKURAN_KERTAS = { F4: [215, 330], A4: [210, 297] } as const;
export type Kertas = keyof typeof UKURAN_KERTAS;
const SIMPAN_KK = "sidianri-kepala-kaki";

/** Tombol ikon di kepala jendela (label tampil sebagai keterangan; `teks` = label selalu tampil). */
export function AksiCetak({ ikon, label, onClick, warna, disabled, teks, aktif }: { ikon: ReactNode; label: string; onClick: () => void; warna?: "hijau" | "biru" | "merah"; disabled?: boolean; teks?: boolean; aktif?: boolean }) {
  return (
    <button className={"jc-tombol" + (warna ? " " + warna : "") + (teks ? " berteks" : "") + (aktif ? " aktif" : "")} onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={aktif}>
      {ikon}<span className="jc-label">{label}</span>
    </button>
  );
}

function bacaKK(): SetelanKK {
  try {
    const j = JSON.parse(localStorage.getItem(SIMPAN_KK) ?? "null");
    if (j && Array.isArray(j.kepala) && Array.isArray(j.kaki)) return { ...KK_BAWAAN, ...j };
  } catch { /* abaikan */ }
  return KK_BAWAAN;
}

/** Nama berkas aman dari judul pratinjau. */
const namaBerkas = (judul: string) => judul.replace(/^Pratinjau:\s*/i, "").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim() || "SIDIANRI";

/**
 * Potong lembar yang lebih panjang dari satu kertas menjadi beberapa halaman PDF, di batas baris tabel/blok
 * (bukan di tengah baris), tanpa memecah blok `.tanpa-pecah`, dan dengan margin atas/bawah di setiap halaman.
 * Hasil: [awal, akhir, posisi tujuan] dalam piksel CSS lembar.
 */
function potongLembar(sec: HTMLElement, tinggiKertas: number): [number, number, number][] {
  const tinggi = sec.scrollHeight;
  if (tinggi <= tinggiKertas + 2) return [[0, tinggiKertas, 0]];
  const gaya = getComputedStyle(sec);
  const atas = parseFloat(gaya.paddingTop) || 0, bawah = parseFloat(gaya.paddingBottom) || 0;
  const dasar = sec.getBoundingClientRect().top;
  const kotak = (e: Element) => { const r = e.getBoundingClientRect(); return [r.top - dasar, r.bottom - dasar] as const; };
  const utuh = [...sec.querySelectorAll(".tanpa-pecah, tr, img, svg")].map(kotak);
  const batas = [...new Set([...sec.querySelectorAll("tr, p, div, table, li, h1, h2, h3, section > *")].map((e) => Math.ceil(kotak(e)[1]) + 1))]
    .filter((y) => !utuh.some(([a, b]) => y > a + 1 && y < b - 1))
    .sort((a, b) => a - b);
  const hasil: [number, number, number][] = [];
  let mulai = 0;
  for (let n = 0; n < 60 && mulai < tinggi - bawah - 1; n++) {
    const ruang = (n === 0 ? tinggiKertas - bawah : tinggiKertas - atas - bawah);
    const sampai = mulai + ruang;
    if (sampai >= tinggi - bawah) { hasil.push([mulai, tinggi - bawah, n === 0 ? 0 : atas]); break; }
    const pilih = [...batas].reverse().find((y) => y <= sampai && y > mulai + ruang * 0.3) ?? sampai;
    hasil.push([mulai, pilih, n === 0 ? 0 : atas]);
    mulai = pilih;
  }
  return hasil;
}

export function JendelaCetak({
  judul, kertas, lanskap = false, gaya, kelas = "", tutup, aksi, children, font = "Arial", info,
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
  /** keterangan untuk kepala/kaki halaman bila lembar tidak punya data sendiri */
  info?: { kelas?: string; semester?: string };
}) {
  const sekolah = useSekolah();
  const { kabar } = useToast();
  const badan = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [pas, setPas] = useState(1);
  const [skala, setSkala] = useState<number | null>(null);
  const [jumlah, setJumlah] = useState({ semua: 0, datar: 0 });
  const [kk, setKk] = useState<SetelanKK>(bacaKK);
  const [panel, setPanel] = useState(false);
  const [pdf, setPdf] = useState<string | null>(null);
  const [w, h] = UKURAN_KERTAS[kertas];
  const lebarMm = lanskap ? h : w;

  useEffect(() => { try { localStorage.setItem(SIMPAN_KK, JSON.stringify(kk)); } catch { /* abaikan */ } }, [kk]);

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

  // hitung lembar & nomor halaman (per murid bila lembar ditandai data-grup, selain itu seluruh dokumen)
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let antre = 0;
    const ukur = () => {
      antre = 0;
      const hal = [...el.querySelectorAll<HTMLElement>(".halaman-cetak")];
      const datar = hal.filter((x) => x.classList.contains("lanskap")).length;
      setJumlah((j) => (j.semua === hal.length && j.datar === datar ? j : { semua: hal.length, datar }));
      // lembar yang isinya melebihi satu kertas dihitung lebih dari satu halaman
      const lembar = hal.map((x) => {
        const tinggi = parseFloat(getComputedStyle(x).minHeight) || x.scrollHeight;
        return Math.max(1, Math.ceil((x.scrollHeight - 2) / tinggi));
      });
      const total = new Map<string, number>();
      hal.forEach((x, i) => { const g = x.dataset.grup ?? "*"; total.set(g, (total.get(g) ?? 0) + lembar[i]); });
      const ke = new Map<string, number>();
      hal.forEach((x, i) => {
        const g = x.dataset.grup ?? "*";
        const awal = (ke.get(g) ?? 0) + 1;
        ke.set(g, awal + lembar[i] - 1);
        const teks = `Halaman ${awal} dari ${total.get(g)}`;
        x.querySelectorAll<HTMLElement>(".kk-hal").forEach((s) => { if (s.dataset.hal !== teks) s.dataset.hal = teks; });
      });
    };
    const jadwal = () => { if (!antre) antre = requestAnimationFrame(ukur); };
    ukur();
    const mo = new MutationObserver(jadwal);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); if (antre) cancelAnimationFrame(antre); };
  }, [kk]);

  async function unduhPdf() {
    const el = area.current;
    if (!el || pdf) return;
    const hal = [...el.querySelectorAll<HTMLElement>(".halaman-cetak")];
    if (!hal.length) return;
    setPdf("Menyiapkan…");
    const zoomLama = el.style.zoom;
    try {
      const [{ jsPDF }, { domToCanvas }] = await Promise.all([import("jspdf"), import("modern-screenshot")]);
      el.style.zoom = "1";
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      let dok: InstanceType<typeof jsPDF> | null = null;
      for (let i = 0; i < hal.length; i++) {
        setPdf(`Halaman ${i + 1}/${hal.length}`);
        const sec = hal[i];
        const lebarPx = sec.offsetWidth;
        const tinggiKertasPx = parseFloat(getComputedStyle(sec).minHeight) || sec.offsetHeight;
        const datar = lebarPx > tinggiKertasPx;
        const [pw, ph] = datar ? [h, w] : [w, h];
        const kanvas = await domToCanvas(sec, { scale: 2, backgroundColor: "#ffffff" });
        const k = kanvas.width / lebarPx; // piksel kanvas per piksel CSS
        const pxPerKertas = Math.round(kanvas.width * (ph / pw)); // tinggi satu kertas dalam piksel kanvas
        const potongan = potongLembar(sec, tinggiKertasPx);
        const bawahPx = (parseFloat(getComputedStyle(sec).paddingBottom) || 0) * k;
        for (const [j, [y0, y1, tujuan]] of potongan.map(([a, b, t]) => [a * k, b * k, t * k]).entries()) {
          const c = document.createElement("canvas");
          c.width = kanvas.width;
          c.height = pxPerKertas;
          const g = c.getContext("2d")!;
          g.fillStyle = "#fff";
          g.fillRect(0, 0, c.width, c.height);
          const tinggi = Math.min(y1 - y0, kanvas.height - y0);
          if (tinggi > 0) g.drawImage(kanvas, 0, y0, kanvas.width, tinggi, 0, tujuan, c.width, tinggi);
          // lembar panjang: margin bawah (berisi kaki halaman) dari akhir lembar ditaruh di dasar halaman terakhir
          if (potongan.length > 1 && j === potongan.length - 1 && bawahPx > 0) {
            g.drawImage(kanvas, 0, kanvas.height - bawahPx, kanvas.width, bawahPx, 0, pxPerKertas - bawahPx, c.width, bawahPx);
          }
          const gambar = c.toDataURL("image/jpeg", 0.9);
          if (!dok) dok = new jsPDF({ unit: "mm", format: [w, h], orientation: datar ? "landscape" : "portrait", compress: true });
          else dok.addPage([w, h], datar ? "landscape" : "portrait");
          dok.addImage(gambar, "JPEG", 0, 0, pw, ph, undefined, "FAST");
        }
        await new Promise((r) => setTimeout(r, 0));
      }
      dok?.save(`${namaBerkas(judul)}.pdf`);
      kabar("PDF tersimpan di folder unduhan");
    } catch (e) {
      kabar(`PDF gagal dibuat: ${e instanceof Error ? e.message : String(e)}. Coba tombol Cetak lalu pilih "Simpan sebagai PDF".`, "salah");
    } finally {
      el.style.zoom = zoomLama;
      setPdf(null);
    }
  }

  const zoom = skala ?? Math.min(1, pas);
  const ubah = (d: number) => setSkala(Math.max(0.3, Math.min(2, Math.round((zoom + d) * 10) / 10)));
  const datarTeks = lanskap ? "mendatar" : jumlah.datar ? `${jumlah.semua - jumlah.datar} tegak, ${jumlah.datar} mendatar` : "tegak";
  const ubahSlot = (bagian: "kepala" | "kaki", i: number, v: IsiSlot) =>
    setKk((x) => { const baru = [...x[bagian]] as Slot3; baru[i] = v; return { ...x, [bagian]: baru, aktif: true }; });

  return createPortal(
    <div className="jendela-cetak" role="dialog" aria-modal="true" aria-label={judul}>
      <header className="jc-kepala">
        <div className="jc-judul">
          <h2>{judul}</h2>
          <div className="jc-sub">Kertas {kertas} {w} × {h} mm · {jumlah.semua} lembar ({datarTeks}) · {font}</div>
        </div>
        <div className="jc-aksi">
          <div className="jc-zoom">
            <button onClick={() => ubah(-0.1)} aria-label="Perkecil" title="Perkecil"><Minus size={18} /></button>
            <button className="jc-persen" onClick={() => setSkala(null)} title="Sesuaikan lebar layar">{Math.round(zoom * 100)}%</button>
            <button onClick={() => ubah(0.1)} aria-label="Perbesar" title="Perbesar"><Plus size={18} /></button>
            <button onClick={() => setSkala(null)} aria-label="Pas layar" title="Pas layar"><Maximize2 size={16} /></button>
          </div>
          <AksiCetak ikon={<PanelBottom size={22} />} label="Kepala & kaki halaman" aktif={kk.aktif || panel} onClick={() => setPanel((p) => !p)} />
          {aksi}
          <AksiCetak ikon={pdf ? <Loader2 size={20} className="putar" /> : <FileDown size={20} />} label={pdf ?? "Unduh PDF"} warna="merah" teks disabled={Boolean(pdf)} onClick={unduhPdf} />
          <AksiCetak ikon={<Printer size={20} />} label="Cetak" warna="biru" teks disabled={Boolean(pdf)} onClick={() => window.print()} />
          <button className="jc-tutup" onClick={tutup} aria-label="Tutup pratinjau" title="Tutup (Esc)"><X size={28} /></button>
        </div>
        {panel && (
          <div className="jc-panel">
            <label className="jc-saklar">
              <input type="checkbox" checked={kk.aktif} onChange={(e) => setKk({ ...kk, aktif: e.target.checked })} />
              Tampilkan kepala & kaki halaman
            </label>
            {(["kepala", "kaki"] as const).map((b) => (
              <div key={b} className="jc-baris-slot">
                <strong>{b === "kepala" ? "Kepala (atas)" : "Kaki (bawah)"}</strong>
                {(["Kiri", "Tengah", "Kanan"] as const).map((posisi, i) => (
                  <label key={posisi}>
                    <span>{posisi}</span>
                    <select value={kk[b][i]} onChange={(e) => ubahSlot(b, i, e.target.value as IsiSlot)}>
                      {(Object.keys(LABEL_SLOT) as IsiSlot[]).map((v) => <option key={v} value={v}>{LABEL_SLOT[v]}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            ))}
            <button className="jc-bawaan" onClick={() => setKk({ ...KK_BAWAAN, aktif: true })}>Kembalikan susunan bawaan</button>
          </div>
        )}
      </header>
      <div className="jc-badan" ref={badan}>
        <div className="pratinjau jc-kertas">
          <KonteksKK.Provider value={{ ...kk, sekolah: sekolah.data?.nama, judul: judul.replace(/^Pratinjau:\s*/i, ""), kelas: info?.kelas, semester: info?.semester }}>
            <div ref={area} className={"area-cetak " + kelas} style={{ zoom, ...gaya }}>{children}</div>
          </KonteksKK.Provider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
