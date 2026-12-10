// Surat sekolah: kop, judul, nomor otomatis, isi per jenis, tanda tangan kepala sekolah, QR keaslian.
// Format disusun dari praktik umum surat keterangan SD (identitas murid, pernyataan kepala sekolah, penutup "dipergunakan sebagaimana mestinya").
import type { ReactNode } from "react";
import { Kop } from "../components/Kop";
import { nomorMurid, tanggalPanjang } from "../lib/format";
import { judulSurat, type Surat } from "../lib/surat";
import type { Sekolah } from "../lib/types";
import { Halaman, TandaTangan } from "./DokumenRapor";
import { Qr, tautanVerifikasi } from "./Piagam";

const p = { textAlign: "justify" as const, margin: "0 0 3mm", lineHeight: 1.5 };

function Identitas({ baris }: { baris: [string, ReactNode][] }) {
  return (
    <table className="tabel-identitas" style={{ width: "auto", margin: "0 0 3mm 8mm" }}>
      <tbody>
        {baris.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([l, v]) => (
          <tr key={l}><td style={{ width: "52mm" }}>{l}</td><td style={{ width: "4mm" }}>:</td><td style={{ fontWeight: l === "Nama" ? 700 : 400 }}>{v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export function DokumenSurat({ s, sekolah }: { s: Surat; sekolah: Sekolah }) {
  const d = s.data;
  const nm = sekolah.nama;
  const wilayah = [sekolah.kecamatan ? `Kecamatan ${sekolah.kecamatan}` : null, sekolah.kabupaten ? `Kabupaten ${sekolah.kabupaten}` : null].filter(Boolean).join(", ");
  const pembuka = (
    <>
      <p style={p}>Yang bertanda tangan di bawah ini:</p>
      <Identitas baris={[["Nama", s.kepala_nama || "…………………………"], ["NIP", s.kepala_nip || "-"], ["Jabatan", "Kepala Sekolah"], ["Unit kerja", `${nm}${sekolah.npsn ? ` (NPSN ${sekolah.npsn})` : ""}`]]} />
      <p style={p}>dengan ini menerangkan bahwa:</p>
    </>
  );
  const identitas: [string, ReactNode][] = [
    ["Nama", d.nama], [nomorMurid(d).label, nomorMurid(d).nilai], ["Tempat, tanggal lahir", d.ttl], ["Jenis kelamin", d.jk],
    ["Agama", d.agama], ["Kelas", d.kelas], ["Nama orang tua/wali", d.ortu], ["Pekerjaan orang tua/wali", d.pekerjaan_ortu], ["Alamat", d.alamat],
  ];
  const penutup = "Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.";

  let isi: ReactNode;
  switch (s.jenis) {
    case "aktif":
      isi = <>
        {pembuka}<Identitas baris={identitas} />
        <p style={p}>adalah benar peserta didik {nm}{wilayah ? `, ${wilayah}` : ""}, yang <strong>masih aktif mengikuti kegiatan belajar</strong> pada Tahun Pelajaran {d.tahun_pelajaran}.</p>
        {d.keperluan && <p style={p}>Surat keterangan ini diberikan untuk keperluan <strong>{d.keperluan}</strong>.</p>}
        <p style={p}>{penutup}</p>
      </>;
      break;
    case "skl":
      isi = <>
        {pembuka}<Identitas baris={identitas.filter(([l]) => l !== "Kelas")} />
        <p style={p}>
          {d.nomor_sk ? <>berdasarkan Keputusan Kepala {nm} Nomor {d.nomor_sk} tentang Kelulusan Peserta Didik, </> : <>berdasarkan hasil rapat dewan guru dan kriteria kelulusan satuan pendidikan, </>}
          peserta didik tersebut di atas dinyatakan:
        </p>
        <div style={{ textAlign: "center", fontWeight: 700, fontSize: "15pt", letterSpacing: "2px", margin: "2mm 0 4mm" }}>LULUS</div>
        <p style={p}>dari {nm} pada Tahun Pelajaran {d.tahun_pelajaran}{d.tanggal_peristiwa ? `, ditetapkan pada tanggal ${tanggalPanjang(d.tanggal_peristiwa)}` : ""}{d.rata ? `, dengan rata-rata nilai ${d.rata}` : ""}.</p>
        <p style={p}>Surat keterangan lulus ini berlaku sementara sampai diterbitkannya ijazah asli yang bersangkutan.</p>
        <p style={p}>{penutup}</p>
      </>;
      break;
    case "nilai": {
      const kol = d.kolom ?? [];
      const baris = d.baris ?? [];
      const rata = (b: { nilai: Record<string, number | null> }) => {
        const v = kol.map((k) => b.nilai[k.kunci]).filter((x): x is number => typeof x === "number");
        return v.length ? (v.reduce((a, c) => a + c, 0) / v.length).toFixed(2).replace(".", ",") : "-";
      };
      isi = <>
        {pembuka}<Identitas baris={identitas.filter(([l]) => ["Nama", "NISN", "NIS", "Tempat, tanggal lahir", "Kelas", "Nama orang tua/wali"].includes(l))} />
        <p style={p}>adalah benar peserta didik {nm} dengan hasil nilai rapor sebagai berikut:</p>
        <table className="tabel-cetak" style={{ marginBottom: "3mm" }}>
          <thead>
            <tr><th style={{ width: "9mm" }}>No</th><th>Mata Pelajaran</th>{kol.map((k) => <th key={k.kunci} style={{ fontSize: "8.5pt" }}>{k.label}</th>)}<th style={{ width: "16mm" }}>Rata-rata</th></tr>
          </thead>
          <tbody>
            {baris.map((b, i) => (
              <tr key={b.mapel}><td className="tengah">{i + 1}</td><td>{b.mapel}</td>{kol.map((k) => <td key={k.kunci} className="tengah">{b.nilai[k.kunci] ?? "-"}</td>)}<td className="tengah">{rata(b)}</td></tr>
            ))}
          </tbody>
        </table>
        <p style={p}>Nilai di atas sesuai dengan dokumen rapor yang ada di sekolah. {penutup}</p>
      </>;
      break;
    }
    case "rekomendasi":
      isi = <>
        {pembuka}<Identitas baris={identitas.filter(([l]) => !["Pekerjaan orang tua/wali", "Agama"].includes(l))} />
        <p style={p}>adalah benar peserta didik {nm} yang berkelakuan baik{d.catatan ? ` dan ${d.catatan}` : ""}.</p>
        <p style={p}>Sehubungan dengan hal tersebut, kami <strong>merekomendasikan</strong> peserta didik tersebut untuk <strong>{d.keperluan || "…………………………"}</strong>.</p>
        <p style={p}>Demikian surat rekomendasi ini dibuat untuk dapat dipergunakan sebagaimana mestinya.</p>
      </>;
      break;
    case "pindah":
      isi = <>
        {pembuka}<Identitas baris={identitas} />
        <p style={p}>
          sesuai dengan surat permohonan pindah dari orang tua/wali murid tersebut, terhitung mulai tanggal {d.tanggal_peristiwa ? tanggalPanjang(d.tanggal_peristiwa) : "…………"} peserta didik tersebut
          <strong> pindah sekolah</strong> ke:
        </p>
        <Identitas baris={[["Nama sekolah tujuan", d.sekolah_tujuan || "…………………………"], ["Alamat sekolah tujuan", d.alamat_tujuan || "-"], ["Alasan pindah", d.alasan || "Mengikuti orang tua"]]} />
        <p style={p}>Selama menjadi peserta didik di {nm}, yang bersangkutan berkelakuan baik dan tidak memiliki tanggungan administrasi. Bersama surat ini disertakan buku rapor asli; mutasi data peserta didik akan diproses melalui Dapodik.</p>
        <p style={p}>{penutup}</p>
      </>;
      break;
    case "keluar":
      isi = <>
        {pembuka}<Identitas baris={identitas} />
        <p style={p}>terhitung mulai tanggal {d.tanggal_peristiwa ? tanggalPanjang(d.tanggal_peristiwa) : "…………"} telah <strong>keluar</strong> dari {nm} dengan alasan: <strong>{d.alasan || "…………………………"}</strong>.</p>
        <p style={p}>Selama menjadi peserta didik di sekolah ini, yang bersangkutan berkelakuan baik.</p>
        <p style={p}>{penutup}</p>
      </>;
      break;
  }

  return (
    <Halaman>
      <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: "12pt", position: "relative" }}>
        <div style={{ marginBottom: "5mm" }}><Kop sekolah={sekolah} skala={0.9} /></div>
        <div style={{ textAlign: "center", marginBottom: "6mm" }}>
          <div style={{ fontWeight: 700, fontSize: "13pt", textDecoration: "underline" }}>{judulSurat(s.jenis)}</div>
          <div>Nomor: {s.nomor}</div>
        </div>
        {s.dibatalkan && (
          <div style={{ position: "absolute", top: "90mm", left: 0, right: 0, textAlign: "center", fontSize: "48pt", fontWeight: 800, color: "rgba(198,40,40,.25)", transform: "rotate(-20deg)" }}>DIBATALKAN</div>
        )}
        {isi}
        <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "6mm" }}>
          <div style={{ display: "flex", gap: "3mm", alignItems: "center", fontSize: "8pt", color: "#333", maxWidth: "70mm" }}>
            <Qr teks={tautanVerifikasi(s.kode)} ukuran={20} />
            <span>Pindai untuk memeriksa keaslian surat.<br />Kode: {s.kode}</span>
          </div>
          <TandaTangan atas={`${s.tempat || sekolah.kabupaten || ""}, ${tanggalPanjang(s.tanggal)}`} jabatan="Kepala Sekolah," nama={s.kepala_nama ?? ""} nip={s.kepala_nip} />
        </div>
      </div>
    </Halaman>
  );
}
