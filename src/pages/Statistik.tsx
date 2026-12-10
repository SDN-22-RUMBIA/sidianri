// Statistik kondisi sekolah (murid dan guru) untuk admin dan kepala sekolah: dilihat, dicetak, atau diunduh Excel.
import { useEffect, useMemo, useState } from "react";
import { AksiCetak, JendelaCetak, UKURAN_KERTAS } from "../components/JendelaCetak";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, Eye, FileSpreadsheet, GraduationCap, School, Users } from "lucide-react";
import { useAnggota, useMapel, usePengampu, usePengguna, useRombel, useSekolah, useSiswa } from "../lib/data";
import { usePeriodeLihat } from "../lib/periode";
import { supabase } from "../lib/supabase";
import { unduhExcel } from "../lib/excel";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { Kop } from "../components/Kop";
import { KepalaHalaman, Memuat, UbinStat } from "../components/ui";
import { TandaTangan } from "../cetak/DokumenRapor";
import type { Profil, Siswa } from "../lib/types";
import "../cetak/cetak.css";

type Baris = { label: string; L: number; P: number; lain?: string };
const jumlah = (b: Baris) => b.L + b.P;
const umur = (lahir: string | null, per: string) => {
  if (!lahir) return null;
  const a = new Date(lahir), b = new Date(per);
  let u = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) u--;
  return u;
};
function kelompok<T>(daftar: T[], kunci: (x: T) => string | null | undefined, jk: (x: T) => string | null | undefined, urutan?: string[]): Baris[] {
  const m = new Map<string, Baris>();
  for (const x of daftar) {
    const k = kunci(x) || "Belum diisi";
    const b = m.get(k) ?? { label: k, L: 0, P: 0 };
    if (jk(x) === "L") b.L++; else if (jk(x) === "P") b.P++;
    m.set(k, b);
  }
  const hasil = [...m.values()];
  return urutan ? hasil.sort((a, b) => (urutan.indexOf(a.label) + 1 || 99) - (urutan.indexOf(b.label) + 1 || 99)) : hasil.sort((a, b) => jumlah(b) - jumlah(a));
}

function TabelLayar({ judul, kolom, baris }: { judul: string; kolom: string; baris: Baris[] }) {
  const tL = baris.reduce((a, b) => a + b.L, 0), tP = baris.reduce((a, b) => a + b.P, 0);
  return (
    <div className="kartu" style={{ gap: 8 }}>
      <h2 style={{ fontSize: 16 }}>{judul}</h2>
      <div className="bungkus-tabel">
        <table className="tabel">
          <thead><tr><th>{kolom}</th><th className="angka">L</th><th className="angka">P</th><th className="angka">Jumlah</th></tr></thead>
          <tbody>
            {baris.map((b) => <tr key={b.label}><td>{b.label}</td><td className="angka">{b.L}</td><td className="angka">{b.P}</td><td className="angka tebal">{jumlah(b)}</td></tr>)}
            <tr style={{ background: "var(--permukaan-2)", fontWeight: 800 }}><td>Jumlah</td><td className="angka">{tL}</td><td className="angka">{tP}</td><td className="angka">{tL + tP}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Tabel({ judul, kolom = "Uraian", baris, tambahan }: { judul: string; kolom?: string; baris: Baris[]; tambahan?: string }) {
  const tL = baris.reduce((a, b) => a + b.L, 0), tP = baris.reduce((a, b) => a + b.P, 0);
  return (
    <div className="tanpa-pecah" style={{ marginBottom: "5mm" }}>
      <div className="judul-bagian">{judul}</div>
      <table className="tabel-cetak">
        <thead><tr><th style={{ width: "8mm" }}>No</th><th>{kolom}</th>{tambahan && <th>{tambahan}</th>}<th style={{ width: "16mm" }}>L</th><th style={{ width: "16mm" }}>P</th><th style={{ width: "18mm" }}>Jumlah</th></tr></thead>
        <tbody>
          {baris.map((b, i) => (
            <tr key={b.label}><td className="tengah">{i + 1}</td><td>{b.label}</td>{tambahan && <td>{b.lain ?? "-"}</td>}<td className="tengah">{b.L}</td><td className="tengah">{b.P}</td><td className="tengah">{jumlah(b)}</td></tr>
          ))}
          <tr style={{ fontWeight: 700 }}><td colSpan={tambahan ? 3 : 2} style={{ textAlign: "right" }}>Jumlah</td><td className="tengah">{tL}</td><td className="tengah">{tP}</td><td className="tengah">{tL + tP}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

export default function Statistik() {
  const sekolah = useSekolah();
  const p = usePeriodeLihat();
  const rombel = useRombel(p.tahunAjaran?.id);
  const daftarRombel = useMemo(() => [...(rombel.data ?? [])].sort((a, b) => a.tingkat - b.tingkat || a.nama.localeCompare(b.nama)), [rombel.data]);
  const anggota = useAnggota(daftarRombel.map((r) => r.id));
  const siswa = useSiswa();
  const guru = usePengguna();
  const pengampu = usePengampu(p.semester?.id);
  const mapel = useMapel();
  const [per] = useState(hariIni());
  const [lihat, setLihat] = useState(false);
  const kertas = sekolah.data?.kertas ?? "F4";
  const [kw, kh] = UKURAN_KERTAS[kertas];
  const margin = teksMargin(marginSekolah(sekolah.data));
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `@page { size: ${kw}mm ${kh}mm; margin: ${margin}; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kw, kh, margin]);
  const mutasi = useQuery({
    enabled: Boolean(p.tahunAjaran),
    queryKey: ["mutasi-statistik", p.tahunAjaran?.id],
    queryFn: async () => {
      const ids = daftarRombel.map((r) => r.id);
      if (!ids.length) return [];
      const { data, error } = await supabase.from("mutasi").select("jenis, siswa_id, rombel_id").in("rombel_id", ids);
      if (error) throw error;
      return data as { jenis: string; siswa_id: string; rombel_id: string }[];
    },
  });

  const d = useMemo(() => {
    const peta = new Map((siswa.data ?? []).map((s) => [s.id, s]));
    // murid tahun ini: anggota rombel tahun yang dilihat; tahun aktif hanya yang berstatus aktif
    const muridRombel = daftarRombel.map((r) => {
      const m = (anggota.data ?? []).filter((a) => a.rombel_id === r.id).map((a) => peta.get(a.siswa_id)).filter(Boolean) as Siswa[];
      return { r, m: p.arsip ? m : m.filter((s) => s.status === "aktif") };
    });
    const murid = [...new Map(muridRombel.flatMap((x) => x.m).map((s) => [s.id, s])).values()];
    const tugas = (g: Profil) => {
      const t: string[] = [];
      const w = daftarRombel.filter((r) => r.wali_kelas_id === g.id).map((r) => r.nama);
      if (w.length) t.push(`Wali kelas ${w.join(", ")}`);
      const mp = [...new Set((pengampu.data ?? []).filter((x) => x.guru_id === g.id).map((x) => mapel.data?.find((m) => m.id === x.mapel_id)?.singkatan || mapel.data?.find((m) => m.id === x.mapel_id)?.nama).filter(Boolean))];
      if (mp.length) t.push(`Mengajar ${mp.join(", ")}`);
      if (g.peran.includes("kepala_sekolah")) t.unshift("Kepala sekolah");
      if (!t.length && g.peran.includes("superadmin")) t.push("Operator");
      return t.join("; ") || "-";
    };
    const pendidik = (guru.data ?? []).filter((g) => g.aktif && g.peran.some((x) => x !== "superadmin"));
    const tendik = (guru.data ?? []).filter((g) => g.aktif && g.peran.every((x) => x === "superadmin"));
    const usiaMurid = kelompok(murid, (s) => { const u = umur(s.tanggal_lahir, per); return u === null ? null : u <= 5 ? "≤ 5 tahun" : u >= 13 ? "≥ 13 tahun" : `${u} tahun`; }, (s) => s.jk,
      ["≤ 5 tahun", "6 tahun", "7 tahun", "8 tahun", "9 tahun", "10 tahun", "11 tahun", "12 tahun", "≥ 13 tahun", "Belum diisi"]);
    const usiaGuru = kelompok(pendidik, (g) => { const u = umur(g.tanggal_lahir ?? null, per); return u === null ? null : u < 30 ? "< 30 tahun" : u < 40 ? "30–39 tahun" : u < 50 ? "40–49 tahun" : u < 56 ? "50–55 tahun" : "≥ 56 tahun"; }, (g) => g.jk,
      ["< 30 tahun", "30–39 tahun", "40–49 tahun", "50–55 tahun", "≥ 56 tahun", "Belum diisi"]);
    const mut = mutasi.data ?? [];
    const jkMut = (j: string) => mut.filter((x) => x.jenis === j).map((x) => peta.get(x.siswa_id)).filter(Boolean) as Siswa[];
    return {
      murid, pendidik, tendik, tugas,
      perRombel: muridRombel.map(({ r, m }) => ({ label: r.nama, L: m.filter((s) => s.jk === "L").length, P: m.filter((s) => s.jk === "P").length, lain: guru.data?.find((g) => g.id === r.wali_kelas_id)?.nama ?? "-" })),
      perTingkat: [1, 2, 3, 4, 5, 6].map((t) => {
        const m = muridRombel.filter((x) => x.r.tingkat === t).flatMap((x) => x.m);
        return { label: `Kelas ${t}`, L: m.filter((s) => s.jk === "L").length, P: m.filter((s) => s.jk === "P").length, lain: String(muridRombel.filter((x) => x.r.tingkat === t).length) };
      }).filter((b) => jumlah(b) || b.lain !== "0"),
      agama: kelompok(murid, (s) => s.agama, (s) => s.jk),
      usiaMurid,
      mutasi: ["masuk", "pindah", "keluar"].map((j) => ({ label: j === "masuk" ? "Murid masuk (pindahan)" : j === "pindah" ? "Pindah ke sekolah lain" : "Keluar / mengundurkan diri", L: jkMut(j).filter((s) => s.jk === "L").length, P: jkMut(j).filter((s) => s.jk === "P").length })),
      guruStatus: kelompok(pendidik, (g) => g.status_pegawai, (g) => g.jk, ["PNS", "PPPK", "GTT", "Honorer", "Lainnya", "Belum diisi"]),
      guruPendidikan: kelompok(pendidik, (g) => g.pendidikan, (g) => g.jk, ["S3", "S2", "S1", "D4", "D3", "D2", "D1", "SMA", "Belum diisi"]),
      guruSertifikasi: kelompok(pendidik, (g) => (g.sertifikasi ? "Sudah bersertifikat pendidik" : "Belum bersertifikat"), (g) => g.jk, ["Sudah bersertifikat pendidik", "Belum bersertifikat"]),
      guruTugas: [
        { label: "Kepala sekolah", L: 0, P: 0, n: pendidik.filter((g) => g.peran.includes("kepala_sekolah")) },
        { label: "Guru kelas (wali kelas)", L: 0, P: 0, n: pendidik.filter((g) => daftarRombel.some((r) => r.wali_kelas_id === g.id)) },
        { label: "Guru mapel", L: 0, P: 0, n: pendidik.filter((g) => !daftarRombel.some((r) => r.wali_kelas_id === g.id) && !g.peran.includes("kepala_sekolah")) },
      ].map(({ label, n }) => ({ label, L: n.filter((g) => g.jk === "L").length, P: n.filter((g) => g.jk === "P").length })),
      usiaGuru,
      tanpaJk: pendidik.filter((g) => !g.jk).length + murid.filter((s) => !s.jk).length,
    };
  }, [siswa.data, daftarRombel, anggota.data, guru.data, pengampu.data, mapel.data, mutasi.data, p.arsip, per]);

  const memuat = sekolah.isLoading || rombel.isLoading || anggota.isLoading || siswa.isLoading || guru.isLoading;
  const ta = p.tahunAjaran?.nama ?? "";
  const sk = sekolah.data;
  const jL = d.murid.filter((s) => s.jk === "L").length, jP = d.murid.filter((s) => s.jk === "P").length;
  const gL = d.pendidik.filter((g) => g.jk === "L").length, gP = d.pendidik.filter((g) => g.jk === "P").length;

  async function unduh() {
    const lembar = (nama: string, baris: Baris[], kolom = "Uraian", tambahan?: string) => ({
      nama, kolom: [{ judul: "No", kunci: "no", lebar: 6 }, { judul: kolom, kunci: "label", lebar: 34 }, ...(tambahan ? [{ judul: tambahan, kunci: "lain", lebar: 30 }] : []),
        { judul: "L", kunci: "L", lebar: 8 }, { judul: "P", kunci: "P", lebar: 8 }, { judul: "Jumlah", kunci: "J", lebar: 10 }],
      data: [...baris.map((b, i) => ({ no: i + 1, label: b.label, lain: b.lain ?? "", L: b.L, P: b.P, J: jumlah(b) })),
        { no: "", label: "Jumlah", lain: "", L: baris.reduce((a, b) => a + b.L, 0), P: baris.reduce((a, b) => a + b.P, 0), J: baris.reduce((a, b) => a + jumlah(b), 0) }],
    });
    await unduhExcel(`Statistik ${sk?.nama ?? "sekolah"} ${ta}`.replace(/\//g, "-"), [
      lembar("Murid per rombel", d.perRombel, "Rombel", "Wali kelas"),
      lembar("Murid per tingkat", d.perTingkat, "Tingkat", "Jumlah rombel"),
      lembar("Murid per agama", d.agama, "Agama"),
      lembar("Murid per usia", d.usiaMurid, "Usia"),
      lembar("Mutasi murid", d.mutasi, "Jenis mutasi"),
      lembar("Guru per status", d.guruStatus, "Status kepegawaian"),
      lembar("Guru per pendidikan", d.guruPendidikan, "Pendidikan terakhir"),
      lembar("Guru per tugas", d.guruTugas, "Tugas"),
      lembar("Guru per usia", d.usiaGuru, "Usia"),
      {
        nama: "Daftar guru",
        kolom: [{ judul: "No", kunci: "no", lebar: 6 }, { judul: "Nama", kunci: "nama", lebar: 30 }, { judul: "NIP", kunci: "nip", lebar: 22 }, { judul: "L/P", kunci: "jk", lebar: 6 },
          { judul: "Status", kunci: "st", lebar: 10 }, { judul: "Pendidikan", kunci: "pd", lebar: 11 }, { judul: "Golongan", kunci: "gol", lebar: 10 },
          { judul: "Sertifikasi", kunci: "sf", lebar: 11 }, { judul: "Tugas", kunci: "tg", lebar: 44 }],
        data: d.pendidik.map((g, i) => ({ no: i + 1, nama: g.nama, nip: g.nip ?? "", jk: g.jk ?? "", st: g.status_pegawai ?? "", pd: g.pendidikan ?? "", gol: g.golongan ?? "", sf: g.sertifikasi ? "Sudah" : "Belum", tg: d.tugas(g) })),
      },
    ], [`Statistik ${sk?.nama ?? ""} · Tahun ajaran ${ta} · per ${tanggalPanjang(per)}. Usia dihitung per tanggal itu.`]);
  }

  return (
    <>
      <KepalaHalaman judul="Statistik sekolah" sub={`Tahun ajaran ${ta}${p.arsip ? " (arsip)" : ""}`} />
      <main className="isi">
        {memuat ? <Memuat /> : (
          <>
            <div className="kisi-statistik">
              <UbinStat ikon={Users} warna="biru" nilai={d.murid.length} label={`Murid · L ${jL} / P ${jP}`} />
              <UbinStat ikon={GraduationCap} warna="hijau" nilai={d.pendidik.length} label={`Guru · L ${gL} / P ${gP}`} />
              <UbinStat ikon={School} warna="oranye" nilai={daftarRombel.length} label={`Rombel · rata-rata ${daftarRombel.length ? Math.round(d.murid.length / daftarRombel.length) : 0} murid`} />
              <UbinStat ikon={BarChart3} warna="ungu" nilai={d.pendidik.length ? `1 : ${Math.round(d.murid.length / d.pendidik.length)}` : "-"} label="Rasio guru : murid" />
            </div>
            {d.tanpaJk > 0 && <p className="kecil-teks redup" style={{ margin: 0 }}>{d.tanpaJk} murid/guru belum diisi jenis kelaminnya.</p>}
            <div className="baris-tombol">
              <button className="tombol utama" onClick={() => setLihat(true)}><Eye size={20} /> Pratinjau & cetak</button>
              <button className="tombol kedua" onClick={unduh}><Download size={20} /> Unduh Excel</button>
            </div>
            <div className="kisi-tabel-stat">
              {([
                ["Murid per rombel", "Rombel", d.perRombel], ["Murid per tingkat", "Tingkat", d.perTingkat], ["Murid per agama", "Agama", d.agama],
                ["Murid per usia", "Usia", d.usiaMurid], ["Mutasi murid", "Jenis", d.mutasi], ["Guru per status", "Status", d.guruStatus],
                ["Guru per pendidikan", "Pendidikan", d.guruPendidikan], ["Guru per sertifikasi", "Sertifikasi", d.guruSertifikasi],
                ["Guru per tugas", "Tugas", d.guruTugas], ["Guru per usia", "Usia", d.usiaGuru],
              ] as [string, string, Baris[]][]).map(([j, k, b]) => <TabelLayar key={j} judul={j} kolom={k} baris={b} />)}
            </div>
            {lihat && (
              <JendelaCetak judul="Pratinjau: Statistik sekolah" kertas={kertas} tutup={() => setLihat(false)}
                gaya={{ ["--lebar" as string]: `${kw}mm`, ["--tinggi" as string]: `${kh}mm`, ["--margin" as string]: margin }}
                aksi={<AksiCetak ikon={<FileSpreadsheet size={22} />} label="Unduh Excel" warna="hijau" onClick={unduh} />}>
                <section className="halaman-cetak">
                  {sk && <Kop sekolah={sk} />}
                  <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", margin: "4mm 0 1mm" }}>STATISTIK KEADAAN MURID DAN GURU</div>
                  <div style={{ textAlign: "center", marginBottom: "4mm" }}>Tahun Ajaran {ta} · keadaan per {tanggalPanjang(per)}</div>
                  <table className="tabel-cetak" style={{ marginBottom: "5mm" }}>
                    <tbody>
                      <tr><td>Jumlah rombongan belajar</td><td className="tengah">{daftarRombel.length}</td><td>Jumlah murid</td><td className="tengah">{d.murid.length} (L {jL}, P {jP})</td></tr>
                      <tr><td>Jumlah guru</td><td className="tengah">{d.pendidik.length} (L {gL}, P {gP})</td><td>Tenaga kependidikan/operator</td><td className="tengah">{d.tendik.length}</td></tr>
                    </tbody>
                  </table>
                  <Tabel judul="A. Murid per rombongan belajar" kolom="Rombel" tambahan="Wali kelas" baris={d.perRombel} />
                  <Tabel judul="B. Murid per tingkat" kolom="Tingkat" tambahan="Rombel" baris={d.perTingkat} />
                  <Tabel judul="C. Murid per agama" kolom="Agama" baris={d.agama} />
                  <Tabel judul="D. Murid per usia" kolom="Usia" baris={d.usiaMurid} />
                  <Tabel judul="E. Mutasi murid tahun ajaran ini" kolom="Jenis" baris={d.mutasi} />
                </section>
                <section className="halaman-cetak">
                  <Tabel judul="F. Guru per status kepegawaian" kolom="Status" baris={d.guruStatus} />
                  <Tabel judul="G. Guru per pendidikan terakhir" kolom="Pendidikan" baris={d.guruPendidikan} />
                  <Tabel judul="H. Guru per sertifikasi" kolom="Sertifikasi" baris={d.guruSertifikasi} />
                  <Tabel judul="I. Guru per tugas" kolom="Tugas" baris={d.guruTugas} />
                  <Tabel judul="J. Guru per usia" kolom="Usia" baris={d.usiaGuru} />
                </section>
                <section className="halaman-cetak">
                  <div className="judul-bagian">K. Daftar guru</div>
                  <table className="tabel-cetak" style={{ marginBottom: "6mm" }}>
                    <thead><tr><th>No</th><th>Nama / NIP</th><th>L/P</th><th>Status</th><th>Pend.</th><th>Gol.</th><th>Serti- fikasi</th><th>Tugas</th></tr></thead>
                    <tbody>
                      {d.pendidik.map((g, i) => (
                        <tr key={g.id}>
                          <td className="tengah">{i + 1}</td><td>{g.nama}<br /><span style={{ fontSize: "9pt" }}>{g.nip ? `NIP ${g.nip}` : "-"}</span></td>
                          <td className="tengah">{g.jk ?? "-"}</td><td className="tengah">{g.status_pegawai ?? "-"}</td><td className="tengah">{g.pendidikan ?? "-"}</td>
                          <td className="tengah">{g.golongan ?? "-"}</td><td className="tengah">{g.sertifikasi ? "Sudah" : "Belum"}</td><td style={{ fontSize: "9.5pt" }}>{d.tugas(g)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "flex-end" }}>
                    <TandaTangan atas={`${sk?.kabupaten?.replace(/^Kab(upaten)?\.?\s*/i, "") || ""}, ${tanggalPanjang(per)}`} jabatan="Kepala Sekolah," nama={sk?.kepala_nama ?? ""} nip={sk?.kepala_nip ?? null} />
                  </div>
                </section>
              </JendelaCetak>
            )}
          </>
        )}
      </main>
    </>
  );
}
