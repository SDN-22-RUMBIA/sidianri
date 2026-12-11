// Rapor Kurikulum Merdeka: Sampul, Identitas Murid, Laporan Hasil Belajar (A–F), Grafik Capaian Belajar.
import { Halaman, type MetaHalaman } from "./Halaman";
export { Halaman };
import { useSekolah } from "../lib/data";
import type { ReactNode } from "react";
import { teksKeputusan } from "../lib/keputusan";
import { useGambar } from "../lib/gambar";
import { judulNomor, nomorMurid, romawi, tanggalPanjang } from "../lib/format";
import type { MapelKelas, MuridKelas } from "../lib/kelas";
import type { Ekskul, NilaiAkhir, NilaiEkskul, Rapor, Rombel, Sekolah, Semester, TahunAjaran } from "../lib/types";
import { Kop } from "../components/Kop";

export interface KonteksRapor {
  sekolah: Sekolah;
  rombel: Rombel;
  semester: Semester;
  tahunAjaran: TahunAjaran;
  mapel: MapelKelas[];
  nilai: NilaiAkhir[];
  rapor: Rapor[];
  ekskul: Ekskul[];
  nilaiEkskul: NilaiEkskul[];
  semuaMurid: MuridKelas[];
  wali: { nama: string; nip: string | null } | null;
  tempat: string;
  tanggal: string | null;
  denganKop: boolean;
  /** cetak nilai di bawah KKTP dengan warna merah */
  tandaiMerah?: boolean;
}

/** Gaya sel nilai: merah bila di bawah KKTP dan pilihan tandai merah menyala. */
export const gayaNilai = (k: Pick<KonteksRapor, "tandaiMerah">, v: number | null | undefined, kktp: number) =>
  k.tandaiMerah && v !== null && v !== undefined && v < kktp ? { color: "#C62828", fontWeight: 700 } : undefined;

const strip = (v?: string | number | null) => (v === null || v === undefined || v === "" ? "-" : String(v));
const ANGKA_KATA = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam"];

export function alamatMurid(s: MuridKelas) {
  const rtrw = s.rt || s.rw ? `RT ${s.rt ?? "-"}/RW ${s.rw ?? "-"}` : "";
  return [s.alamat, rtrw, s.dusun && `Dsn. ${s.dusun}`, s.desa && `Desa/Kel. ${s.desa}`, s.kecamatan && `Kec. ${s.kecamatan}`].filter(Boolean).join(", ") || "-";
}

export function pejabat(k: KonteksRapor, s: MuridKelas) {
  const r = k.rapor.find((x) => x.siswa_id === s.id);
  const final = r?.status === "final";
  return {
    waliNama: (final && r?.wali_nama) || k.wali?.nama || "",
    waliNip: (final && r?.wali_nip) || k.wali?.nip || "",
    kepsekNama: (final && r?.kepsek_nama) || k.sekolah.kepala_nama || "",
    kepsekNip: (final && r?.kepsek_nip) || k.sekolah.kepala_nip || "",
    tanggal: k.tanggal || (final ? r?.tanggal_rapor : null) || k.semester.tanggal_rapor,
  };
}

/** Ruang stempel di kiri tanda tangan kepala sekolah (± 2 cm). */
export const RUANG_STEMPEL = "20mm";

/**
 * Ruang tanda tangan. Untuk kepala sekolah: bila kepala sekolah menyalakan tanda tangan digital
 * (Pantauan), gambar tanda tangan dan stempel ikut tercetak; stempel menindih sisi kiri tanda tangan.
 */
export function AreaTtd({ kepsek = false, tinggi = "20mm" }: { kepsek?: boolean; tinggi?: string }) {
  const sk = useSekolah();
  const aktif = kepsek && Boolean(sk.data?.ttd_digital);
  const ttd = useGambar(aktif ? sk.data?.ttd_kepsek_path : null);
  const stempel = useGambar(aktif ? sk.data?.stempel_path : null);
  if (!aktif || (!ttd && !stempel)) return <div style={{ height: tinggi }} />;
  return (
    <div style={{ height: tinggi, position: "relative" }}>
      {stempel && <img src={stempel} alt="" style={{ position: "absolute", left: "-18mm", top: "-4mm", height: "28mm", opacity: 0.9 }} />}
      {ttd && <img src={ttd} alt="" style={{ position: "absolute", left: "2mm", top: "0", height: tinggi, maxWidth: "55mm", objectFit: "contain" }} />}
    </div>
  );
}

export function TandaTangan({ atas, jabatan, nama, nip }: { atas?: string; jabatan: string; nama: string; nip?: string | null }) {
  const kepsek = /kepala sekolah/i.test(jabatan);
  return (
    <div style={{ textAlign: "left", display: "inline-block", minWidth: "62mm", paddingLeft: kepsek ? RUANG_STEMPEL : undefined }}>
      {atas && <div>{atas}</div>}
      <div>{jabatan}</div>
      <AreaTtd kepsek={kepsek} />
      <div style={{ fontWeight: 700, textDecoration: "underline" }}>{nama || "...................................."}</div>
      {nip !== undefined && <div>NIP. {nip || "-"}</div>}
    </div>
  );
}

/** Data kepala/kaki halaman untuk lembar milik satu murid. */
export const metaMurid = (k: Pick<KonteksRapor, "rombel">, s: Pick<MuridKelas, "id" | "nama" | "nisn" | "nis">): MetaHalaman => {
  const n = nomorMurid(s);
  return { murid: s.nama, nomor: n.nilai === "-" ? undefined : `${n.label} ${n.nilai}`, kelas: `Kelas ${k.rombel.nama}`, grup: s.id };
};

/* ── 1. Sampul ───────────────────────────────────────────── */
export function Sampul({ k, s }: { k: KonteksRapor; s: MuridKelas }) {
  const logo = useGambar(k.sekolah.logo_path);
  const kotak = { border: "1.5px solid #000", padding: "4mm 6mm", fontSize: "13pt", fontWeight: 700, textAlign: "center" as const, margin: "2mm auto 0", width: "120mm" };
  return (
    <Halaman kelas="sampul" meta={metaMurid(k, s)}>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "7mm", paddingTop: "12mm" }}>
        <div style={{ fontSize: "18pt", fontWeight: 700, letterSpacing: 1 }}>LAPORAN HASIL BELAJAR</div>
        <div style={{ fontSize: "16pt", fontWeight: 700 }}>RAPOR MURID</div>
        <div style={{ fontSize: "14pt", fontWeight: 700 }}>SEKOLAH DASAR<br />(SD)</div>
        <div style={{ height: "50mm", display: "flex", alignItems: "center", justifyContent: "center", margin: "6mm 0" }}>
          {logo ? <img src={logo} alt="" style={{ maxHeight: "50mm", maxWidth: "60mm" }} /> : <div style={{ width: "45mm", height: "45mm", border: "1px dashed #999" }} />}
        </div>
        <div>
          <div style={{ fontSize: "12pt" }}>Nama Murid</div>
          <div style={kotak}>{s.nama.toUpperCase()}</div>
        </div>
        <div>
          <div style={{ fontSize: "12pt" }}>{nomorMurid(s).label}</div>
          <div style={kotak}>{nomorMurid(s).nilai}</div>
        </div>
        <div style={{ marginTop: "18mm", fontSize: "14pt", fontWeight: 700 }}>{k.sekolah.nama.toUpperCase()}</div>
        <div style={{ fontSize: "12pt", fontWeight: 700, lineHeight: 1.4 }}>KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH<br />REPUBLIK INDONESIA</div>
      </div>
    </Halaman>
  );
}

/* ── 2. Identitas Murid ──────────────────────────────────── */
export function Identitas({ k, s }: { k: KonteksRapor; s: MuridKelas }) {
  const foto = useGambar(s.foto_path);
  const p = pejabat(k, s);
  const baris: [string, string, ReactNode][] = [
    ["1.", "Nama Lengkap Murid", s.nama],
    ["2.", nomorMurid(s).label, nomorMurid(s).nilai],
    ["3.", "Tempat, Tanggal Lahir", `${strip(s.tempat_lahir)}, ${s.tanggal_lahir ? tanggalPanjang(s.tanggal_lahir) : "-"}`],
    ["4.", "Jenis Kelamin", s.jk === "L" ? "Laki-laki" : s.jk === "P" ? "Perempuan" : "-"],
    ["5.", "Agama", strip(s.agama)],
    ["6.", "Pendidikan Sebelumnya", strip(s.pendidikan_sebelumnya)],
    ["7.", "Alamat Murid", alamatMurid(s)],
    ["8.", "Nama Orang Tua", ""],
    ["", "a. Ayah", strip(s.nama_ayah)],
    ["", "b. Ibu", strip(s.nama_ibu)],
    ["9.", "Pekerjaan Orang Tua", ""],
    ["", "a. Ayah", strip(s.pekerjaan_ayah)],
    ["", "b. Ibu", strip(s.pekerjaan_ibu)],
    ["10.", "Alamat Orang Tua", strip(s.alamat_ortu ?? alamatMurid(s))],
    ["11.", "Wali Murid", ""],
    ["", "a. Nama", strip(s.nama_wali)],
    ["", "b. Pekerjaan", strip(s.pekerjaan_wali)],
    ["", "c. Alamat", strip(s.alamat_wali)],
  ];
  return (
    <Halaman meta={metaMurid(k, s)}>
      <div style={{ textAlign: "center", fontSize: "14pt", fontWeight: 700, marginBottom: "8mm" }}>IDENTITAS MURID</div>
      <table className="tabel-identitas">
        <tbody>
          {baris.map(([no, label, isi], i) => (
            <tr key={i}>
              <td style={{ width: "9mm" }}>{no}</td>
              <td style={{ width: "62mm", paddingLeft: no ? 0 : "5mm" }}>{label}</td>
              <td style={{ width: "4mm" }}>{isi === "" ? "" : ":"}</td>
              <td>{isi}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginTop: "14mm", paddingLeft: "20mm" }}>
        <div style={{ width: "30mm", height: "40mm", border: "1px solid #000", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", fontSize: "9pt", color: "#555" }}>
          {foto ? <img src={foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "Pas foto 3 × 4"}
        </div>
        <TandaTangan atas={`${k.tempat}, ${tanggalPanjang(p.tanggal)}`} jabatan="Kepala Sekolah," nama={p.kepsekNama} nip={p.kepsekNip} />
      </div>
    </Halaman>
  );
}

function KepalaLaporan({ k, s }: { k: KonteksRapor; s: MuridKelas }) {
  const kiri: [string, string][] = [
    ["Nama Murid", s.nama], [nomorMurid(s).label, nomorMurid(s).nilai], ["Sekolah", k.sekolah.nama],
    ["Alamat", [k.sekolah.alamat, k.sekolah.desa, `Kec. ${k.sekolah.kecamatan ?? "-"}`, `Kab. ${k.sekolah.kabupaten ?? "-"}`].filter(Boolean).join(", ")],
  ];
  const kanan: [string, string][] = [
    ["Kelas", `${romawi(k.rombel.tingkat)} (${ANGKA_KATA[k.rombel.tingkat]}) / ${k.rombel.nama.replace(/^([IVX]+|\d+)\s*/, "") || k.rombel.nama}`],
    ["Fase", k.rombel.fase], ["Semester", k.semester.nomor === 1 ? "1 (Ganjil)" : "2 (Genap)"], ["Tahun Pelajaran", k.tahunAjaran.nama],
  ];
  return (
    <>
      {k.denganKop && <div style={{ marginBottom: "4mm" }}><Kop sekolah={k.sekolah} skala={0.9} /></div>}
      <table className="kepala-laporan">
        <tbody>
          {kiri.map(([a, b], i) => (
            <tr key={a}>
              <td style={{ width: "28mm" }}>{a}</td><td style={{ width: "3mm" }}>:</td><td>{b}</td>
              <td style={{ width: "33mm", paddingLeft: "4mm", whiteSpace: "nowrap" }}>{kanan[i][0]}</td><td style={{ width: "3mm" }}>:</td><td style={{ width: "32mm" }}>{kanan[i][1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ borderTop: "1.5px solid #000", margin: "2mm 0 4mm" }} />
    </>
  );
}

/* ── 3. Laporan Hasil Belajar ────────────────────────────── */
export function HasilBelajar({ k, s }: { k: KonteksRapor; s: MuridKelas }) {
  const r = k.rapor.find((x) => x.siswa_id === s.id);
  const p = pejabat(k, s);
  const ek = k.nilaiEkskul.filter((n) => n.siswa_id === s.id && Boolean(n.predikat || n.keterangan));
  return (
    <Halaman meta={metaMurid(k, s)}>
      <KepalaLaporan k={k} s={s} />
      <div style={{ textAlign: "center", fontSize: "13pt", fontWeight: 700, margin: "2mm 0 4mm" }}>LAPORAN HASIL BELAJAR</div>

      <div className="judul-bagian">A. Intrakurikuler</div>
      <table className="tabel-cetak">
        <thead>
          <tr><th style={{ width: "9mm" }}>No</th><th style={{ width: "52mm" }}>Mata Pelajaran</th><th style={{ width: "18mm" }}>Nilai Akhir</th><th>Capaian Kompetensi</th></tr>
        </thead>
        <tbody>
          {k.mapel.map((m, i) => {
            const n = k.nilai.find((x) => x.siswa_id === s.id && x.mapel_id === m.id);
            return (
              <tr key={m.id}>
                <td className="tengah">{i + 1}</td><td>{m.nama}</td><td className="tengah" style={gayaNilai(k, n?.nilai, m.kktpEfektif)}>{strip(n?.nilai)}</td>
                <td style={{ textAlign: "justify" }}>{n?.capaian ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="tanpa-pecah">
        <div className="judul-bagian">B. Kokurikuler</div>
        <div className="kotak-teks">{r?.kokurikuler || "-"}</div>
      </div>

      <div className={ek.length <= 8 ? "tanpa-pecah" : undefined}>
      <div className="judul-bagian">C. Ekstrakurikuler</div>
      <table className="tabel-cetak">
        <thead><tr><th style={{ width: "9mm" }}>No</th><th style={{ width: "52mm" }}>Ekstrakurikuler</th><th>Keterangan</th></tr></thead>
        <tbody>
          {ek.length === 0 ? (
            <tr><td className="tengah">1</td><td>-</td><td>-</td></tr>
          ) : ek.map((n, i) => (
            <tr key={n.id}><td className="tengah">{i + 1}</td><td>{k.ekskul.find((e) => e.id === n.ekskul_id)?.nama}</td><td>{n.keterangan ?? n.predikat}</td></tr>
          ))}
        </tbody>
      </table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "70mm 1fr", gap: "6mm", alignItems: "start" }} className="tanpa-pecah">
        <div>
          <div className="judul-bagian">D. Ketidakhadiran</div>
          <table className="tabel-cetak">
            <tbody>
              <tr><td>Sakit</td><td className="tengah" style={{ width: "22mm" }}>{r?.sakit ? `${r.sakit} hari` : "-"}</td></tr>
              <tr><td>Izin</td><td className="tengah">{r?.izin ? `${r.izin} hari` : "-"}</td></tr>
              <tr><td>Tanpa Keterangan</td><td className="tengah">{r?.alpa ? `${r.alpa} hari` : "-"}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <div className="judul-bagian">E. Catatan Wali Kelas</div>
          <div className="kotak-teks" style={{ minHeight: "22mm" }}>{r?.catatan_wali || ""}</div>
        </div>
      </div>

      {k.semester.nomor === 2 && (
        <div className="tanpa-pecah">
          <div className="judul-bagian">Keputusan</div>
          <div className="kotak-teks">
            Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan:{" "}
            <strong>{teksKeputusan(r?.keputusan ?? null, k.rombel.tingkat) ?? "…………………………"}</strong>
          </div>
        </div>
      )}

      <div className="tanpa-pecah">
        <div className="judul-bagian">F. Tanggapan Orang Tua/Wali Murid</div>
        <div className="kotak-teks" style={{ minHeight: "20mm" }} />
      </div>

      <div className="tanpa-pecah" style={{ marginTop: "6mm" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <TandaTangan atas={"\u00a0"} jabatan="Orang Tua/Wali Murid," nama="" />
          <TandaTangan atas={`${k.tempat}, ${tanggalPanjang(p.tanggal)}`} jabatan="Wali Kelas," nama={p.waliNama} nip={p.waliNip} />
        </div>
        <div style={{ textAlign: "center", marginTop: "4mm" }}>
          <TandaTangan atas="Mengetahui," jabatan="Kepala Sekolah," nama={p.kepsekNama} nip={p.kepsekNip} />
        </div>
      </div>
    </Halaman>
  );
}

/* ── 4. Grafik Capaian Belajar ───────────────────────────── */
export function Grafik({ k, s }: { k: KonteksRapor; s: MuridKelas }) {
  const data = k.mapel.map((m) => {
    const semua = k.nilai.filter((n) => n.mapel_id === m.id && n.nilai !== null && k.semuaMurid.some((x) => x.id === n.siswa_id)).map((n) => n.nilai as number);
    const rata = semua.length ? semua.reduce((a, b) => a + b, 0) / semua.length : 0;
    const milik = k.nilai.find((n) => n.siswa_id === s.id && n.mapel_id === m.id)?.nilai ?? null;
    return { m, label: m.singkatan || m.kode || m.nama.slice(0, 8), nilai: milik, rata };
  });
  const W = 640, H = 300, kiri = 34, bawah = 46, atas = 14;
  const lebarKel = (W - kiri - 10) / Math.max(data.length, 1);
  const y = (v: number) => atas + (H - atas - bawah) * (1 - v / 100);
  const ada = data.filter((d) => d.nilai !== null) as (typeof data[number] & { nilai: number })[];
  const urut = [...ada].sort((a, b) => b.nilai - a.nilai);
  const rataMurid = ada.length ? Math.round(ada.reduce((a, b) => a + b.nilai, 0) / ada.length) : null;
  const pgl = s.nama_panggilan || s.nama.split(" ")[0];
  return (
    <Halaman meta={metaMurid(k, s)}>
      <KepalaLaporan k={k} s={s} />
      <div style={{ textAlign: "center", fontSize: "13pt", fontWeight: 700, margin: "2mm 0 4mm" }}>GRAFIK CAPAIAN BELAJAR</div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img" aria-label="Grafik nilai murid dibanding rata-rata kelas">
        {[0, 20, 40, 60, 80, 100].map((v) => (
          <g key={v}>
            <line x1={kiri} x2={W - 6} y1={y(v)} y2={y(v)} stroke="#d0d0d0" strokeWidth={0.8} />
            <text x={kiri - 6} y={y(v) + 4} fontSize={11} textAnchor="end" fill="#333">{v}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = kiri + i * lebarKel + lebarKel * 0.15;
          const lb = lebarKel * 0.33;
          return (
            <g key={d.m.id}>
              {d.nilai !== null && <rect x={x0} y={y(d.nilai)} width={lb} height={y(0) - y(d.nilai)} fill="#1E5AA8" />}
              {d.nilai !== null && <text x={x0 + lb / 2} y={y(d.nilai) - 3} fontSize={10} textAnchor="middle" fill={k.tandaiMerah && d.nilai < d.m.kktpEfektif ? "#C62828" : "#000"} fontWeight={k.tandaiMerah && d.nilai < d.m.kktpEfektif ? 700 : 400}>{d.nilai}</text>}
              <rect x={x0 + lb + 2} y={y(d.rata)} width={lb} height={y(0) - y(d.rata)} fill="#FFB52E" />
              <text x={x0 + lb + 2 + lb / 2} y={y(d.rata) - 3} fontSize={10} textAnchor="middle" fill="#000">{Math.round(d.rata)}</text>
              <text x={kiri + i * lebarKel + lebarKel / 2} y={H - bawah + 16} fontSize={11} textAnchor="middle" fill="#000">{d.label}</text>
            </g>
          );
        })}
        <rect x={W / 2 - 150} y={H - 18} width={12} height={12} fill="#1E5AA8" />
        <text x={W / 2 - 133} y={H - 8} fontSize={12}>Nilai {pgl}</text>
        <rect x={W / 2 + 10} y={H - 18} width={12} height={12} fill="#FFB52E" />
        <text x={W / 2 + 27} y={H - 8} fontSize={12}>Rata-rata kelas</text>
      </svg>
      <table className="tabel-cetak" style={{ marginTop: "4mm" }}>
        <thead><tr><th style={{ width: "9mm" }}>No</th><th>Mata Pelajaran</th><th style={{ width: "24mm" }}>Nilai</th><th style={{ width: "30mm" }}>Rata-rata Kelas</th></tr></thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={d.m.id}><td className="tengah">{i + 1}</td><td>{d.m.nama}</td><td className="tengah">{strip(d.nilai)}</td><td className="tengah">{d.rata ? d.rata.toFixed(1).replace(".", ",") : "-"}</td></tr>
          ))}
        </tbody>
      </table>
      {urut.length >= 2 && (
        <div className="kotak-teks" style={{ marginTop: "4mm" }}>
          <strong>Catatan capaian:</strong> Capaian Ananda {pgl} paling menonjol pada {urut.slice(0, 2).map((d) => d.m.nama).join(" dan ")}.
          {urut.length >= 4 && <> Pendampingan lebih lanjut dianjurkan pada {urut.slice(-2).map((d) => d.m.nama).join(" dan ")}.</>}
          {rataMurid !== null && <> Rata-rata nilai akhir {rataMurid}.</>}
        </div>
      )}
    </Halaman>
  );
}

/* ── Leger nilai kelas ───────────────────────────────────── */
const SINGKAT_PREDIKAT: Record<string, string> = { "Sangat Baik": "SB", Baik: "B", Cukup: "C", "Perlu Bimbingan": "PB" };

/** Data leger: nilai semua mapel, jumlah, rata-rata, peringkat, ketidakhadiran, dan ekskul tiap murid. */
export function hitungLeger(k: KonteksRapor) {
  const baris = k.semuaMurid.map((s) => {
    const n = k.mapel.map((m) => k.nilai.find((x) => x.siswa_id === s.id && x.mapel_id === m.id)?.nilai ?? null);
    const isi = n.filter((x): x is number => x !== null);
    const jumlah = isi.reduce((a, b) => a + b, 0);
    const r = k.rapor.find((x) => x.siswa_id === s.id);
    const ekskul = k.nilaiEkskul.filter((x) => x.siswa_id === s.id && x.predikat)
      .map((x) => `${k.ekskul.find((e) => e.id === x.ekskul_id)?.nama ?? "Ekskul"} (${SINGKAT_PREDIKAT[x.predikat!] ?? x.predikat})`).join(", ");
    return { s, n, jumlah, rata: isi.length ? jumlah / isi.length : 0, r, ekskul };
  });
  const urut = [...baris].sort((a, b) => b.jumlah - a.jumlah).map((b) => b.s.id);
  const peringkat = (id: string) => (baris.find((b) => b.s.id === id)?.jumlah ? urut.indexOf(id) + 1 : null);
  const rataMapel = k.mapel.map((_, j) => {
    const v = baris.map((b) => b.n[j]).filter((x): x is number => x !== null);
    return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null;
  });
  return { baris, peringkat, rataMapel };
}

export function Leger({ k }: { k: KonteksRapor }) {
  const { baris, peringkat: rank, rataMapel } = hitungLeger(k);
  const p = k.semuaMurid[0] ? pejabat(k, k.semuaMurid[0]) : null;
  return (
    <Halaman kelas="lanskap" meta={{ kelas: `Kelas ${k.rombel.nama}` }}>
      {k.denganKop && <div style={{ marginBottom: "3mm" }}><Kop sekolah={k.sekolah} skala={0.8} /></div>}
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12pt" }}>LEGER NILAI KELAS {k.rombel.nama}</div>
      <div style={{ textAlign: "center", marginBottom: "3mm" }}>Semester {k.semester.nomor} Tahun Pelajaran {k.tahunAjaran.nama}</div>
      <table className="tabel-cetak leger">
        <thead>
          <tr>
            <th rowSpan={2}>No</th><th rowSpan={2}>{judulNomor(k.semuaMurid)}</th><th rowSpan={2}>Nama Murid</th>
            <th colSpan={k.mapel.length}>Nilai Akhir</th>
            <th rowSpan={2}>Jml</th><th rowSpan={2}>Rata</th><th rowSpan={2}>Rank</th><th colSpan={3}>Ketidakhadiran</th><th rowSpan={2}>Ekstrakurikuler</th>
          </tr>
          <tr>
            {k.mapel.map((m) => <th key={m.id}>{m.singkatan || m.kode}</th>)}
            <th>S</th><th>I</th><th>A</th>
          </tr>
        </thead>
        <tbody>
          {baris.map((b, i) => (
            <tr key={b.s.id}>
              <td className="tengah">{b.s.no_absen ?? i + 1}</td><td>{nomorMurid(b.s).nilai}</td><td style={{ whiteSpace: "nowrap" }}>{b.s.nama}</td>
              {b.n.map((v, j) => <td key={j} className="tengah" style={gayaNilai(k, v, k.mapel[j].kktpEfektif)}>{strip(v)}</td>)}
              <td className="tengah">{b.jumlah || "-"}</td><td className="tengah">{b.rata ? b.rata.toFixed(1).replace(".", ",") : "-"}</td>
              <td className="tengah">{rank(b.s.id) ?? "-"}</td>
              <td className="tengah">{b.r?.sakit || "-"}</td><td className="tengah">{b.r?.izin || "-"}</td><td className="tengah">{b.r?.alpa || "-"}</td>
              <td style={{ fontSize: "8pt" }}>{b.ekskul || "-"}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={3} style={{ fontWeight: 700 }}>Rata-rata kelas</td>
            {rataMapel.map((v, j) => <td key={j} className="tengah" style={gayaNilai(k, v, k.mapel[j].kktpEfektif)}>{v !== null ? v.toFixed(1).replace(".", ",") : "-"}</td>)}
            <td colSpan={7} />
          </tr>
        </tbody>
      </table>
      <div style={{ fontSize: "8.5pt", marginTop: "1.5mm" }}>Predikat ekstrakurikuler: SB = Sangat Baik, B = Baik, C = Cukup, PB = Perlu Bimbingan.{k.tandaiMerah ? " Angka merah = di bawah KKTP." : ""}</div>
      {p && (
        <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "6mm" }}>
          <TandaTangan atas="Mengetahui," jabatan="Kepala Sekolah," nama={p.kepsekNama} nip={p.kepsekNip} />
          <TandaTangan atas={`${k.tempat}, ${tanggalPanjang(p.tanggal)}`} jabatan="Wali Kelas," nama={p.waliNama} nip={p.waliNip} />
        </div>
      )}
    </Halaman>
  );
}
