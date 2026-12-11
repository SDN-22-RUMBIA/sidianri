// Format remedi / perbaikan nilai per murid: No, mapel, KKTP, nilai akhir, nilai perbaikan, catatan, paraf guru.
import { nomorMurid, romawi, tanggalPanjang } from "../lib/format";
import type { MuridKelas } from "../lib/kelas";
import type { Remedi } from "../lib/penilaian";
import { Kop } from "../components/Kop";
import { metaMurid, Halaman, TandaTangan, pejabat, type KonteksRapor } from "./DokumenRapor";

export function FormatRemedi({ k, s, remedi, hanyaBawah }: { k: KonteksRapor; s: MuridKelas; remedi: Remedi[]; hanyaBawah: boolean }) {
  const baris = k.mapel.map((m) => {
    const na = k.nilai.find((x) => x.siswa_id === s.id && x.mapel_id === m.id)?.nilai ?? null;
    const r = remedi.find((x) => x.siswa_id === s.id && x.mapel_id === m.id);
    return { m, na, r, bawah: na !== null && na < m.kktpEfektif };
  }).filter((b) => !hanyaBawah || b.bawah || b.r);
  const p = pejabat(k, s);
  const td = { border: "1px solid #000", padding: "2mm", fontSize: "10.5pt", verticalAlign: "middle" as const };
  const th = { ...td, background: "#e8eef8", fontWeight: 700, textAlign: "center" as const };
  return (
    <Halaman meta={metaMurid(k, s)}>
      {k.denganKop && <div style={{ marginBottom: "4mm" }}><Kop sekolah={k.sekolah} skala={0.85} /></div>}
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt" }}>FORMAT REMEDI / PERBAIKAN NILAI</div>
      <div style={{ textAlign: "center", marginBottom: "4mm" }}>Semester {k.semester.nomor} Tahun Pelajaran {k.tahunAjaran.nama}</div>
      <table className="tabel-identitas" style={{ width: "100%", marginBottom: "3mm" }}><tbody>
        <tr><td style={{ width: "32mm" }}>Nama murid</td><td style={{ width: "3mm" }}>:</td><td style={{ fontWeight: 700 }}>{s.nama}</td>
          <td style={{ width: "22mm" }}>Kelas</td><td style={{ width: "3mm" }}>:</td><td>{romawi(k.rombel.tingkat)} ({k.rombel.nama})</td></tr>
        <tr><td>{nomorMurid(s).label}</td><td>:</td><td>{nomorMurid(s).nilai}</td><td>Sekolah</td><td>:</td><td>{k.sekolah.nama}</td></tr>
      </tbody></table>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, width: "9mm" }}>No</th><th style={th}>Mata pelajaran</th><th style={{ ...th, width: "14mm" }}>KKTP</th>
            <th style={{ ...th, width: "17mm" }}>Nilai akhir</th><th style={{ ...th, width: "20mm" }}>Nilai perbaikan</th>
            <th style={{ ...th, width: "48mm" }}>Catatan</th><th style={{ ...th, width: "20mm" }}>Paraf guru</th>
          </tr>
        </thead>
        <tbody>
          {baris.length === 0 ? (
            <tr><td colSpan={7} style={{ ...td, textAlign: "center", height: "12mm" }}>Tidak ada mata pelajaran di bawah KKTP.</td></tr>
          ) : baris.map((b, i) => (
            <tr key={b.m.id} style={{ breakInside: "avoid" }}>
              <td style={{ ...td, textAlign: "center" }}>{i + 1}</td>
              <td style={td}>{b.m.nama}</td>
              <td style={{ ...td, textAlign: "center" }}>{b.m.kktpEfektif}</td>
              <td style={{ ...td, textAlign: "center", fontWeight: b.bawah ? 700 : 400, color: b.bawah && k.tandaiMerah ? "#C62828" : undefined }}>{b.na ?? ""}</td>
              <td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{b.r?.nilai_perbaikan ?? ""}</td>
              <td style={{ ...td, fontSize: "9.5pt", height: "11mm" }}>{b.r?.catatan ?? ""}</td>
              <td style={td} />
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: "9.5pt", marginTop: "2mm" }}>
        Nilai perbaikan dicatat terpisah; nilai akhir pada rapor tidak berubah kecuali ditetapkan lain oleh sekolah.
      </p>
      <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "8mm", fontSize: "11pt" }}>
        <TandaTangan atas="Mengetahui," jabatan="Orang tua/wali murid," nama="" />
        <TandaTangan atas={`${k.tempat}, ${p.tanggal ? tanggalPanjang(p.tanggal) : "...................."}`} jabatan="Wali kelas," nama={p.waliNama} nip={p.waliNip} />
      </div>
    </Halaman>
  );
}
