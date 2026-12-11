// Jendela pratinjau cetak layar penuh (bergaya gelap): kertas di tengah, tombol aksi di kepala.
// Dipakai semua halaman cetak. Isi dirender ke <body> sehingga saat dicetak hanya kertas yang keluar.
// Tombol: kepala/kaki halaman, (Excel bila ada), Unduh PDF (berkas langsung), Cetak (printer).
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FileDown, Loader2, Maximize2, Minus, PanelBottom, Plus, Printer, X } from "lucide-react";
import { KK_BAWAAN, KonteksKK, LABEL_SLOT, teksSlot, type InfoKK, type IsiSlot, type SetelanKK, type Slot3 } from "../cetak/Halaman";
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
type Potongan = [awal: number, akhir: number, tujuan: number, kepalaTabel?: readonly [number, number]];

/**
 * Pemindai hasil tangkapan: posisi DOM bisa bergeser beberapa piksel dari gambar hasil domToCanvas
 * (mis. di Windows dengan skala layar 125–150%: garis 1px dibulatkan berbeda, teks dibungkus berbeda).
 * Karena itu titik potong akhir dicari pada gambarnya sendiri: garis tabel yang membentang, atau baris piksel kosong.
 */
type Pemindai = {
  tinggi: number;
  /** titik potong aman terdekat dari y (px CSS), tidak melewati maks: [akhir lembar ini, awal lembar berikut] */
  jepret: (y: number, min: number, maks: number) => readonly [number, number] | null;
  /** garis membentang terdekat dari y: [atas, bawah] px CSS */
  garisDekat: (y: number, rentang: number) => readonly [number, number] | null;
};

function pindaiKanvas(kanvas: HTMLCanvasElement, k: number, kiri: number, kanan: number): Pemindai | null {
  const g = kanvas.getContext("2d");
  if (!g) return null;
  try { g.getImageData(0, 0, 1, 1); } catch { return null; } // kanvas tercemar (gambar lintas asal): pakai posisi DOM saja
  const x0 = Math.max(0, Math.round(kiri * k)), lebar = Math.max(1, Math.round(kanvas.width - kanan * k) - x0);
  const H = kanvas.height;
  // 0 = belum dihitung, 1 = garis membentang, 2 = kosong, 3 = berisi
  const jenis = new Uint8Array(H);
  const baris = (y: number) => {
    if (y < 0 || y >= H) return 3;
    if (jenis[y]) return jenis[y];
    const d = g.getImageData(x0, y, lebar, 1).data;
    let run = 0, maks = 0, tinta = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3], l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (a > 30 && l < 245) tinta++;
      if (a > 128 && l < 130) { run++; if (run > maks) maks = run; } else run = 0;
    }
    jenis[y] = maks >= lebar * 0.3 ? 1 : tinta === 0 ? 2 : 3;
    return jenis[y];
  };
  const grup = (r: number): [number, number] => {
    let a = r, b = r;
    while (baris(a - 1) === 1) a--;
    while (baris(b + 1) === 1) b++;
    return [a, b];
  };
  const garisDekat = (y: number, rentang: number) => {
    const c = Math.round(y * k), w = Math.round(rentang * k);
    for (let d = 0; d <= w; d++) for (const r of [c - d, c + d]) if (baris(r) === 1) { const [a, b] = grup(r); return [a / k, (b + 1) / k] as const; }
    return null;
  };
  // garis diulang di lembar berikut hanya bila tabel berlanjut di bawahnya; garis penutup tabel tidak ikut pindah
  const potongDi = (a: number, b: number) => {
    const bawahnya = [2, 4, 6].map((d) => baris(b + d));
    const lanjutTabel = bawahnya.some((j) => j !== 2);
    return [(b + 1) / k, (lanjutTabel ? a : b + 1) / k] as const;
  };
  const jepret = (y: number, min: number, maks: number) => {
    const c = Math.round(y * k), bawah = Math.floor(maks * k) - 1, atas = Math.ceil(Math.max(min, y - 24) * k);
    const w = Math.round(24 * k);
    let kosong: number | null = null;
    for (let d = 0; d <= w; d++) for (const r of [c - d, c + d]) {
      if (r < atas || r > bawah) continue;
      const j = baris(r);
      if (j === 1) {
        const [a, b] = grup(r);
        if (b + 1 <= bawah + 1) return potongDi(a, b);
      } else if (j === 2 && kosong === null) kosong = r;
    }
    if (kosong !== null) return [kosong / k, kosong / k] as const;
    // tidak ada di dekat titik DOM (gambar bergeser jauh): naik terus sampai menemukan garis atau baris kosong
    for (let r = Math.min(c, bawah), batasNaik = Math.ceil(min * k); r >= batasNaik; r--) {
      const j = baris(r);
      if (j === 1) { const [a, b] = grup(r); if (b <= bawah) return potongDi(a, b); r = a; }
      else if (j === 2) return [r / k, r / k] as const;
    }
    return null;
  };
  return { tinggi: H / k, jepret, garisDekat };
}

function potongLembar(sec: HTMLElement, tinggiKertas: number, p?: Pemindai | null): Potongan[] {
  const tinggi = Math.max(sec.scrollHeight, p ? Math.floor(p.tinggi) : 0);
  if (tinggi <= tinggiKertas + 2) return [[0, tinggiKertas, 0]];
  const gaya = getComputedStyle(sec);
  const atas = parseFloat(gaya.paddingTop) || 0, bawah = parseFloat(gaya.paddingBottom) || 0;
  const dasar = sec.getBoundingClientRect().top;
  const kotak = (e: Element) => { const r = e.getBoundingClientRect(); return [r.top - dasar, r.bottom - dasar] as const; };
  const utuh = [...sec.querySelectorAll(".tanpa-pecah, tr, img, svg")].map(kotak);
  // judul bagian (mis. "A. Intrakurikuler") tidak boleh tertinggal sendirian: ikat dengan awal isi sesudahnya
  sec.querySelectorAll(".judul-bagian").forEach((j) => {
    const lanjut = j.nextElementSibling;
    if (!lanjut) return;
    const baris = lanjut.matches("table") ? lanjut.querySelector("tbody tr") : lanjut;
    utuh.push([kotak(j)[0], kotak(baris ?? lanjut)[1]] as const);
  });
  // batas potong = garis bawah tiap baris/blok. Tinggi baris sering pecahan (mis. 37.6px), jadi toleransi 2px
  // supaya batas antarbaris tidak dianggap "di dalam" baris berikutnya (dulu membuat seluruh tabel melompat ke halaman 2).
  const batas = [...new Set([...sec.querySelectorAll("tr, p, div, table, li, h1, h2, h3, section > *")].map((e) => Math.round(kotak(e)[1] * 2) / 2))]
    .filter((y) => !utuh.some(([a, b]) => y > a + 2 && y < b - 2))
    .sort((a, b) => a - b);
  // tabel berkepala: bila terpotong, kepala tabel diulang di atas lembar lanjutan
  const tabel = [...sec.querySelectorAll("table")].flatMap((t) => {
    const th = t.querySelector(":scope > thead");
    return th ? [{ kotak: kotak(t), kepala: kotak(th) }] : [];
  });
  const hasil: Potongan[] = [];
  let mulai = 0;
  let kepala: readonly [number, number] | undefined;
  for (let n = 0; n < 60 && mulai < tinggi - bawah - 1; n++) {
    const tKepala = kepala ? kepala[1] - kepala[0] : 0;
    const ruang = (n === 0 ? tinggiKertas - bawah : tinggiKertas - atas - bawah) - tKepala;
    const sampai = mulai + ruang;
    if (sampai >= tinggi - bawah) { hasil.push([mulai, tinggi - bawah, n === 0 ? 0 : atas, kepala]); break; }
    const pilih = [...batas].reverse().find((y) => y + 1.5 <= sampai && y > mulai + ruang * 0.3) ?? sampai - 1.5;
    // garis batas ikut di kedua sisi: penutup baris di lembar ini, garis atas baris lanjutan di lembar berikut
    let [akhir, lanjut] = [pilih + 1.5, pilih - 1];
    const j = p?.jepret(pilih, mulai + ruang * 0.3, sampai);
    if (j) [akhir, lanjut] = j;
    hasil.push([mulai, akhir, n === 0 ? 0 : atas, kepala]);
    mulai = lanjut;
    const t = tabel.find((x) => pilih > x.kepala[1] + 2 && pilih < x.kotak[1] - 2);
    // kepala tanpa garis bawahnya: garis atas baris lanjutan menjadi pemisah (tidak dobel)
    if (t) {
      const ga = p?.garisDekat(t.kepala[0], 6), gb = p?.garisDekat(t.kepala[1], 12);
      kepala = ga && gb && gb[0] > ga[1] ? [ga[0], gb[0]] as const : [t.kepala[0] - 0.5, t.kepala[1] - 1.5] as const;
    } else kepala = undefined;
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
        // kepala/kaki di tengah area margin atas/bawah, kiri/kanan sejajar margin samping
        const gaya = getComputedStyle(x);
        const posisi = (sel: string, sisi: "top" | "bottom", pad: string) => {
          const b = x.querySelector<HTMLElement>(sel);
          if (!b) return;
          b.style[sisi] = `${(parseFloat(pad) || 0) / 2}px`;
          b.style.left = gaya.paddingLeft;
          b.style.right = gaya.paddingRight;
        };
        posisi(":scope > .kk-baris.kepala", "top", gaya.paddingTop);
        posisi(":scope > .kk-baris.kaki", "bottom", gaya.paddingBottom);
      });
    };
    const jadwal = () => { if (!antre) antre = requestAnimationFrame(ukur); };
    ukur();
    const mo = new MutationObserver(jadwal);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); if (antre) cancelAnimationFrame(antre); };
  }, [kk]);

  const infoKK: InfoKK = { ...kk, sekolah: sekolah.data?.nama, judul: judul.replace(/^Pratinjau:\s*/i, ""), kelas: info?.kelas, semester: info?.semester };

  /**
   * Bentuk setiap kertas sebagai gambar: lembar dipotong per kertas (di batas baris), lalu kepala & kaki
   * digambar di tengah area margin atas/bawah SETIAP kertas. Dipakai Unduh PDF dan Cetak (bila kepala/kaki aktif).
   */
  async function bangunKertas(skalaPx: number, terima: (kertas: HTMLCanvasElement, datar: boolean) => Promise<void> | void): Promise<number> {
    const el = area.current;
    if (!el) return 0;
    const hal = [...el.querySelectorAll<HTMLElement>(".halaman-cetak")];
    const { domToCanvas } = await import("modern-screenshot");
    // watermark (logo samar) dari variabel CSS dokumen, digambar di tengah setiap kertas
    let wm: { img: HTMLImageElement; opasitas: number; lebarMm: number } | null = null;
    if (el.classList.contains("dengan-watermark")) {
      const gs = getComputedStyle(el);
      const url = /url\(["']?(.+?)["']?\)/.exec(gs.getPropertyValue("--watermark"))?.[1];
      if (url) {
        const img = new Image();
        if (/^https?:/i.test(url)) img.crossOrigin = "anonymous"; // logo tautan: tanpa izin CORS watermark dilewati, bukan galat
        img.src = url;
        await img.decode().catch(() => null);
        if (img.naturalWidth) wm = { img, opasitas: parseFloat(gs.getPropertyValue("--wm-opasitas")) || 0.08, lebarMm: parseFloat(gs.getPropertyValue("--wm-ukuran")) || 115 };
      }
    }
    const zoomLama = el.style.zoom;
    el.style.zoom = "1";
    el.classList.add("sedang-diambil");
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
      // rencana: potongan per lembar + nomor halaman per murid (data-grup) atau seluruh dokumen
      const rencana = hal.map((sec) => {
        const gaya = getComputedStyle(sec);
        const tinggiKertas = parseFloat(gaya.minHeight) || sec.offsetHeight;
        return {
          sec, tinggiKertas, potongan: potongLembar(sec, tinggiKertas), datar: sec.offsetWidth > tinggiKertas, grup: sec.dataset.grup ?? "*",
          pad: { atas: parseFloat(gaya.paddingTop) || 0, bawah: parseFloat(gaya.paddingBottom) || 0, kiri: parseFloat(gaya.paddingLeft) || 0, kanan: parseFloat(gaya.paddingRight) || 0 },
        };
      });
      const total = new Map<string, number>();
      rencana.forEach((r) => total.set(r.grup, (total.get(r.grup) ?? 0) + r.potongan.length));
      const ke = new Map<string, number>();
      let hasil = 0;
      let n = 0;
      const semua = rencana.reduce((a, r) => a + r.potongan.length, 0);
      for (const r of rencana) {
        setPdf(`Menyiapkan ${n + 1}/${semua}`);
        const lebarPx = r.sec.offsetWidth;
        const [pw, ph] = r.datar ? [h, w] : [w, h];
        const kanvas = await domToCanvas(r.sec, { scale: skalaPx });
        const k = kanvas.width / lebarPx;
        if (r.potongan.length > 1) {
          // potong ulang berpatokan pada gambar hasil tangkapan (bukan hanya posisi DOM)
          const baru = potongLembar(r.sec, r.tinggiKertas, pindaiKanvas(kanvas, k, r.pad.kiri, r.pad.kanan));
          if (baru.length !== r.potongan.length) total.set(r.grup, (total.get(r.grup) ?? 0) + baru.length - r.potongan.length);
          r.potongan = baru;
        }
        const pxPerKertas = Math.round(kanvas.width * (ph / pw));
        const meta = { murid: r.sec.dataset.murid, kelas: r.sec.dataset.kelas, nomor: r.sec.dataset.nomor };
        for (const [j, [a, b, t, kepalaTabel]] of r.potongan.entries()) {
          const [y0, y1] = [a * k, b * k];
          let tujuan = t * k;
          const c = document.createElement("canvas");
          c.width = kanvas.width;
          c.height = pxPerKertas;
          const g = c.getContext("2d")!;
          g.fillStyle = "#fff";
          g.fillRect(0, 0, c.width, c.height);
          if (wm) {
            const lebar = wm.lebarMm * (c.width / pw);
            const tinggiWm = lebar * (wm.img.naturalHeight / wm.img.naturalWidth);
            g.globalAlpha = wm.opasitas;
            g.drawImage(wm.img, (c.width - lebar) / 2, (c.height - tinggiWm) / 2, lebar, tinggiWm);
            g.globalAlpha = 1;
          }
          if (kepalaTabel) {
            const [ka, kb] = [kepalaTabel[0] * k, kepalaTabel[1] * k];
            g.drawImage(kanvas, 0, ka, kanvas.width, kb - ka, 0, tujuan, c.width, kb - ka);
            tujuan += kb - ka;
          }
          const tinggi = Math.min(y1 - y0, kanvas.height - y0);
          if (tinggi > 0) g.drawImage(kanvas, 0, y0, kanvas.width, tinggi, 0, tujuan, c.width, tinggi);
          // kepala & kaki di setiap kertas, di tengah area margin
          if (kk.aktif) {
            const nomor = (ke.get(r.grup) ?? 0) + 1;
            ke.set(r.grup, nomor);
            const halTeks = `Halaman ${nomor} dari ${total.get(r.grup)}`;
            g.fillStyle = "#333";
            g.font = `${(8.5 * 96 / 72) * k}px Arial, Helvetica, sans-serif`;
            g.textBaseline = "middle";
            const tulis = (slot: Slot3, y: number) => slot.forEach((s, i) => {
              const teks = teksSlot(s, infoKK, meta, halTeks);
              if (!teks) return;
              g.textAlign = i === 0 ? "left" : i === 1 ? "center" : "right";
              const x = i === 0 ? r.pad.kiri * k : i === 1 ? c.width / 2 : c.width - r.pad.kanan * k;
              g.fillText(teks, x, y, (c.width - (r.pad.kiri + r.pad.kanan) * k) / (i === 1 ? 2.2 : 2.6));
            });
            tulis(kk.kepala, (r.pad.atas * k) / 2);
            tulis(kk.kaki, c.height - (r.pad.bawah * k) / 2);
          } else if (r.potongan.length > 1 && j === r.potongan.length - 1) {
            const bawahPx = r.pad.bawah * k;
            if (bawahPx > 0) g.drawImage(kanvas, 0, kanvas.height - bawahPx, kanvas.width, bawahPx, 0, pxPerKertas - bawahPx, c.width, bawahPx);
          }
          // kertas langsung diserahkan (tidak ditimbun) agar memori tetap ringan untuk satu kelas penuh
          await terima(c, r.datar);
          hasil++;
          n++;
        }
        await new Promise((res) => setTimeout(res, 0));
      }
      return hasil;
    } finally {
      el.style.zoom = zoomLama;
      el.classList.remove("sedang-diambil");
    }
  }

  async function unduhPdf() {
    if (pdf) return;
    setPdf("Menyiapkan…");
    try {
      const { jsPDF } = await import("jspdf");
      let dok: InstanceType<typeof jsPDF> | null = null;
      await bangunKertas(2, (c, datar) => {
        const [pw, ph] = datar ? [h, w] : [w, h];
        if (!dok) dok = new jsPDF({ unit: "mm", format: [w, h], orientation: datar ? "landscape" : "portrait", compress: true });
        else dok.addPage([w, h], datar ? "landscape" : "portrait");
        dok.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pw, ph, undefined, "FAST");
        c.width = c.height = 0; // lepaskan memori kanvas
      });
      if (!dok) return;
      setPdf("Menyimpan…");
      (dok as InstanceType<typeof jsPDF>).save(`${namaBerkas(judul)}.pdf`);
      kabar("PDF tersimpan di folder unduhan");
    } catch (e) {
      kabar(`PDF gagal dibuat: ${e instanceof Error ? e.message : String(e)}`, "salah");
    } finally {
      setPdf(null);
    }
  }

  /** Cetak: tanpa kepala/kaki & watermark → cetak biasa (cepat). Selain itu → cetak kertas yang sudah dibentuk. */
  async function cetak() {
    if (pdf) return;
    // kertas dibentuk dulu bila ada kepala/kaki atau watermark (keduanya harus muncul di setiap kertas)
    if (!kk.aktif && !area.current?.classList.contains("dengan-watermark")) { window.print(); return; }
    setPdf("Menyiapkan…");
    let bersih = () => {};
    try {
      document.querySelectorAll(".cetak-gambar").forEach((x) => x.remove()); // sisa cetak sebelumnya (afterprint tidak selalu terpanggil)
      const wadah = document.createElement("div");
      wadah.className = "cetak-gambar";
      const tautan: string[] = [];
      const gambar: HTMLImageElement[] = [];
      await bangunKertas(2.2, async (c, datar) => {
        const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.92));
        c.width = c.height = 0;
        if (!blob) throw new Error("gambar kertas tidak bisa dibuat");
        const url = URL.createObjectURL(blob);
        tautan.push(url);
        const img = new Image();
        img.src = url;
        img.className = datar ? "datar" : "tegak";
        img.style.width = `${datar ? h : w}mm`;
        img.style.height = `${datar ? w : h}mm`;
        wadah.appendChild(img);
        gambar.push(img);
      });
      if (!gambar.length) return;
      setPdf("Membuka printer…");
      const gaya = document.createElement("style");
      gaya.textContent = `@page tegak { size: ${w}mm ${h}mm; margin: 0; } @page datar { size: ${h}mm ${w}mm; margin: 0; }`;
      document.head.appendChild(gaya);
      document.body.appendChild(wadah);
      document.body.classList.add("cetak-gambar-aktif");
      bersih = () => { wadah.remove(); gaya.remove(); document.body.classList.remove("cetak-gambar-aktif"); tautan.forEach((u) => URL.revokeObjectURL(u)); };
      await Promise.all(gambar.map((i) => i.decode().catch(() => null)));
      window.addEventListener("afterprint", () => bersih(), { once: true });
      setPdf(null);
      window.print();
    } catch (e) {
      bersih();
      kabar(`Gagal menyiapkan cetak: ${e instanceof Error ? e.message : String(e)}`, "salah");
    } finally {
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
          <AksiCetak ikon={<Printer size={20} />} label="Cetak" warna="biru" teks disabled={Boolean(pdf)} onClick={cetak} />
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
          <KonteksKK.Provider value={infoKK}>
            <div ref={area} className={"area-cetak " + kelas} style={{ zoom, ...gaya }}>{children}</div>
          </KonteksKK.Provider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
