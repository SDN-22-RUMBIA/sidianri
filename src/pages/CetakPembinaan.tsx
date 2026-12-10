// Cetak pembinaan (rahasia): berita acara kunjungan rumah satu kegiatan, atau rekap pembinaan satu murid.
import { marginSekolah, teksMargin } from "../lib/halaman";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { useAnggota, usePengguna, usePeriodeAktif, useRombel, useSekolah, useSiswa } from "../lib/data";
import { supabase } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { useGambar } from "../lib/gambar";
import { LABEL_MASALAH, LABEL_PEMBINAAN, type Pembinaan } from "../lib/types";
import { useRencanaPembinaan } from "../components/RencanaPembinaan";
import { Kop } from "../components/Kop";
import { Halaman, TandaTangan } from "../cetak/DokumenRapor";
import { kelasLengkap } from "../lib/surat";
import { KepalaHalaman, Memuat, Pesan } from "../components/ui";
import "../cetak/cetak.css";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const hari = (s: string) => HARI[new Date(s + "T00:00:00").getDay()];

function FotoCetak({ path }: { path: string }) {
  const url = useGambar(path);
  return url ? <img src={url} alt="Dokumentasi kunjungan" style={{ maxWidth: "100%", maxHeight: "70mm", border: "1px solid #000" }} /> : null;
}

export default function CetakPembinaan() {
  const [cari] = useSearchParams();
  const sid = cari.get("murid") ?? "";
  const baId = cari.get("ba");
  const sekolah = useSekolah();
  const siswa = useSiswa();
  const guru = usePengguna();
  const { tahunAjaran } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const anggota = useAnggota((rombel.data ?? []).map((r) => r.id));
  const rencana = useRencanaPembinaan(sid);
  const data = useQuery({
    enabled: Boolean(sid),
    queryKey: ["pembinaan", "murid", sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("pembinaan").select("*").eq("siswa_id", sid).order("tanggal").limit(500);
      if (error) throw error;
      return (data ?? []) as Pembinaan[];
    },
  });
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const kertas = sekolah.data?.kertas ?? "F4";
  const margin = teksMargin(marginSekolah(sekolah.data));
  useEffect(() => {
    const el = document.createElement("style");
    const [w, h] = UKURAN[kertas];
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: ${margin}; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kertas, margin]);
  useLayoutEffect(() => {
    const hitung = () => setZoom(Math.min(1, ((wadah.current?.clientWidth ?? 800) - 32) / ((UKURAN[kertas][0] / 25.4) * 96)));
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [kertas]);

  const s = siswa.data?.find((x) => x.id === sid);
  const a = anggota.data?.find((x) => x.siswa_id === sid);
  const r = rombel.data?.find((x) => x.id === a?.rombel_id);
  const wali = guru.data?.find((g) => g.id === r?.wali_kelas_id);
  const namaGuru = (id?: string | null) => guru.data?.find((g) => g.id === id);
  const ba = baId ? data.data?.find((x) => x.id === baId) : null;
  const sk = sekolah.data;
  const memuat = siswa.isLoading || data.isLoading || !sk;
  const ortu = s ? [s.nama_ayah, s.nama_ibu].filter(Boolean).join(" / ") || s.nama_wali || "-" : "-";
  const alamat = s ? [s.alamat, s.dusun, s.desa, s.kecamatan].filter(Boolean).join(", ") || "-" : "-";
  const td = { padding: "1.2mm 1mm", verticalAlign: "top" as const };
  const baris = (l: string, v?: string | null) => <tr><td style={{ ...td, width: "48mm" }}>{l}</td><td style={{ ...td, width: "4mm" }}>:</td><td style={td}>{v || "-"}</td></tr>;

  return (
    <>
      <KepalaHalaman judul={ba ? "Berita acara kunjungan rumah" : "Rekap pembinaan"} sub={s?.nama} kembali="/pembinaan" />
      <main className="isi lebar">
        <div className="kartu tanpa-cetak" style={{ gap: 8 }}>
          <Pesan jenis="peringatan">Dokumen pembinaan bersifat rahasia: simpan di map pembinaan, jangan dibagikan lewat WhatsApp atau media sosial.</Pesan>
          <button className="tombol utama" disabled={memuat} onClick={() => window.print()}><Printer size={20} /> Cetak / simpan PDF</button>
        </div>
        <div ref={wadah}>
          {memuat ? <Memuat /> : !s ? <Pesan>Murid tidak ditemukan atau Anda tidak berhak melihatnya.</Pesan> : (
            <div className="pratinjau">
              <div className="area-cetak" style={{ zoom, ["--lebar" as string]: `${UKURAN[kertas][0]}mm`, ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`, ["--margin" as string]: margin }}>
                <Halaman>
                  <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: "12pt" }}>
                    <div style={{ marginBottom: "4mm" }}><Kop sekolah={sk!} skala={0.85} /></div>
                    <div style={{ textAlign: "right", fontSize: "9pt", fontWeight: 700, letterSpacing: 2 }}>RAHASIA</div>
                    {ba ? (
                      <>
                        <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", textDecoration: "underline", marginBottom: "5mm" }}>BERITA ACARA KUNJUNGAN RUMAH</div>
                        <p style={{ textAlign: "justify", lineHeight: 1.5 }}>
                          Pada hari ini <strong>{hari(ba.tanggal)}</strong>, tanggal <strong>{tanggalPanjang(ba.tanggal)}</strong>, telah dilaksanakan kunjungan rumah (home visit) oleh:
                        </p>
                        <table style={{ margin: "0 0 3mm 6mm", width: "auto" }}><tbody>
                          {baris("Nama", namaGuru(ba.guru_id)?.nama)}
                          {baris("NIP", namaGuru(ba.guru_id)?.nip)}
                          {baris("Jabatan", namaGuru(ba.guru_id)?.id === r?.wali_kelas_id ? `Wali kelas ${r?.nama ?? ""}` : namaGuru(ba.guru_id)?.jabatan || "Guru")}
                        </tbody></table>
                        <p>ke rumah orang tua/wali peserta didik:</p>
                        <table style={{ margin: "0 0 3mm 6mm", width: "auto" }}><tbody>
                          {baris("Nama peserta didik", s.nama)}
                          {baris("NISN", s.nisn)}
                          {baris("Kelas", r ? kelasLengkap(r.tingkat, r.nama) : "-")}
                          {baris("Nama orang tua/wali", ortu)}
                          {baris("Alamat", alamat)}
                          {baris("Bertemu dengan", ba.bertemu_dengan)}
                        </tbody></table>
                        <table className="tabel-cetak" style={{ marginBottom: "3mm" }}><tbody>
                          <tr><td style={{ width: "40mm", fontWeight: 700 }}>Tujuan kunjungan</td><td>{ba.topik}</td></tr>
                          <tr><td style={{ fontWeight: 700 }}>Hasil kunjungan</td><td style={{ whiteSpace: "pre-wrap", minHeight: "30mm", height: "30mm" }}>{ba.uraian}</td></tr>
                          <tr><td style={{ fontWeight: 700 }}>Kesepakatan / tindak lanjut</td><td style={{ whiteSpace: "pre-wrap", height: "18mm" }}>{ba.tindak_lanjut}</td></tr>
                        </tbody></table>
                        {ba.foto_path && <div style={{ textAlign: "center", margin: "2mm 0 3mm" }}><FotoCetak path={ba.foto_path} /><div style={{ fontSize: "9pt" }}>Dokumentasi kunjungan</div></div>}
                        <p>Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
                        <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "5mm" }}>
                          <TandaTangan atas={"\u00a0"} jabatan="Orang tua/wali yang dikunjungi," nama={ba.bertemu_dengan ?? ""} />
                          <TandaTangan atas={`${sk!.kabupaten ?? ""}, ${tanggalPanjang(ba.tanggal)}`} jabatan="Guru yang berkunjung," nama={namaGuru(ba.guru_id)?.nama ?? ""} nip={namaGuru(ba.guru_id)?.nip} />
                        </div>
                        <div className="tanpa-pecah" style={{ textAlign: "center", marginTop: "4mm" }}>
                          <TandaTangan atas="Mengetahui," jabatan="Kepala Sekolah," nama={sk!.kepala_nama ?? ""} nip={sk!.kepala_nip} />
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", marginBottom: "1mm" }}>REKAP PEMBINAAN PESERTA DIDIK</div>
                        <div style={{ textAlign: "center", marginBottom: "4mm" }}>Tahun Pelajaran {tahunAjaran?.nama}</div>
                        <table style={{ marginBottom: "3mm", width: "auto" }}><tbody>
                          {baris("Nama peserta didik", s.nama)}
                          {baris("NISN / NIS", `${s.nisn || "-"} / ${s.nis || "-"}`)}
                          {baris("Kelas", r ? kelasLengkap(r.tingkat, r.nama) : "-")}
                          {baris("Orang tua/wali", ortu)}
                          {baris("Alamat", alamat)}
                        </tbody></table>
                        <div className="judul-bagian">A. Rencana pembinaan</div>
                        <table className="tabel-cetak"><tbody>
                          <tr><td style={{ width: "40mm", fontWeight: 700 }}>Jenis masalah</td><td>{rencana.data?.masalah.map((k) => LABEL_MASALAH[k]).join(", ") || "-"}</td></tr>
                          <tr><td style={{ fontWeight: 700 }}>Tujuan</td><td style={{ whiteSpace: "pre-wrap" }}>{rencana.data?.tujuan || "-"}</td></tr>
                          <tr><td style={{ fontWeight: 700 }}>Rencana tindakan</td><td style={{ whiteSpace: "pre-wrap" }}>{rencana.data?.rencana || "-"}</td></tr>
                          <tr><td style={{ fontWeight: 700 }}>Status</td><td>{rencana.data ? (rencana.data.status === "aktif" ? "Aktif" : "Selesai") : "-"}</td></tr>
                        </tbody></table>
                        <div className="judul-bagian">B. Kegiatan pembinaan</div>
                        <table className="tabel-cetak">
                          <thead><tr><th style={{ width: "8mm" }}>No</th><th style={{ width: "24mm" }}>Tanggal</th><th style={{ width: "26mm" }}>Kegiatan</th><th>Topik dan hasil</th><th style={{ width: "34mm" }}>Tindak lanjut</th><th style={{ width: "28mm" }}>Guru</th></tr></thead>
                          <tbody>
                            {(data.data ?? []).length === 0 ? <tr><td colSpan={6} className="tengah">Belum ada kegiatan pembinaan.</td></tr> : (data.data ?? []).map((p, i) => (
                              <tr key={p.id}>
                                <td className="tengah">{i + 1}</td><td>{tanggalPanjang(p.tanggal)}</td>
                                <td>{p.rujukan_ke ? "Rujukan" : LABEL_PEMBINAAN[p.jenis]}</td>
                                <td><strong>{p.topik}</strong>{p.bertemu_dengan ? ` (bertemu ${p.bertemu_dengan})` : ""}{p.rujukan_ke ? ` · dirujuk ke ${p.rujukan_ke}` : ""}{p.uraian ? <div style={{ whiteSpace: "pre-wrap" }}>{p.uraian}</div> : null}</td>
                                <td style={{ whiteSpace: "pre-wrap" }}>{p.tindak_lanjut}</td>
                                <td>{namaGuru(p.guru_id)?.nama}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "8mm" }}>
                          <TandaTangan atas="Mengetahui," jabatan="Kepala Sekolah," nama={sk!.kepala_nama ?? ""} nip={sk!.kepala_nip} />
                          <TandaTangan atas={`${sk!.kabupaten ?? ""}, ${tanggalPanjang(new Date().toISOString().slice(0, 10))}`} jabatan={`Wali kelas ${r?.nama ?? ""},`} nama={wali?.nama ?? ""} nip={wali?.nip} />
                        </div>
                      </>
                    )}
                  </div>
                </Halaman>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
