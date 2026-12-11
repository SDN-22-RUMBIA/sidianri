import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

const KUNCI = "sidianri-muat-ulang";

/** Galat memuat potongan kode lama setelah aplikasi diperbarui (berkas lama sudah tidak ada di server). */
export function galatVersiLama(e: unknown): boolean {
  const pesan = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError|Unable to preload|Failed to fetch module/i.test(pesan);
}

/** Muat ulang sekali (paling sering sekali per 30 detik) agar versi terbaru dipakai, tanpa berputar terus. */
export function muatUlangSekali(): boolean {
  try {
    const t = Number(sessionStorage.getItem(KUNCI) || 0);
    if (Date.now() - t < 30_000) return false;
    sessionStorage.setItem(KUNCI, String(Date.now()));
  } catch { /* penyimpanan tidak tersedia: tetap muat ulang */ }
  location.reload();
  return true;
}

/**
 * Penjaga galat tampilan: bila satu halaman gagal digambar, yang muncul pesan dan tombol muat ulang
 * (menu tetap ada), bukan layar putih. Kunci `key` dengan alamat halaman agar pindah halaman memulihkannya.
 */
export class PenjagaGalat extends Component<{ children: ReactNode }, { galat: Error | null }> {
  state = { galat: null as Error | null };

  static getDerivedStateFromError(galat: Error) {
    return { galat };
  }

  componentDidCatch(galat: Error, info: ErrorInfo) {
    console.error("Galat tampilan:", galat, info.componentStack);
    if (galatVersiLama(galat)) muatUlangSekali();
  }

  render() {
    const g = this.state.galat;
    if (!g) return this.props.children;
    const versi = galatVersiLama(g);
    return (
      <main className="isi">
        <div className="kartu" style={{ textAlign: "center", padding: "28px 20px" }}>
          <TriangleAlert size={40} color="#B45309" style={{ marginBottom: 8 }} />
          <h2 style={{ margin: "0 0 6px" }}>{versi ? "SIDIANRI baru saja diperbarui" : "Halaman ini mengalami gangguan"}</h2>
          <p style={{ margin: "0 auto 16px", maxWidth: 460, color: "var(--teks-2, #4a5568)" }}>
            {versi
              ? "Muat ulang untuk memakai versi terbaru. Data yang sudah tersimpan tidak hilang."
              : "Data yang sudah tersimpan tetap aman. Coba muat ulang; bila masih terjadi, laporkan lewat menu Saran & masalah."}
          </p>
          <button className="tombol" onClick={() => location.reload()}><RefreshCw size={18} /> Muat ulang</button>
          {!versi && <p className="kecil-teks" style={{ marginTop: 14, opacity: 0.7, wordBreak: "break-word" }}>{g.message.slice(0, 200)}</p>}
        </div>
      </main>
    );
  }
}
