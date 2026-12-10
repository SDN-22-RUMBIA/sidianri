import { useState } from "react";
import { CloudUpload, Download, ExternalLink, HardDrive, MousePointerClick, RefreshCw, RotateCcw, Upload, X } from "lucide-react";
import { unduhExcel } from "../../lib/excel";
import { Lembar } from "../../components/ui";
import { supabase, pesanGalat } from "../../lib/supabase";
import { KepalaHalaman, Pesan, useToast } from "../../components/ui";

type BerkasCadangan = { aplikasi: string; versi: number; waktu: string; tabel: Record<string, Record<string, unknown>[]> };

function unduhJson(nama: string, isi: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(isi)], { type: "application/json" }));
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const tglFile = () => new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");

async function panggil<T>(aksi: string, tambahan: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("drive", { body: { aksi, ...tambahan } });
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

  const [pulih, setPulih] = useState<{ berkas: BerkasCadangan; nama: string; pilih: string[]; ketik: string } | null>(null);
  const [hasilPulih, setHasilPulih] = useState<{ tabel: string; baris: number; galat?: string }[] | null>(null);

  async function ekspor(bentuk: "json" | "excel") {
    setProses("ekspor-" + bentuk);
    try {
      const b = await panggil<BerkasCadangan>("ekspor");
      if (bentuk === "json") unduhJson(`SIDIANRI-cadangan-${tglFile()}.json`, b);
      else {
        await unduhExcel(`SIDIANRI-data-${tglFile()}.xlsx`, Object.entries(b.tabel).filter(([, r]) => r.length).map(([nama, baris]) => {
          const kolom = [...new Set(baris.flatMap((x) => Object.keys(x)))];
          return {
            nama: nama.slice(0, 31), kolom: kolom.map((k) => ({ judul: k, kunci: k })),
            data: baris.map((x) => Object.fromEntries(kolom.map((k) => [k, x[k] !== null && typeof x[k] === "object" ? JSON.stringify(x[k]) : x[k]]))),
          };
        }), ["Berkas ini untuk dibaca atau diolah di Excel. Untuk memulihkan data, gunakan berkas cadangan .json."]);
      }
      kabar("Berkas cadangan diunduh");
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses("");
    }
  }

  async function bacaBerkas(f?: File | null) {
    if (!f) return;
    try {
      const b = JSON.parse(await f.text()) as BerkasCadangan;
      if (b.aplikasi !== "SIDIANRI" || !b.tabel) throw new Error("Bukan berkas cadangan SIDIANRI");
      // profil dan sekolah tidak dicentang otomatis supaya akun dan pengaturan sekarang tidak tertimpa tanpa sengaja
      setPulih({ berkas: b, nama: f.name, ketik: "", pilih: Object.keys(b.tabel).filter((t) => b.tabel[t]?.length && !["profil", "sekolah"].includes(t)) });
      setHasilPulih(null);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    }
  }

  async function jalankanPulih() {
    if (!pulih || pulih.ketik.trim().toUpperCase() !== "PULIHKAN") return kabar('Ketik PULIHKAN untuk melanjutkan', "salah");
    setProses("pulih");
    try {
      // cadangan pengaman: data sekarang diunduh dulu sebelum ditimpa
      unduhJson(`SIDIANRI-sebelum-pulih-${tglFile()}.json`, await panggil<BerkasCadangan>("ekspor"));
      const tabel = Object.fromEntries(Object.entries(pulih.berkas.tabel).filter(([t]) => pulih.pilih.includes(t)));
      const r = await panggil<{ hasil: { tabel: string; baris: number; galat?: string }[] }>("pulihkan", { tabel, pilih: pulih.pilih });
      setHasilPulih(r.hasil);
      setPulih(null);
      kabar(r.hasil.some((x) => x.galat) ? "Pemulihan selesai dengan beberapa galat" : "Data berhasil dipulihkan", r.hasil.some((x) => x.galat) ? "salah" : undefined);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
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
          <p>Foto murid, logo, dan dokumen yang diunggah disimpan di folder <strong>SIDIANRI</strong> pada Google Drive sekolah. Setiap hari pukul 21.00 WITA seluruh data disalin ke spreadsheet cadangan: <strong>satu file untuk satu semester</strong> (folder <strong>Cadangan per semester</strong>). Semester baru otomatis membuat file baru; file semester lama tetap tersimpan.</p>
          <button className="tombol kedua" onClick={cek} disabled={Boolean(proses)}><RefreshCw size={20} className={proses === "cek" ? "putar" : ""} /> Periksa sambungan</button>
          {galat && <Pesan jenis="salah">{galat}</Pesan>}
          {info && (
            <>
              <Pesan jenis="berhasil">Google Drive sekolah tersambung.</Pesan>
              <div className="baris-tombol">
                <a className="tombol kedua" href={info.folder} target="_blank" rel="noreferrer"><ExternalLink size={20} /> Buka folder SIDIANRI</a>
                <a className="tombol kedua" href={info.spreadsheet} target="_blank" rel="noreferrer"><ExternalLink size={20} /> Buka spreadsheet cadangan semester ini</a>
              </div>
            </>
          )}
        </div>
        <div className="kartu">
          <h2>Cadangkan sekarang</h2>
          <p>Lakukan juga sebelum mencetak rapor dan sebelum proses kenaikan kelas.</p>
          <button className="tombol utama" onClick={cadangkan} disabled={Boolean(proses)}><CloudUpload size={20} /> {proses === "cadangan" ? "Mencadangkan…" : "Cadangkan ke Drive"}</button>
        </div>
        <div className="kartu">
          <h2>Unduh semua data</h2>
          <p>Simpan berkas cadangan di laptop atau flashdisk sekolah. Berkas <strong>.json</strong> dipakai untuk memulihkan; berkas <strong>Excel</strong> untuk dibaca atau diolah.</p>
          <div className="baris-tombol">
            <button className="tombol utama" onClick={() => ekspor("json")} disabled={Boolean(proses)}><Download size={20} /> {proses === "ekspor-json" ? "Menyiapkan…" : "Unduh cadangan (.json)"}</button>
            <button className="tombol kedua" onClick={() => ekspor("excel")} disabled={Boolean(proses)}><Download size={20} /> {proses === "ekspor-excel" ? "Menyiapkan…" : "Unduh Excel semua tabel"}</button>
          </div>
        </div>
        <div className="kartu">
          <h2>Pulihkan dari berkas cadangan</h2>
          <Pesan jenis="peringatan">
            Data di berkas menimpa data yang sama (berdasarkan ID) di aplikasi. Data yang tidak ada di berkas tidak dihapus. Sebelum memulihkan, data sekarang otomatis diunduh sebagai pengaman.
          </Pesan>
          <label className="tombol kedua" style={{ alignSelf: "flex-start", cursor: "pointer" }}>
            <Upload size={20} /> Pilih berkas .json
            <input type="file" accept=".json,application/json" style={{ display: "none" }} onChange={(e) => { bacaBerkas(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {hasilPulih && (
            <div className="bungkus-tabel">
              <table className="tabel">
                <thead><tr><th>Tabel</th><th className="angka">Baris</th><th>Hasil</th></tr></thead>
                <tbody>{hasilPulih.map((h) => (
                  <tr key={h.tabel}><td>{h.tabel}</td><td className="angka">{h.baris}</td>
                    <td>{h.galat ? <span style={{ color: "var(--merah)" }}>{h.galat}</span> : <span className="lencana hijau">Pulih</span>}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      </main>
      {pulih && (
        <Lembar judul="Pulihkan data" tutup={() => setPulih(null)}
          kaki={<><button className="tombol kedua" onClick={() => setPulih(null)}><X size={18} /> Batal</button>
            <button className="tombol bahaya" disabled={proses === "pulih"} onClick={jalankanPulih}><RotateCcw size={20} /> {proses === "pulih" ? "Memulihkan…" : "Pulihkan"}</button></>}>
          <Pesan>Berkas <strong>{pulih.nama}</strong> · dibuat {new Date(pulih.berkas.waktu).toLocaleString("id-ID")}</Pesan>
          <div className="baris-tombol">
            <button className="tombol tipis" onClick={() => setPulih({ ...pulih, pilih: Object.keys(pulih.berkas.tabel).filter((t) => pulih.berkas.tabel[t]?.length) })}><MousePointerClick size={18} /> Pilih semua</button>
            <button className="tombol tipis" onClick={() => setPulih({ ...pulih, pilih: [] })}>Kosongkan</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 4 }}>
            {Object.entries(pulih.berkas.tabel).filter(([, r]) => r?.length).map(([t, r]) => (
              <label key={t} className="saklar" style={{ fontSize: 14 }}>
                <input type="checkbox" checked={pulih.pilih.includes(t)} onChange={(e) => setPulih({ ...pulih, pilih: e.target.checked ? [...pulih.pilih, t] : pulih.pilih.filter((x) => x !== t) })} />
                {t} <span className="redup">({r.length})</span>
              </label>
            ))}
          </div>
          <p className="kecil-teks redup">Tabel profil (akun) dan sekolah tidak dicentang otomatis supaya akun dan pengaturan sekarang tidak tertimpa.</p>
          <label className="isian"><span>Ketik <strong>PULIHKAN</strong> untuk melanjutkan</span>
            <input value={pulih.ketik} onChange={(e) => setPulih({ ...pulih, ketik: e.target.value })} autoComplete="off" /></label>
        </Lembar>
      )}
    </>
  );
}
