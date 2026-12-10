// Ajakan memasang SIDIANRI di HP/laptop. Muncul saat aplikasi dibuka di browser (belum terpasang),
// paling sering sekali sehari bila ditunda. Hilang selamanya setelah terpasang.
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Clock, Download, MoreVertical, Share, SquarePlus, X } from "lucide-react";
import { Logo } from "./Logo";

type PromptPasang = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const KUNCI_TUNDA = "sidianri-pasang-tunda";
const SEHARI = 24 * 3600 * 1000;

// Peristiwa ini bisa datang sebelum komponen dipasang, jadi ditangkap sejak modul dimuat.
let tersimpan: PromptPasang | null = null;
const pendengar = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    tersimpan = e as PromptPasang;
    pendengar.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    tersimpan = null;
    try { localStorage.setItem(KUNCI_TUNDA, "terpasang"); } catch { /* abaikan */ }
    pendengar.forEach((f) => f());
  });
}

export const sudahTerpasang = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const iPhone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
const bacaTunda = () => {
  try { return localStorage.getItem(KUNCI_TUNDA); } catch { return null; }
};

/** true selama ajakan pasang sedang tampil (dipakai tur agar tidak tumpang tindih). */
export function ajakanPasangTerbuka() {
  return Boolean(document.querySelector("[data-ajakan-pasang]"));
}

export function PasangAplikasi() {
  const { pathname } = useLocation();
  const [, segarkan] = useState(0);
  const [buka, setBuka] = useState(() => {
    if (sudahTerpasang()) return false;
    const t = bacaTunda();
    if (t === "terpasang") return false;
    return !t || Date.now() - Number(t) > SEHARI;
  });

  useEffect(() => {
    const f = () => segarkan((n) => n + 1);
    pendengar.add(f);
    return () => { pendengar.delete(f); };
  }, []);

  // halaman publik (cek keaslian dokumen, atur sandi baru) tidak perlu ajakan pasang
  if (pathname.startsWith("/v/") || pathname === "/sandi-baru") return null;
  if (!buka || sudahTerpasang() || bacaTunda() === "terpasang") return null;

  const tunda = () => {
    try { localStorage.setItem(KUNCI_TUNDA, String(Date.now())); } catch { /* abaikan */ }
    setBuka(false);
  };
  const pasang = async () => {
    if (!tersimpan) return;
    await tersimpan.prompt();
    const pilihan = await tersimpan.userChoice.catch(() => null);
    if (pilihan?.outcome === "accepted") {
      try { localStorage.setItem(KUNCI_TUNDA, "terpasang"); } catch { /* abaikan */ }
      setBuka(false);
    }
  };

  return (
    <div className="latar-lembar" data-ajakan-pasang style={{ zIndex: 70 }}>
      <div className="lembar" role="dialog" aria-modal="true" aria-label="Pasang SIDIANRI">
        <div className="lembar-kepala">
          <h2>Pasang SIDIANRI</h2>
          <button className="tombol-ikon" onClick={tunda} aria-label="Tutup"><X size={24} /></button>
        </div>
        <div className="lembar-isi" style={{ alignItems: "center", textAlign: "center" }}>
          <Logo ukuran={72} />
          <p style={{ margin: 0 }}>
            Pasang SIDIANRI di perangkat ini agar terbuka seperti aplikasi biasa: <strong>lebih cepat, tetap bisa dipakai tanpa sinyal</strong>, dan tidak perlu mengetik alamat lagi.
          </p>
          {tersimpan ? (
            <button className="tombol pelita penuh" onClick={pasang}><Download size={22} /> Pasang sekarang</button>
          ) : iPhone() ? (
            <ol className="langkah-pasang">
              <li><Share size={20} /><span>Tekan tombol <strong>Bagikan</strong> di bawah layar Safari.</span></li>
              <li><SquarePlus size={20} /><span>Pilih <strong>Tambahkan ke Layar Utama</strong>.</span></li>
              <li><span>Tekan <strong>Tambah</strong>. Ikon SIDIANRI muncul di layar utama.</span></li>
            </ol>
          ) : (
            <ol className="langkah-pasang">
              <li><MoreVertical size={20} /><span>Tekan <strong>titik tiga</strong> di pojok kanan atas Chrome.</span></li>
              <li><SquarePlus size={20} /><span>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</span></li>
              <li><span>Tekan <strong>Instal</strong>. Ikon SIDIANRI muncul di layar utama.</span></li>
            </ol>
          )}
        </div>
        <div className="lembar-kaki">
          <button className="tombol kedua" onClick={tunda}><Clock size={18} /> Nanti saja</button>
        </div>
      </div>
    </div>
  );
}
