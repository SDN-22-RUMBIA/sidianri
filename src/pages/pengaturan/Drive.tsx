import { useState } from "react";
import { CloudUpload, ExternalLink, HardDrive, RefreshCw } from "lucide-react";
import { supabase, pesanGalat } from "../../lib/supabase";
import { KepalaHalaman, Pesan, useToast } from "../../components/ui";

async function panggil<T>(aksi: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke("drive", { body: { aksi } });
  if (error) {
    let pesan = error.message;
    try {
      const j = await (error as { context?: Response }).context?.json();
      if (j?.error) pesan = j.error;
    } catch { /* biarkan */ }
    throw new Error(pesan);
  }
  return data as T;
}

export default function DriveHal() {
  const { kabar } = useToast();
  const [info, setInfo] = useState<null | { folder: string; spreadsheet: string }>(null);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState("");

  async function cek() {
    setProses("cek");
    setGalat("");
    try {
      setInfo(await panggil("status"));
    } catch (e) {
      setInfo(null);
      setGalat(pesanGalat(e));
    } finally {
      setProses("");
    }
  }

  async function cadangkan() {
    setProses("cadangan");
    try {
      const r = await panggil<{ spreadsheet: string; tabel: number }>("cadangan");
      kabar(`Cadangan ${r.tabel} tabel tersimpan di Drive`);
      setInfo((i) => (i ? { ...i, spreadsheet: r.spreadsheet } : i));
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses("");
    }
  }

  return (
    <>
      <KepalaHalaman judul="Google Drive dan cadangan" sub="Akun belajar.id sekolah" />
      <main className="isi">
        <div className="kartu">
          <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><HardDrive color="var(--biru)" /> Sambungan Drive</h2>
          <p>Foto murid, logo, dan dokumen yang diunggah disimpan di folder <strong>SIDIANRI</strong> pada Google Drive sekolah. Setiap hari pukul 21.00 WITA seluruh data disalin ke spreadsheet <strong>SIDIANRI · Cadangan Data</strong>, dan salinan bertanggal disimpan 30 hari.</p>
          <button className="tombol kedua" onClick={cek} disabled={Boolean(proses)}><RefreshCw size={20} className={proses === "cek" ? "putar" : ""} /> Periksa sambungan</button>
          {galat && <Pesan jenis="salah">{galat}</Pesan>}
          {info && (
            <>
              <Pesan jenis="berhasil">Google Drive sekolah tersambung.</Pesan>
              <div className="baris-tombol">
                <a className="tombol kedua" href={info.folder} target="_blank" rel="noreferrer"><ExternalLink size={20} /> Buka folder SIDIANRI</a>
                <a className="tombol kedua" href={info.spreadsheet} target="_blank" rel="noreferrer"><ExternalLink size={20} /> Buka spreadsheet cadangan</a>
              </div>
            </>
          )}
        </div>
        <div className="kartu">
          <h2>Cadangkan sekarang</h2>
          <p>Lakukan juga sebelum mencetak rapor dan sebelum proses kenaikan kelas.</p>
          <button className="tombol utama" onClick={cadangkan} disabled={Boolean(proses)}><CloudUpload size={20} /> {proses === "cadangan" ? "Mencadangkan…" : "Cadangkan ke Drive"}</button>
        </div>
      </main>
    </>
  );
}
