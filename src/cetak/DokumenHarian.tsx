// Daftar hadir bulanan, blangko daftar hadir, dan rekap jurnal mengajar (siap cetak).
import { AreaTtd } from "./DokumenRapor";
import { Kop } from "../components/Kop";
import { judulNomor, nomorMurid, tanggalPanjang } from "../lib/format";
import { hariAktif, hariAktifBelajar, keDate } from "../lib/tanggal";
import type { MuridKelas } from "../lib/kelas";
import type { Absensi, Jurnal, Rombel, Sekolah, Semester, TahunAjaran } from "../lib/types";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI1 = ["M", "S", "S", "R", "K", "J", "S"];

function Ttd({ kiri, kanan }: { kiri: { jabatan: string; nama: string; nip?: string | null }; kanan: { atas: string; jabatan: string; nama: string; nip?: string | null } }) {
  const blok = (atas: string | null, j: string, n: string, nip?: string | null) => (
    <div style={{ minWidth: "62mm", paddingLeft: /kepala sekolah/i.test(j) ? "20mm" : undefined }}>
      {atas && <div>{atas}</div>}
      <div>{j}</div>
      <AreaTtd kepsek={/kepala sekolah/i.test(j)} tinggi="18mm" />
      <div style={{ fontWeight: 700, textDecoration: "underline" }}>{n || "...................................."}</div>
      <div>NIP. {nip || "-"}</div>
    </div>
  );
  return (
    <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "6mm" }}>
      {blok("Mengetahui,", kiri.jabatan, kiri.nama, kiri.nip)}
      {blok(kanan.atas, kanan.jabatan, kanan.nama, kanan.nip)}
    </div>
  );
}

export interface KonteksHarian {
  sekolah: Sekolah;
  rombel: Rombel;
  semester: Semester;
  tahunAjaran: TahunAjaran;
  murid: MuridKelas[];
  bulan: string; // yyyy-mm
  libur: Set<string>;
  tempat: string;
  tanggal: string | null;
  denganKop: boolean;
  wali: { nama: string; nip: string | null } | null;
}

export function DaftarHadir({ k, absensi, blangko }: { k: KonteksHarian; absensi: Absensi[]; blangko: boolean }) {
  const [y, m] = k.bulan.split("-").map(Number);
  const jumlahHari = new Date(y, m, 0).getDate();
  const hari = Array.from({ length: jumlahHari }, (_, i) => `${k.bulan}-${String(i + 1).padStart(2, "0")}`);
  const tidakEfektif = (t: string) => !hariAktifBelajar(t, hariAktif(k.sekolah), k.libur);
  const peta = new Map(absensi.map((a) => [`${a.siswa_id}|${a.tanggal}`, a.status]));
  const tandai = (s: string) => (s === "H" ? "•" : s);
  return (
    <section className="halaman-cetak lanskap">
      {k.denganKop && <div style={{ marginBottom: "3mm" }}><Kop sekolah={k.sekolah} skala={0.75} /></div>}
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12pt" }}>{blangko ? "DAFTAR HADIR MURID" : "REKAP DAFTAR HADIR MURID"}</div>
      <div style={{ textAlign: "center", marginBottom: "3mm" }}>
        Kelas {k.rombel.nama} · Bulan {BULAN[m - 1]} {y} · Semester {k.semester.nomor} Tahun Pelajaran {k.tahunAjaran.nama}
      </div>
      <table className="tabel-cetak leger">
        <thead>
          <tr>
            <th rowSpan={2}>No</th><th rowSpan={2}>Nama Murid</th><th rowSpan={2}>L/P</th>
            <th colSpan={jumlahHari}>Tanggal</th>
            {!blangko && <th colSpan={4}>Jumlah</th>}
          </tr>
          <tr>
            {hari.map((t) => (
              <th key={t} style={{ minWidth: "5.2mm", background: tidakEfektif(t) ? "#d9d9d9" : undefined }}>
                <div style={{ fontSize: "6.5pt", fontWeight: 400 }}>{HARI1[keDate(t).getDay()]}</div>{Number(t.slice(8))}
              </th>
            ))}
            {!blangko && <><th>H</th><th>S</th><th>I</th><th>A</th></>}
          </tr>
        </thead>
        <tbody>
          {k.murid.map((s, i) => {
            const milik = hari.map((t) => peta.get(`${s.id}|${t}`));
            const n = (x: string) => milik.filter((v) => v === x).length;
            return (
              <tr key={s.id}>
                <td className="tengah">{s.no_absen ?? i + 1}</td>
                <td style={{ whiteSpace: "nowrap" }}>{s.nama}</td>
                <td className="tengah">{s.jk ?? ""}</td>
                {hari.map((t, j) => (
                  <td key={t} className="tengah" style={{ background: tidakEfektif(t) ? "#d9d9d9" : undefined, padding: "0.6mm 0", fontWeight: milik[j] && milik[j] !== "H" ? 700 : 400 }}>
                    {blangko ? "" : milik[j] ? tandai(milik[j]!) : ""}
                  </td>
                ))}
                {!blangko && <><td className="tengah">{n("H")}</td><td className="tengah">{n("S") || "-"}</td><td className="tengah">{n("I") || "-"}</td><td className="tengah">{n("A") || "-"}</td></>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ fontSize: "8.5pt", marginTop: "2mm" }}>
        Keterangan: {blangko ? "isi H (hadir), S (sakit), I (izin), A (alpa)." : "• = hadir, S = sakit, I = izin, A = alpa."} Kolom abu-abu = hari libur/tidak efektif.
      </div>
      <Ttd kiri={{ jabatan: "Kepala Sekolah,", nama: k.sekolah.kepala_nama ?? "", nip: k.sekolah.kepala_nip }}
        kanan={{ atas: `${k.tempat}, ${k.tanggal ? tanggalPanjang(k.tanggal) : "...................."}`, jabatan: "Wali Kelas,", nama: k.wali?.nama ?? "", nip: k.wali?.nip }} />
    </section>
  );
}

export function RekapJurnal({ k, jurnal, namaMapel, namaGuru }: { k: KonteksHarian; jurnal: Jurnal[]; namaMapel: (id: string | null) => string; namaGuru: (id: string) => string }) {
  const [y, m] = k.bulan.split("-").map(Number);
  const urut = [...jurnal].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.jam_ke.localeCompare(b.jam_ke));
  return (
    <section className="halaman-cetak">
      {k.denganKop && <div style={{ marginBottom: "3mm" }}><Kop sekolah={k.sekolah} skala={0.85} /></div>}
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12pt" }}>REKAP JURNAL MENGAJAR</div>
      <div style={{ textAlign: "center", marginBottom: "4mm" }}>Kelas {k.rombel.nama} · {BULAN[m - 1]} {y} · Tahun Pelajaran {k.tahunAjaran.nama}</div>
      <table className="tabel-cetak">
        <thead>
          <tr><th style={{ width: "8mm" }}>No</th><th style={{ width: "24mm" }}>Hari, tanggal</th><th style={{ width: "11mm" }}>Jam</th><th style={{ width: "28mm" }}>Mapel</th><th>TP / materi dan kegiatan</th><th style={{ width: "30mm" }}>Guru</th></tr>
        </thead>
        <tbody>
          {urut.length === 0 ? <tr><td colSpan={6} className="tengah">Belum ada jurnal pada bulan ini</td></tr> : urut.map((j, i) => (
            <tr key={j.id}>
              <td className="tengah">{i + 1}</td>
              <td>{tanggalPanjang(j.tanggal, true).replace(/ \d{4}$/, "")}</td>
              <td className="tengah">{j.jam_ke}</td>
              <td>{namaMapel(j.mapel_id)}</td>
              <td>
                {j.tp && <div><strong>{j.tp}</strong></div>}
                {j.kegiatan && <div>{j.kegiatan}</div>}
                {j.kendala && <div style={{ fontSize: "9pt" }}>Kendala: {j.kendala}</div>}
                {j.catatan_kepsek && <div style={{ fontSize: "9pt", fontStyle: "italic" }}>Catatan kepala sekolah: {j.catatan_kepsek}</div>}
              </td>
              <td>{namaGuru(j.guru_id)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Ttd kiri={{ jabatan: "Kepala Sekolah,", nama: k.sekolah.kepala_nama ?? "", nip: k.sekolah.kepala_nip }}
        kanan={{ atas: `${k.tempat}, ${k.tanggal ? tanggalPanjang(k.tanggal) : "...................."}`, jabatan: "Wali Kelas,", nama: k.wali?.nama ?? "", nip: k.wali?.nip }} />
    </section>
  );
}

export function BukuMutasi({ sekolah, tahunAjaran, baris, denganKop, tempat, tanggal }: {
  sekolah: Sekolah; tahunAjaran: TahunAjaran; denganKop: boolean; tempat: string; tanggal: string | null;
  baris: { tanggal: string; nama: string; nisn: string | null; nis?: string | null; jk: string | null; kelas: string; jenis: string; sekolah_lain: string | null; alasan: string | null; nomor_surat: string | null }[];
}) {
  const label = { masuk: "Masuk", pindah: "Pindah", keluar: "Keluar" } as Record<string, string>;
  return (
    <section className="halaman-cetak lanskap">
      {denganKop && <div style={{ marginBottom: "3mm" }}><Kop sekolah={sekolah} skala={0.75} /></div>}
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12pt" }}>BUKU MUTASI MURID</div>
      <div style={{ textAlign: "center", marginBottom: "3mm" }}>{sekolah.nama} · Tahun Pelajaran {tahunAjaran.nama}</div>
      <table className="tabel-cetak">
        <thead>
          <tr><th>No</th><th>Tanggal</th><th>{judulNomor(baris)}</th><th>Nama Murid</th><th>L/P</th><th>Kelas</th><th>Mutasi</th><th>Sekolah asal/tujuan</th><th>Alasan</th><th>Nomor surat</th></tr>
        </thead>
        <tbody>
          {baris.length === 0 ? <tr><td colSpan={10} className="tengah">Belum ada mutasi pada tahun pelajaran ini</td></tr> : baris.map((b, i) => (
            <tr key={i}>
              <td className="tengah">{i + 1}</td><td style={{ whiteSpace: "nowrap" }}>{tanggalPanjang(b.tanggal)}</td><td>{nomorMurid(b).nilai}</td><td>{b.nama}</td>
              <td className="tengah">{b.jk ?? "-"}</td><td className="tengah">{b.kelas || "-"}</td><td>{label[b.jenis] ?? b.jenis}</td>
              <td>{b.sekolah_lain ?? "-"}</td><td>{b.alasan ?? "-"}</td><td>{b.nomor_surat ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "flex-end", marginTop: "6mm" }}>
        <div style={{ minWidth: "62mm", paddingLeft: "20mm" }}>
          <div>{tempat}, {tanggal ? tanggalPanjang(tanggal) : "...................."}</div>
          <div>Kepala Sekolah,</div>
          <AreaTtd kepsek tinggi="18mm" />
          <div style={{ fontWeight: 700, textDecoration: "underline" }}>{sekolah.kepala_nama || "...................................."}</div>
          <div>NIP. {sekolah.kepala_nip || "-"}</div>
        </div>
      </div>
    </section>
  );
}
