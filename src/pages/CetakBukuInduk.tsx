import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { AreaTtd } from "../cetak/DokumenRapor";
import { useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { useBukuInduk, type KolomRiwayat } from "../lib/bukuInduk";
import { useSekolah } from "../lib/data";
import { useGambar } from "../lib/gambar";
import { romawi, tanggalPanjang } from "../lib/format";
import { LABEL_TINGKAT, type Sekolah } from "../lib/types";
import { Kop } from "../components/Kop";
import { KepalaHalaman, Memuat, Pilihan } from "../components/ui";
import "../cetak/cetak.css";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;
const KEPUTUSAN = { naik: "Naik", tinggal: "Tinggal", lulus: "Lulus" } as const;

function Tabel({ baris }: { baris: [string, string, string?][] }) {
  return (
    <table className="tabel-identitas"><tbody>
      {baris.map(([no, l, v]) => (
        <tr key={no + l}><td style={{ width: "8mm" }}>{no}</td><td style={{ width: "62mm" }}>{l}</td><td style={{ width: "4mm" }}>:</td><td>{v || "-"}</td></tr>
      ))}
    </tbody></table>
  );
}

export default function CetakBukuInduk() {
  const { id } = useParams();
  const sekolah = useSekolah();
  const { data, riwayat, mapel, memuat } = useBukuInduk(id);
  const foto = useGambar(data?.siswa.foto_path);
  const [kertas, setKertas] = useState<"F4" | "A4">("F4");
  const [kop, setKop] = useState(true);
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const margin = teksMargin(marginSekolah(sekolah.data, 15));
  const [w, h] = UKURAN[kertas];

  useEffect(() => { if (sekolah.data) setKertas(sekolah.data.kertas); }, [sekolah.data]);
  useLayoutEffect(() => {
    const hitung = () => setZoom(Math.min(1, ((wadah.current?.clientWidth ?? 800) - 32) / ((w / 25.4) * 96)));
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [w]);
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: ${margin}; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [w, h, margin]);

  if (memuat || sekolah.isLoading) return <><KepalaHalaman judul="Cetak buku induk" /><Memuat /></>;
  if (!data || !sekolah.data) return <><KepalaHalaman judul="Cetak buku induk" /><main className="isi"><p>Data murid tidak dapat dibuka.</p></main></>;
  const s = data.siswa;
  const sk = sekolah.data as Sekolah;
  const keluar = data.mutasi.find((m) => m.jenis !== "masuk");
  const masuk = data.mutasi.find((m) => m.jenis === "masuk");
  const kolom: KolomRiwayat[] = riwayat;
  const sel = { border: "1px solid #000", padding: "1mm", textAlign: "center" as const, fontSize: "8.5pt" };

  return (
    <>
      <KepalaHalaman judul="Cetak buku induk" sub={s.nama} kembali={`/buku-induk/${s.id}`} />
      <main className="isi lebar">
        <div className="kartu tanpa-cetak">
          <div className="kisi-isian dua">
            <Pilihan label="Kertas" nilai={kertas} ubah={(v) => setKertas(v as "F4" | "A4")}
              pilihan={[{ nilai: "F4", label: "F4 (21,5 × 33 cm)" }, { nilai: "A4", label: "A4 (21 × 29,7 cm)" }]} />
          </div>
          <label className="saklar"><input type="checkbox" checked={kop} onChange={(e) => setKop(e.target.checked)} />Tampilkan kop sekolah</label>
          <button className="tombol utama" onClick={() => window.print()}><Printer size={20} /> Cetak / simpan PDF</button>
        </div>
        <div ref={wadah}>
          <div className="pratinjau">
            <div className="area-cetak" style={{ zoom, ["--lebar" as string]: `${w}mm`, ["--tinggi" as string]: `${h}mm`, ["--margin" as string]: margin }}>
              <section className="halaman-cetak">
                {kop && <div style={{ marginBottom: "4mm" }}><Kop sekolah={sk} skala={0.85} /></div>}
                <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt" }}>LEMBAR BUKU INDUK MURID</div>
                <div style={{ textAlign: "center", marginBottom: "4mm" }}>Nomor Induk: {s.nis || "-"} &nbsp; · &nbsp; NISN: {s.nisn || "-"}</div>
                <div style={{ display: "flex", gap: "5mm", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div className="judul-bagian" style={{ marginTop: 0 }}>A. KETERANGAN TENTANG DIRI MURID</div>
                    <Tabel baris={[
                      ["1.", "Nama lengkap", s.nama], ["2.", "Nama panggilan", s.nama_panggilan ?? undefined],
                      ["3.", "Jenis kelamin", s.jk === "L" ? "Laki-laki" : s.jk === "P" ? "Perempuan" : undefined],
                      ["4.", "Tempat, tanggal lahir", `${s.tempat_lahir ?? "-"}, ${s.tanggal_lahir ? tanggalPanjang(s.tanggal_lahir) : "-"}`],
                      ["5.", "NIK", s.nik ?? undefined], ["6.", "Agama", s.agama ?? undefined],
                      ["7.", "Anak ke-", s.anak_ke ? String(s.anak_ke) : undefined], ["8.", "Status dalam keluarga", s.status_keluarga ?? undefined],
                      ["9.", "Alamat", [s.alamat, s.rt && `RT ${s.rt}`, s.rw && `RW ${s.rw}`, s.dusun, s.desa, s.kecamatan && `Kec. ${s.kecamatan}`].filter(Boolean).join(", ")],
                      ["10.", "Nomor telepon", s.hp ?? undefined],
                    ]} />
                  </div>
                  <div style={{ width: "30mm", height: "40mm", border: "1px solid #000", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9pt", overflow: "hidden" }}>
                    {foto ? <img src={foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "Foto 3 × 4"}
                  </div>
                </div>
                <div className="judul-bagian">B. KETERANGAN ORANG TUA / WALI</div>
                <Tabel baris={[
                  ["11.", "Nama ayah", s.nama_ayah ?? undefined], ["12.", "Pekerjaan ayah", s.pekerjaan_ayah ?? undefined],
                  ["13.", "Nama ibu", s.nama_ibu ?? undefined], ["14.", "Pekerjaan ibu", s.pekerjaan_ibu ?? undefined],
                  ["15.", "Alamat orang tua", s.alamat_ortu ?? undefined], ["16.", "Telepon orang tua", s.telp_ortu ?? undefined],
                  ["17.", "Nama wali", s.nama_wali ?? undefined], ["18.", "Pekerjaan / alamat wali", [s.pekerjaan_wali, s.alamat_wali].filter(Boolean).join(", ")],
                ]} />
                <div className="judul-bagian">C. PERKEMBANGAN MURID</div>
                <Tabel baris={[
                  ["19.", "Asal sekolah / pendidikan sebelumnya", masuk?.sekolah_lain ?? s.pendidikan_sebelumnya ?? undefined],
                  ["20.", "Diterima di sekolah ini", [s.tanggal_masuk && tanggalPanjang(s.tanggal_masuk), s.diterima_di_kelas && `kelas ${romawi(s.diterima_di_kelas)}`].filter(Boolean).join(", ")],
                  ["21.", "Nomor surat pindah (bila pindahan)", masuk?.nomor_surat ?? undefined],
                  ["22.", "Meninggalkan sekolah", keluar ? `${tanggalPanjang(keluar.tanggal)}, ${keluar.jenis === "pindah" ? "pindah" : "keluar"}${keluar.sekolah_lain ? ` ke ${keluar.sekolah_lain}` : ""}` : s.status === "lulus" ? "Lulus" : undefined],
                  ["23.", "Alasan", keluar?.alasan ?? undefined],
                ]} />

                <div className="judul-bagian">D. RIWAYAT HASIL BELAJAR</div>
                {kolom.length === 0 ? <p>Belum ada riwayat.</p> : (
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th rowSpan={2} style={{ ...sel, width: "6mm" }}>No</th>
                        <th rowSpan={2} style={{ ...sel, textAlign: "left" }}>Mata pelajaran</th>
                        {kolom.map((k) => <th key={k.semester.id} style={sel}>{romawi(k.rombel.tingkat)}</th>)}
                      </tr>
                      <tr>{kolom.map((k) => <th key={k.semester.id} style={sel}>Smt {k.semester.nomor}<br /><span style={{ fontWeight: 400, fontSize: "7pt" }}>{k.ta.nama}</span></th>)}</tr>
                    </thead>
                    <tbody>
                      {mapel.map((m, i) => (
                        <tr key={m.id}>
                          <td style={sel}>{i + 1}</td>
                          <td style={{ ...sel, textAlign: "left" }}>{m.nama}</td>
                          {kolom.map((k) => <td key={k.semester.id} style={sel}>{k.nilai.get(m.id)?.nilai ?? ""}</td>)}
                        </tr>
                      ))}
                      {([["Sakit", "sakit"], ["Izin", "izin"], ["Tanpa keterangan", "alpa"]] as const).map(([l, f]) => (
                        <tr key={f}>
                          <td style={sel} /><td style={{ ...sel, textAlign: "left" }}>Kehadiran: {l} (hari)</td>
                          {kolom.map((k) => <td key={k.semester.id} style={sel}>{k.hadir[f]}</td>)}
                        </tr>
                      ))}
                      <tr>
                        <td style={sel} /><td style={{ ...sel, textAlign: "left" }}>Keputusan akhir tahun</td>
                        {kolom.map((k) => <td key={k.semester.id} style={sel}>{k.semester.nomor === 2 && k.anggota.keputusan ? KEPUTUSAN[k.anggota.keputusan] : ""}</td>)}
                      </tr>
                    </tbody>
                  </table>
                )}

                <div className="judul-bagian">E. PRESTASI</div>
                {data.prestasi.length === 0 ? <p>-</p> : (
                  <table className="tabel-cetak"><thead><tr><th style={{ width: "8mm" }}>No</th><th>Kegiatan / lomba</th><th>Tingkat</th><th>Peringkat</th><th>Tanggal</th></tr></thead>
                    <tbody>{data.prestasi.map((p, i) => (
                      <tr key={p.id}><td className="tengah">{i + 1}</td><td>{p.nama_kegiatan}{p.cabang ? ` (${p.cabang})` : ""}</td><td>{LABEL_TINGKAT[p.tingkat]}</td><td>{p.peringkat}</td><td>{tanggalPanjang(p.tanggal)}</td></tr>
                    ))}</tbody></table>
                )}

                <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "flex-end", marginTop: "8mm" }}>
                  <div style={{ minWidth: "62mm", paddingLeft: "20mm" }}>
                    <div>{sk.kabupaten ?? ""}, {tanggalPanjang(new Date())}</div>
                    <div>Kepala Sekolah,</div>
                    <AreaTtd kepsek tinggi="18mm" />
                    <div style={{ fontWeight: 700, textDecoration: "underline" }}>{sk.kepala_nama || "...................................."}</div>
                    <div>NIP. {sk.kepala_nip || "-"}</div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
