import { Fragment, useEffect, useState } from "react";
import { Halaman } from "../cetak/Halaman";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { AreaTtd } from "../cetak/DokumenRapor";
import { useSearchParams } from "react-router-dom";
import { Eye, Printer } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePengguna, usePeriodeAktif, useRombel, useSekolah } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { nomorMurid, romawi, tanggalPanjang } from "../lib/format";
import { LABEL_NILAI_P5, TINGKAT_P5 } from "../lib/p5";
import type { Sekolah } from "../lib/types";
import { useDataP5 } from "./P5";
import { Kop } from "../components/Kop";
import { KepalaHalaman, Kosong, Memuat, Pilihan } from "../components/ui";
import "../cetak/cetak.css";
import { JendelaCetak } from "../components/JendelaCetak";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;

export default function CetakP5() {
  const [cari] = useSearchParams();
  const { isAdmin, profil } = useAuth();
  const koordinator = (profil?.izin ?? []).includes("koordinator_p5");
  const sekolah = useSekolah();
  const guru = usePengguna();
  const { tahunAjaran } = usePeriodeAktif();
  const { daftar, semester, memuat } = useKelasSaya();
  const semuaRombel = useRombel(tahunAjaran?.id);
  const kelas = isAdmin || koordinator ? (semuaRombel.data ?? []) : daftar;
  const [rid, setRid] = useState(cari.get("kelas") ?? "");
  const [mid, setMid] = useState("semua");
  const [kertas, setKertas] = useState<"F4" | "A4">("F4");
  const [kop, setKop] = useState(true);
  const [lihat, setLihat] = useState(false);

  useEffect(() => { if (!rid && kelas.length) setRid(kelas[0].id); }, [kelas, rid]);
  useEffect(() => { if (sekolah.data) setKertas(sekolah.data.kertas); }, [sekolah.data]);
  const r = kelas.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const { projek, nilai, catatan } = useDataP5(rid, semester?.id);
  const margin = teksMargin(marginSekolah(sekolah.data));
  const [w, h] = UKURAN[kertas];
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: 0; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [w, h, margin]);

  if (memuat || sekolah.isLoading || semuaRombel.isLoading) return <><KepalaHalaman judul="Cetak rapor P5" kembali="/p5" /><Memuat /></>;
  const sk = sekolah.data as Sekolah;
  const murid = mid === "semua" ? isi.murid : isi.murid.filter((s) => s.id === mid);
  const wali = guru.data?.find((g) => g.id === r?.wali_kelas_id);
  const daftarProjek = projek.data ?? [];
  const sel = { border: "1px solid #000", padding: "1.4mm 2mm", fontSize: "10pt", verticalAlign: "top" as const };

  return (
    <>
      <KepalaHalaman judul="Cetak rapor P5" sub={r ? `Kelas ${r.nama}` : undefined} kembali="/p5" />
      <main className="isi lebar">
        <div className="kartu tanpa-cetak">
          <div className="kisi-isian dua">
            {kelas.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setMid("semua"); }} pilihan={kelas.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <Pilihan label="Murid" nilai={mid} ubah={setMid} pilihan={[{ nilai: "semua", label: `Semua murid (${isi.murid.length})` }, ...isi.murid.map((s) => ({ nilai: s.id, label: s.nama }))]} />
            <Pilihan label="Kertas" nilai={kertas} ubah={(v) => setKertas(v as "F4" | "A4")} pilihan={[{ nilai: "F4", label: "F4" }, { nilai: "A4", label: "A4" }]} />
          </div>
          <label className="saklar"><input type="checkbox" checked={kop} onChange={(e) => setKop(e.target.checked)} />Tampilkan kop sekolah</label>
          <button className="tombol utama" onClick={() => setLihat(true)} disabled={!daftarProjek.length || !murid.length}><Eye size={20} /> Pratinjau & cetak</button>
        </div>
        <div>
          {projek.isLoading || nilai.isLoading || catatan.isLoading || isi.memuat ? <Memuat /> : !daftarProjek.length ? <div className="kartu"><Kosong ikon={Printer} judul="Kelas ini belum memiliki projek P5" /></div> : lihat && (
            <JendelaCetak judul={`Pratinjau: Rapor P5${r ? " · Kelas " + r.nama : ""}`} kertas={kertas} lanskap={false} tutup={() => setLihat(false)} gaya={{ ["--lebar" as string]: `${w}mm`, ["--tinggi" as string]: `${h}mm`, ["--margin" as string]: margin }}>
                {murid.map((s) => (
                  <Halaman key={s.id} meta={{ murid: s.nama, nomor: (nomorMurid(s).nilai === "-" ? undefined : `${nomorMurid(s).label} ${nomorMurid(s).nilai}`), kelas: r ? `Kelas ${r.nama}` : undefined, grup: s.id }}>
                    {kop && <div style={{ marginBottom: "4mm" }}><Kop sekolah={sk} skala={0.85} /></div>}
                    <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12.5pt", marginBottom: "4mm" }}>
                      RAPOR PROJEK PENGUATAN PROFIL PELAJAR PANCASILA
                    </div>
                    <table className="tabel-identitas" style={{ width: "100%" }}><tbody>
                      <tr><td style={{ width: "32mm" }}>Nama murid</td><td style={{ width: "3mm" }}>:</td><td style={{ fontWeight: 700 }}>{s.nama}</td>
                        <td style={{ width: "28mm" }}>Kelas / Fase</td><td style={{ width: "3mm" }}>:</td><td>{r ? `${romawi(r.tingkat)} (${r.nama}) / ${r.fase}` : "-"}</td></tr>
                      <tr><td>{nomorMurid(s).label}</td><td>:</td><td>{nomorMurid(s).nilai}</td><td>Semester</td><td>:</td><td>{semester?.nomor ?? "-"}</td></tr>
                      <tr><td>Sekolah</td><td>:</td><td>{sk.nama}</td><td>Tahun pelajaran</td><td>:</td><td>{tahunAjaran?.nama ?? "-"}</td></tr>
                    </tbody></table>

                    {daftarProjek.map((p, i) => {
                      const n = Object.fromEntries((nilai.data ?? []).filter((x) => x.projek_id === p.id && x.siswa_id === s.id).map((x) => [x.kode, x.capaian]));
                      const cat = catatan.data?.find((x) => x.projek_id === p.id && x.siswa_id === s.id)?.catatan;
                      const dimensi = [...new Set(p.sub_elemen.map((x) => x.dimensi))];
                      return (
                        <div key={p.id} style={{ marginTop: "5mm" }}>
                          <div className="tanpa-pecah">
                            <div style={{ fontWeight: 700 }}>Projek {i + 1}: {p.nama}</div>
                            <div style={{ fontSize: "10.5pt" }}>Tema: {p.tema}</div>
                            {p.deskripsi && <div style={{ fontSize: "10.5pt", marginTop: "1mm", textAlign: "justify" }}>{p.deskripsi}</div>}
                          </div>
                          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "2mm" }}>
                            <thead>
                              <tr>
                                <th style={{ ...sel, textAlign: "left", background: "var(--permukaan-2)" }}>Dimensi / sub-elemen</th>
                                {TINGKAT_P5.map((c) => <th key={c} style={{ ...sel, width: "12mm", textAlign: "center", background: "var(--permukaan-2)" }}>{c}</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {dimensi.map((d) => (
                                <Fragment key={d}>
                                  <tr><td colSpan={5} style={{ ...sel, fontWeight: 700, background: "var(--permukaan-2)" }}>{d}</td></tr>
                                  {p.sub_elemen.filter((x) => x.dimensi === d).map((x) => (
                                    <tr key={x.kode} style={{ breakInside: "avoid" }}>
                                      <td style={sel}>{x.sub}<div style={{ fontSize: "8.5pt", color: "#444" }}>Elemen: {x.elemen}</div></td>
                                      {TINGKAT_P5.map((c) => <td key={c} style={{ ...sel, textAlign: "center", verticalAlign: "middle", fontWeight: 700 }}>{n[x.kode] === c ? "✓" : ""}</td>)}
                                    </tr>
                                  ))}
                                </Fragment>
                              ))}
                            </tbody>
                          </table>
                          <div className="tanpa-pecah" style={{ border: "1px solid #000", borderTop: 0, padding: "2mm", fontSize: "10.5pt", minHeight: "14mm" }}>
                            <strong>Catatan proses:</strong> {cat || ""}
                          </div>
                        </div>
                      );
                    })}

                    <div className="tanpa-pecah" style={{ fontSize: "9pt", marginTop: "4mm" }}>
                      <strong>Keterangan:</strong> {TINGKAT_P5.map((c) => `${c} = ${LABEL_NILAI_P5[c]}`).join("; ")}.
                    </div>
                    <div className="tanpa-pecah" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10mm", marginTop: "8mm", fontSize: "11pt" }}>
                      <div>
                        <div>&nbsp;</div><div>Orang tua/wali murid,</div>
                        <div style={{ height: "18mm" }} /><div>......................................</div>
                      </div>
                      <div>
                        <div>{sk.kabupaten ?? ""}, {semester?.tanggal_rapor ? tanggalPanjang(semester.tanggal_rapor) : "...................."}</div>
                        <div>Wali kelas,</div>
                        <div style={{ height: "18mm" }} />
                        <div style={{ fontWeight: 700, textDecoration: "underline" }}>{wali?.nama ?? "......................................"}</div>
                        <div>NIP. {wali?.nip || "-"}</div>
                      </div>
                      <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "center" }}><div style={{ textAlign: "left", paddingLeft: "20mm" }}>
                        <div>Mengetahui,</div><div>Kepala Sekolah</div>
                        <AreaTtd kepsek tinggi="18mm" />
                        <div style={{ fontWeight: 700, textDecoration: "underline" }}>{sk.kepala_nama || "......................................"}</div>
                        <div>NIP. {sk.kepala_nip || "-"}</div>
                      </div></div>
                    </div>
                  </Halaman>
                ))}
            </JendelaCetak>
          )}
        </div>
      </main>
    </>
  );
}
