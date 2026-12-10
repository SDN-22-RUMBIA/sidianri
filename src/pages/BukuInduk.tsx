import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Award, BookUser, Printer, TrendingUp, Trophy } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useBukuInduk } from "../lib/bukuInduk";
import { usePeriodeAktif } from "../lib/data";
import { useGambar } from "../lib/gambar";
import { romawi, tanggalPanjang } from "../lib/format";
import { LABEL_SERTIFIKAT, LABEL_TINGKAT } from "../lib/types";
import { KepalaHalaman, Kosong, Memuat, Pesan } from "../components/ui";

const STATUS = { aktif: ["Aktif", "hijau"], lulus: ["Lulus", "biru"], pindah: ["Pindah", "oranye"], keluar: ["Keluar", "merah"] } as const;
const KEPUTUSAN = { naik: "Naik kelas", tinggal: "Tinggal di kelas", lulus: "Lulus" } as const;

function Baris({ l, v }: { l: string; v?: string | number | null }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 8, padding: "6px 0", borderTop: "1px solid var(--garis)" }}>
      <span className="redup">{l}</span><span style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{v || "-"}</span>
    </div>
  );
}

export default function BukuInduk() {
  const { id } = useParams();
  const { akses, isPimpinan, profil } = useAuth();
  const { semester: smtAktif } = usePeriodeAktif();
  const { data, riwayat, mapel, memuat, error } = useBukuInduk(id);
  const foto = useGambar(data?.siswa.foto_path);
  const tahun = [...new Map(riwayat.map((k) => [k.ta.id, k])).values()];
  const [taPilih, setTaPilih] = useState("");
  useEffect(() => { if (!taPilih && tahun.length) setTaPilih(tahun[tahun.length - 1].ta.id); }, [tahun.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (memuat) return <><KepalaHalaman judul="Buku induk" /><Memuat /></>;
  if (error || !data) return (
    <><KepalaHalaman judul="Buku induk" />
      <main className="isi"><div className="kartu"><Kosong ikon={BookUser} judul="Data murid tidak dapat dibuka" ket="Murid ini tidak ada atau bukan murid di kelas Anda." /></div></main></>
  );
  const s = data.siswa;
  const kolom = riwayat.filter((k) => k.ta.id === taPilih);
  const keluar = data.mutasi.find((m) => m.jenis !== "masuk");
  const masuk = data.mutasi.find((m) => m.jenis === "masuk");
  const bolehCetak = (rid: string) => isPimpinan || akses?.rombel_wali.includes(rid);

  return (
    <>
      <KepalaHalaman judul="Buku induk" sub={s.nama}
        aksi={<Link to={`/buku-induk/${s.id}/cetak`} className="tombol-ikon" aria-label="Cetak lembar buku induk" style={{ color: "inherit" }}><Printer size={22} /></Link>} />
      <main className="isi">
        <div className="kartu" style={{ gap: 4 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 6 }}>
            <div style={{ width: 72, height: 96, borderRadius: 10, background: "var(--latar)", overflow: "hidden", flex: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {foto ? <img src={foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <BookUser size={32} color="var(--teks-2)" />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <h2 style={{ fontSize: 19 }}>{s.nama}</h2>
              <span className="kecil-teks redup">NISN {s.nisn || "-"} · NIS {s.nis || "-"}</span>
              <span><span className={"lencana " + STATUS[s.status][1]}>{STATUS[s.status][0]}</span></span>
            </div>
          </div>
          <Link to={`/murid/${s.id}/analisis`} className="tombol kedua kecil" style={{ alignSelf: "flex-start", marginBottom: 6 }}><TrendingUp size={16} /> Analisis perkembangan</Link>
          <Baris l="Tempat, tanggal lahir" v={`${s.tempat_lahir ?? "-"}, ${s.tanggal_lahir ? tanggalPanjang(s.tanggal_lahir) : "-"}`} />
          <Baris l="Jenis kelamin" v={s.jk === "L" ? "Laki-laki" : s.jk === "P" ? "Perempuan" : null} />
          <Baris l="Agama" v={s.agama} />
          <Baris l="Alamat" v={[s.alamat, s.rt && `RT ${s.rt}`, s.rw && `RW ${s.rw}`, s.dusun, s.desa, s.kecamatan && `Kec. ${s.kecamatan}`].filter(Boolean).join(", ")} />
          <Baris l="Ayah" v={[s.nama_ayah, s.pekerjaan_ayah].filter(Boolean).join(" · ")} />
          <Baris l="Ibu" v={[s.nama_ibu, s.pekerjaan_ibu].filter(Boolean).join(" · ")} />
          {s.nama_wali && <Baris l="Wali" v={[s.nama_wali, s.pekerjaan_wali].filter(Boolean).join(" · ")} />}
          <Baris l="Telepon orang tua" v={s.telp_ortu || s.telp_wali} />
          <Baris l="Masuk sekolah ini" v={[s.tanggal_masuk && tanggalPanjang(s.tanggal_masuk), s.diterima_di_kelas && `diterima di kelas ${romawi(s.diterima_di_kelas)}`, masuk?.sekolah_lain && `pindahan dari ${masuk.sekolah_lain}`].filter(Boolean).join(", ")} />
          <Baris l="Asal sekolah" v={s.pendidikan_sebelumnya} />
          {keluar && <Baris l="Meninggalkan sekolah" v={`${tanggalPanjang(keluar.tanggal)} · ${keluar.jenis === "pindah" ? "pindah" : "keluar"}${keluar.sekolah_lain ? ` ke ${keluar.sekolah_lain}` : ""}${keluar.alasan ? ` (${keluar.alasan})` : ""}`} />}
        </div>

        <h2 style={{ fontSize: 17 }}>Riwayat belajar</h2>
        {tahun.length === 0 ? <Pesan>Murid ini belum tercatat di rombel mana pun.</Pesan> : (
          <>
            <div className="pilih-chip">
              {tahun.map((k) => (
                <button key={k.ta.id} className={"chip" + (taPilih === k.ta.id ? " terpilih" : "")} onClick={() => setTaPilih(k.ta.id)}>
                  Kelas {k.rombel.nama} · {k.ta.nama}
                </button>
              ))}
            </div>
            {kolom[0] && (
              <div className="kecil-teks">
                Wali kelas: <strong>{kolom.find((k) => k.rapor?.wali_nama)?.rapor?.wali_nama ?? kolom[0].wali?.nama ?? "-"}</strong>
                {kolom[0].anggota.keputusan && <> · Keputusan akhir tahun: <strong>{KEPUTUSAN[kolom[0].anggota.keputusan]}</strong></>}
              </div>
            )}
            {kolom.map((k) => {
              const adaNilai = k.nilai.size > 0;
              const rata = adaNilai ? [...k.nilai.values()].reduce((a, n) => a + (n.nilai ?? 0), 0) / [...k.nilai.values()].filter((n) => n.nilai != null).length : null;
              return (
                <div key={k.semester.id} className="kartu" style={{ gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <h2 style={{ fontSize: 17, flex: 1 }}>Semester {k.semester.nomor}</h2>
                    {k.rapor ? <span className={"lencana " + (k.rapor.status === "final" ? "hijau" : "oranye")}>{k.rapor.status === "final" ? "Rapor final" : k.rapor.status === "diajukan" ? "Diajukan" : "Draf"}</span>
                      : <span className="lencana abu">Belum ada rapor</span>}
                  </div>
                  <div className="kecil-teks">
                    Kehadiran: sakit <strong>{k.hadir.sakit}</strong>, izin <strong>{k.hadir.izin}</strong>, tanpa keterangan <strong>{k.hadir.alpa}</strong>
                    {!k.hadir.dariRapor && <span className="redup"> (dari absensi harian)</span>}
                  </div>
                  {adaNilai ? (
                    <div style={{ overflowX: "auto" }}>
                      <table className="tabel-sederhana" style={{ width: "100%", borderCollapse: "collapse", fontSize: 15 }}>
                        <tbody>
                          {mapel.filter((m) => k.nilai.has(m.id)).map((m) => (
                            <tr key={m.id} style={{ borderTop: "1px solid var(--garis)" }}>
                              <td style={{ padding: "6px 4px" }}>{m.nama}</td>
                              <td style={{ padding: "6px 4px", textAlign: "right", fontWeight: 700, width: 56 }}>{k.nilai.get(m.id)?.nilai ?? "-"}</td>
                            </tr>
                          ))}
                          {rata != null && (
                            <tr style={{ borderTop: "2px solid var(--garis)" }}>
                              <td style={{ padding: "6px 4px" }} className="redup">Rata-rata</td>
                              <td style={{ padding: "6px 4px", textAlign: "right", fontWeight: 800 }}>{rata.toFixed(1)}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="kecil-teks redup">Nilai belum diisi.</p>}
                  {k.ekskul.length > 0 && <div className="kecil-teks">Ekstrakurikuler: {k.ekskul.map((e) => `${e.nama}${e.predikat ? ` (${e.predikat})` : ""}`).join(", ")}</div>}
                  {k.rapor?.catatan_wali && <div className="kecil-teks"><strong>Catatan wali kelas:</strong> {k.rapor.catatan_wali}</div>}
                  {smtAktif?.id === k.semester.id && bolehCetak(k.rombel.id) && (
                    <Link className="tombol kedua kecil" style={{ alignSelf: "flex-start" }} to={`/cetak?kelas=${k.rombel.id}&murid=${s.id}`}><Printer size={16} /> Cetak rapor semester ini</Link>
                  )}
                  {smtAktif?.id !== k.semester.id && k.rapor && (bolehCetak(k.rombel.id) || k.rombel.wali_kelas_id === profil?.id) && (
                    <Link className="tombol kedua kecil" style={{ alignSelf: "flex-start" }} to={`/cetak?kelas=${k.rombel.id}&murid=${s.id}&semester=${k.semester.id}`}><Printer size={16} /> Cetak ulang rapor</Link>
                  )}
                </div>
              );
            })}
          </>
        )}

        <h2 style={{ fontSize: 17 }}>Prestasi dan penghargaan</h2>
        <div className="kartu" style={{ gap: 6 }}>
          {data.prestasi.length === 0 && data.sertifikat.length === 0 ? <p className="redup">Belum ada.</p> : null}
          {data.prestasi.map((p) => (
            <div key={p.id} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <Trophy size={18} color="#C08A1E" style={{ flex: "none", marginTop: 3 }} />
              <span>{p.peringkat} {p.nama_kegiatan}{p.cabang ? ` (${p.cabang})` : ""} · tingkat {LABEL_TINGKAT[p.tingkat].toLowerCase()} · <span className="redup">{tanggalPanjang(p.tanggal)}</span></span>
            </div>
          ))}
          {data.sertifikat.filter((x) => !x.dibatalkan).map((c) => (
            <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <Award size={18} color="var(--biru)" style={{ flex: "none", marginTop: 3 }} />
              <span>{LABEL_SERTIFIKAT[c.jenis]}: {c.predikat} · <span className="redup">No. {c.nomor}</span></span>
            </div>
          ))}
          <Link to="/prestasi" className="tombol tipis" style={{ alignSelf: "flex-start" }}><ArrowRight size={18} /> Buka menu Prestasi</Link>
        </div>

        <Pesan>Catatan perkembangan dan pembinaan murid bersifat rahasia dan tidak ditampilkan di buku induk. Bukalah dari menu Catatan murid atau Pembinaan.</Pesan>
      </main>
    </>
  );
}
