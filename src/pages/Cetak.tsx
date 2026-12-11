import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Eye, FileSpreadsheet, Printer } from "lucide-react";
import { AksiCetak, JendelaCetak } from "../components/JendelaCetak";
import { useAbsensi, useEkskul, useHariLibur, useJurnal, useMapel, useNilai, useNilaiEkskul, usePengguna, useRaporKelas, useSekolah } from "../lib/data";
import { BukuMutasi, DaftarHadir, RekapJurnal, type KonteksHarian } from "../cetak/DokumenHarian";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useRombel, useSemester, useSiswa, useTahunAjaran } from "../lib/data";
import type { Mutasi } from "../lib/types";
import { akhirBulan, hariIni } from "../lib/tanggal";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { Grafik, HasilBelajar, Identitas, Leger, Sampul, hitungLeger, type KonteksRapor } from "../cetak/DokumenRapor";
import { unduhExcel } from "../lib/excel";
import { judulNomor, nomorMurid } from "../lib/format";
import { KepalaHalaman, Kosong, Pesan, Pilihan } from "../components/ui";
import { FormatRemedi } from "../cetak/DokumenRemedi";
import { useRemediKelas } from "../lib/penilaian";
import "../cetak/cetak.css";
import { useWatermark } from "../lib/watermark";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { PengaturWatermark } from "../components/PengaturWatermark";

type Bagian = "sampul" | "identitas" | "hasil" | "grafik";
type Jenis = "rapor" | "remedi" | "leger" | "hadir" | "blangko" | "jurnal" | "mutasi";
const LANSKAP: Jenis[] = ["leger", "hadir", "blangko", "mutasi"];
const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;

async function unduhLegerExcel(k: KonteksRapor) {
  const { baris, peringkat, rataMapel } = hitungLeger(k);
  const koma = (v: number | null) => (v === null ? "" : Math.round(v * 10) / 10);
  await unduhExcel(`Leger ${k.rombel.nama} semester ${k.semester.nomor} ${k.tahunAjaran.nama}`.replace(/\//g, "-"), [{
    nama: "Leger",
    kolom: [
      { judul: "No", kunci: "no", lebar: 5 }, { judul: judulNomor(k.semuaMurid), kunci: "nisn", lebar: 13 }, { judul: "Nama murid", kunci: "nama", lebar: 30 },
      ...k.mapel.map((m) => ({ judul: m.singkatan || m.kode || m.nama, kunci: m.id, lebar: 8 })),
      { judul: "Jumlah", kunci: "jml", lebar: 8 }, { judul: "Rata-rata", kunci: "rata", lebar: 9 }, { judul: "Peringkat", kunci: "rank", lebar: 9 },
      { judul: "S", kunci: "S", lebar: 5 }, { judul: "I", kunci: "I", lebar: 5 }, { judul: "A", kunci: "A", lebar: 5 }, { judul: "Ekstrakurikuler", kunci: "ek", lebar: 34 },
    ],
    data: [
      ...baris.map((b, i) => ({
        no: b.s.no_absen ?? i + 1, nama: b.s.nama, nisn: nomorMurid(b.s).nilai,
        ...Object.fromEntries(k.mapel.map((m, j) => [m.id, b.n[j] ?? ""])),
        jml: b.jumlah || "", rata: b.jumlah ? koma(b.rata) : "", rank: peringkat(b.s.id) ?? "",
        S: b.r?.sakit ?? "", I: b.r?.izin ?? "", A: b.r?.alpa ?? "", ek: b.ekskul,
      })),
      { no: "", nama: "Rata-rata kelas", nisn: "", ...Object.fromEntries(k.mapel.map((m, j) => [m.id, koma(rataMapel[j])])) },
    ],
  }], [`Leger nilai kelas ${k.rombel.nama} · Semester ${k.semester.nomor} ${k.tahunAjaran.nama}`, "Predikat ekskul: SB = Sangat Baik, B = Baik, C = Cukup, PB = Perlu Bimbingan.", "Mapel: " + k.mapel.map((m) => `${m.singkatan || m.kode} = ${m.nama}`).join("; ")]);
}

export default function Cetak() {
  const [cari] = useSearchParams();
  const sekolah = useSekolah();
  const { daftar, semester, tahunAjaran, memuat } = useKelasSaya({ arsip: true });
  const [rid, setRid] = useState(cari.get("kelas") ?? "");
  const [jenis, setJenis] = useState<Jenis>((cari.get("jenis") as Jenis) ?? "rapor");
  const [bulan, setBulan] = useState(cari.get("bulan") ?? hariIni().slice(0, 7));
  const [kertas, setKertas] = useState<"F4" | "A4">("F4");
  const [bagian, setBagian] = useState<Bagian[]>(["sampul", "identitas", "hasil", "grafik"]);
  const [muridId, setMuridId] = useState(cari.get("murid") ?? "semua");
  const [kop, setKop] = useState(false);
  const [orientasi, setOrientasi] = useState<"otomatis" | "potret" | "lanskap">("otomatis");
  const wm = useWatermark("rapor");
  const [tempat, setTempat] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [lihat, setLihat] = useState(false);

  useEffect(() => { if (daftar.length && !daftar.some((x) => x.id === rid)) setRid(daftar[0].id); }, [daftar, rid]);
  useEffect(() => {
    if (sekolah.data) {
      setKertas(sekolah.data.kertas);
      setTempat((t) => t || sekolah.data!.kabupaten || "");
    }
  }, [sekolah.data]);

  // cetak ulang rapor semester lama (dari buku induk): ?semester=<id>
  const semuaSmt = useSemester();
  const semuaTa = useTahunAjaran();
  const semuaRombel = useRombel();
  const smtParam = cari.get("semester");
  const smtLama = smtParam && smtParam !== semester?.id ? semuaSmt.data?.find((x) => x.id === smtParam) ?? null : null;
  const semesterPakai = smtLama ?? semester;
  const taPakai = smtLama ? semuaTa.data?.find((x) => x.id === smtLama.tahun_ajaran_id) ?? null : tahunAjaran;
  const r = smtLama ? semuaRombel.data?.find((x) => x.id === rid) : daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r, smtLama ? { semesterId: smtLama.id, semuaStatus: true } : undefined);
  useEffect(() => {
    const t = (smtParam ? semuaSmt.data?.find((x) => x.id === smtParam) : semester)?.tanggal_rapor;
    if (t && !tanggal) setTanggal(t);
  }, [semester, tanggal, smtParam, semuaSmt.data]);
  const nilai = useNilai(rid, semesterPakai?.id);
  const rapor = useRaporKelas(rid, semesterPakai?.id);
  const ekskul = useEkskul();
  const nilaiEkskul = useNilaiEkskul(rid, semesterPakai?.id);
  const remedi = useRemediKelas(jenis === "remedi" ? rid : undefined, semesterPakai?.id);
  const [hanyaBawah, setHanyaBawah] = useState(false);
  const [merah, setMerah] = useState(() => { try { return localStorage.getItem("sidianri-cetak-merah") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("sidianri-cetak-merah", merah ? "1" : "0"); } catch { /* abaikan */ } }, [merah]);

  const harian = ["hadir", "blangko", "jurnal"].includes(jenis);
  const absensi = useAbsensi(jenis === "hadir" ? rid : null, `${bulan}-01`, akhirBulan(`${bulan}-01`));
  const jurnal = useJurnal({ rombelId: rid || undefined, dari: `${bulan}-01`, sampai: akhirBulan(`${bulan}-01`), aktif: jenis === "jurnal" && Boolean(rid) });
  const libur = useHariLibur();
  const semuaMapel = useMapel();
  const guru = usePengguna();
  const semuaSiswa = useSiswa();
  const mutasi = useQuery({
    enabled: jenis === "mutasi" && Boolean(tahunAjaran),
    queryKey: ["mutasi", tahunAjaran?.nama],
    queryFn: async () => {
      const y = Number(tahunAjaran!.nama.slice(0, 4));
      const { data, error } = await supabase.from("mutasi").select("*").gte("tanggal", `${y}-07-01`).lte("tanggal", `${y + 1}-06-30`).order("tanggal");
      if (error) throw error;
      return (data ?? []) as Mutasi[];
    },
  });
  const barisMutasi = (mutasi.data ?? []).map((m) => {
    const sw = semuaSiswa.data?.find((x) => x.id === m.siswa_id);
    return { ...m, nama: sw?.nama ?? "-", nisn: sw?.nisn ?? null, nis: sw?.nis ?? null, jk: sw?.jk ?? null, kelas: semuaRombel.data?.find((x) => x.id === m.rombel_id)?.nama ?? "" };
  });
  const lanskap = orientasi === "otomatis" ? LANSKAP.includes(jenis) : orientasi === "lanskap";
  const margin = teksMargin(marginSekolah(sekolah.data));
  const marginL = teksMargin(marginSekolah(sekolah.data, 12));

  // ukuran kertas untuk printer
  useEffect(() => {
    const el = document.createElement("style");
    const [w, h] = UKURAN[kertas];
    el.textContent = lanskap
      ? `@page { size: ${h}mm ${w}mm; margin: 0; }`
      : `@page { size: ${w}mm ${h}mm; margin: 0; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kertas, margin, marginL, lanskap]);

  // semester lama: mapel juga diambil dari nilai yang tersimpan (pengaturan mapel bisa sudah berubah)
  const mapelPakai = useMemo(() => {
    if (!smtLama || !r) return isi.mapel;
    const ada = new Set(isi.mapel.map((m) => m.id));
    const tambahan = (semuaMapel.data ?? []).filter((m) => !ada.has(m.id) && (nilai.data ?? []).some((n) => n.mapel_id === m.id))
      .map((m) => ({ ...m, pengampu: undefined, kktpEfektif: m.kktp, guruId: r.wali_kelas_id }));
    const dipakai = new Set((nilai.data ?? []).map((n) => n.mapel_id));
    return [...isi.mapel.filter((m) => dipakai.size === 0 || dipakai.has(m.id)), ...tambahan].sort((a, b) => (a.pengampu?.urutan ?? a.urutan) - (b.pengampu?.urutan ?? b.urutan));
  }, [smtLama, r, isi.mapel, semuaMapel.data, nilai.data]);

  const k = useMemo<KonteksRapor | null>(() => {
    if (!sekolah.data || !r || !semesterPakai || !taPakai) return null;
    return {
      sekolah: sekolah.data, rombel: r, semester: semesterPakai, tahunAjaran: taPakai, mapel: mapelPakai, nilai: nilai.data ?? [], rapor: rapor.data ?? [],
      ekskul: ekskul.data ?? [], nilaiEkskul: nilaiEkskul.data ?? [], semuaMurid: isi.murid,
      wali: isi.wali ? { nama: isi.wali.nama, nip: isi.wali.nip } : null, tempat, tanggal: tanggal || null, denganKop: kop, tandaiMerah: merah,
    };
  }, [sekolah.data, r, semesterPakai, taPakai, mapelPakai, isi.murid, isi.wali, nilai.data, rapor.data, ekskul.data, nilaiEkskul.data, tempat, tanggal, kop, merah]);

  const kh = useMemo<KonteksHarian | null>(() => {
    if (!sekolah.data || !r || !semester || !tahunAjaran) return null;
    return {
      sekolah: sekolah.data, rombel: r, semester, tahunAjaran, murid: isi.murid, bulan,
      libur: new Set((libur.data ?? []).map((l) => l.tanggal)), tempat, tanggal: tanggal || null, denganKop: kop,
      wali: isi.wali ? { nama: isi.wali.nama, nip: isi.wali.nip } : null,
    };
  }, [sekolah.data, r, semester, tahunAjaran, isi.murid, isi.wali, bulan, libur.data, tempat, tanggal, kop]);

  const murid = muridId === "semua" ? isi.murid : isi.murid.filter((s) => s.id === muridId);
  const pakaiWm = jenis === "rapor" && wm.pakai;
  const varHalaman = {
    ...(pakaiWm ? wm.gaya : {}),
    ["--lebar" as string]: `${UKURAN[kertas][0]}mm`,
    ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`,
    ["--margin" as string]: margin,
    ["--margin-l" as string]: marginL,
  };
  const ubahBagian = (b: Bagian) => setBagian((x) => (x.includes(b) ? x.filter((y) => y !== b) : [...x, b]));
  const memuatData = memuat || isi.memuat || nilai.isLoading || rapor.isLoading || !k
    || (jenis === "hadir" && absensi.isLoading) || (jenis === "jurnal" && jurnal.isLoading) || (jenis === "mutasi" && mutasi.isLoading) || (jenis === "remedi" && remedi.isLoading);

  return (
    <>
      <KepalaHalaman judul={smtLama ? "Cetak ulang rapor" : "Cetak"} sub={semesterPakai ? `Semester ${semesterPakai.nomor} · ${taPakai?.nama ?? ""}` : undefined} kembali={smtLama ? "/" : false} />
      <main className="isi lebar">
        {daftar.length === 0 && !memuat && !smtLama ? (
          <div className="kartu"><Kosong ikon={Printer} judul="Belum ada kelas" /></div>
        ) : (
          <>
            <div className="kartu tanpa-cetak">
              {smtLama && <Pesan jenis="peringatan">Cetak ulang rapor kelas {r?.nama} semester {smtLama.nomor} tahun pelajaran {taPakai?.nama}. Data diambil dari arsip; tidak bisa diubah dari sini.</Pesan>}
              <div className="kisi-isian tiga">
                {!smtLama && <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setMuridId("semua"); }}
                  pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
                <Pilihan label="Dokumen" nilai={jenis} ubah={(v) => setJenis(v as Jenis)}
                  pilihan={smtLama ? [{ nilai: "rapor", label: "Rapor murid" }, { nilai: "leger", label: "Leger nilai kelas (lanskap)" }] : [
                    { nilai: "rapor", label: "Rapor murid" }, { nilai: "remedi", label: "Format remedi / perbaikan nilai" }, { nilai: "leger", label: "Leger nilai kelas (lanskap)" },
                    { nilai: "hadir", label: "Daftar hadir bulanan (lanskap)" }, { nilai: "blangko", label: "Blangko daftar hadir kosong (lanskap)" },
                    { nilai: "jurnal", label: "Rekap jurnal mengajar" },
                    { nilai: "mutasi", label: "Buku mutasi murid (lanskap)" },
                  ]} />
                <Pilihan label="Kertas" nilai={kertas} ubah={(v) => setKertas(v as "F4" | "A4")}
                  pilihan={[{ nilai: "F4", label: "F4 (21,5 × 33 cm)" }, { nilai: "A4", label: "A4 (21 × 29,7 cm)" }]} />
                <Pilihan label="Orientasi" nilai={orientasi} ubah={(v) => setOrientasi(v as typeof orientasi)}
                  pilihan={[{ nilai: "otomatis", label: `Otomatis (${LANSKAP.includes(jenis) ? "lanskap" : "potret"})` }, { nilai: "potret", label: "Potret (tegak)" }, { nilai: "lanskap", label: "Lanskap (mendatar)" }]} />
                {harian && (
                  <label className="isian"><span>Bulan</span><input type="month" value={bulan} onChange={(e) => e.target.value && setBulan(e.target.value)} /></label>
                )}
                {(jenis === "rapor" || jenis === "remedi") && (
                  <Pilihan label="Murid" nilai={muridId} ubah={setMuridId}
                    pilihan={[{ nilai: "semua", label: `Semua murid (${isi.murid.length})` }, ...isi.murid.map((s) => ({ nilai: s.id, label: `${s.no_absen ?? ""} ${s.nama}`.trim() }))]} />
                )}
                <label className="isian"><span>Tempat tanda tangan</span><input value={tempat} onChange={(e) => setTempat(e.target.value)} /></label>
                <label className="isian"><span>Tanggal rapor</span><input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></label>
              </div>
              {jenis === "rapor" && (
                <div className="isian">
                  <span>Bagian yang dicetak</span>
                  <div className="pilih-chip" data-tur="bagian-cetak">
                    {([["sampul", "Sampul"], ["identitas", "Identitas murid"], ["hasil", "Laporan hasil belajar"], ["grafik", "Grafik capaian"]] as [Bagian, string][]).map(([b, l]) => (
                      <button key={b} className={"chip" + (bagian.includes(b) ? " terpilih" : "")} onClick={() => ubahBagian(b)}>{l}</button>
                    ))}
                  </div>
                </div>
              )}
              {jenis === "remedi" && (
                <label className="saklar"><input type="checkbox" checked={hanyaBawah} onChange={(e) => setHanyaBawah(e.target.checked)} />Hanya mapel di bawah KKTP (atau yang sudah ada nilai perbaikan)</label>
              )}
              <label className="saklar"><input type="checkbox" checked={kop} onChange={(e) => setKop(e.target.checked)} />Tampilkan kop sekolah</label>
              {(jenis === "rapor" || jenis === "leger" || jenis === "remedi") && (
                <label className="saklar"><input type="checkbox" checked={merah} onChange={(e) => setMerah(e.target.checked)} />Cetak nilai di bawah KKTP dengan warna <strong style={{ color: "var(--merah)", marginLeft: 4 }}>merah</strong></label>
              )}
              {jenis === "rapor" && <PengaturWatermark wm={wm} nama="rapor" />}
              <button className="tombol utama" onClick={() => setLihat(true)} disabled={memuatData}><Eye size={20} /> {memuatData ? "Menyiapkan…" : "Pratinjau & cetak"}</button>
              {jenis === "leger" && k && <button className="tombol kedua" disabled={memuatData} onClick={() => unduhLegerExcel(k)}><Download size={20} /> Unduh leger (Excel)</button>}
            </div>
            {!semester?.tanggal_rapor && <Pesan jenis="peringatan">Tanggal rapor semester belum diatur; isi kolom Tanggal rapor di atas.</Pesan>}
            {lihat && !memuatData && (
              <JendelaCetak judul={`Pratinjau: ${{ rapor: "Rapor murid", remedi: "Format remedi", leger: "Leger nilai", hadir: "Daftar hadir", blangko: "Blangko daftar hadir", jurnal: "Rekap jurnal", mutasi: "Buku mutasi" }[jenis]}${r ? " · Kelas " + r.nama : ""}`} kertas={kertas} lanskap={lanskap} tutup={() => setLihat(false)}
                info={{ kelas: r ? `Kelas ${r.nama}` : undefined, semester: semesterPakai && taPakai ? `Semester ${semesterPakai.nomor} · Tahun Pelajaran ${taPakai.nama}` : undefined }}
                kelas={(pakaiWm ? wm.kelas : "") + (orientasi === "potret" ? " paksa-potret" : orientasi === "lanskap" ? " paksa-lanskap" : "")} gaya={varHalaman}
                aksi={jenis === "leger" && k ? <AksiCetak ikon={<FileSpreadsheet size={22} />} label="Unduh Excel" warna="hijau" onClick={() => unduhLegerExcel(k)} /> : undefined}>
                    {jenis === "mutasi" ? <BukuMutasi sekolah={sekolah.data!} tahunAjaran={tahunAjaran!} baris={barisMutasi} denganKop={kop} tempat={tempat} tanggal={tanggal || null} />
                    : jenis === "hadir" || jenis === "blangko" ? <DaftarHadir k={kh!} absensi={absensi.data ?? []} blangko={jenis === "blangko"} />
                    : jenis === "jurnal" ? <RekapJurnal k={kh!} jurnal={jurnal.data ?? []}
                        namaMapel={(id) => semuaMapel.data?.find((m) => m.id === id)?.nama ?? "-"} namaGuru={(id) => guru.data?.find((g) => g.id === id)?.nama ?? "-"} />
                    : jenis === "leger" ? <Leger k={k!} />
                    : jenis === "remedi" ? murid.map((s) => <FormatRemedi key={s.id} k={k!} s={s} remedi={remedi.data ?? []} hanyaBawah={hanyaBawah} />)
                    : murid.map((s) => (
                      <div key={s.id}>
                        {bagian.includes("sampul") && <Sampul k={k!} s={s} />}
                        {bagian.includes("identitas") && <Identitas k={k!} s={s} />}
                        {bagian.includes("hasil") && <HasilBelajar k={k!} s={s} />}
                        {bagian.includes("grafik") && <Grafik k={k!} s={s} />}
                      </div>
                    ))}
              </JendelaCetak>
            )}
          </>
        )}
      </main>
    </>
  );
}
