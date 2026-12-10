import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { useAbsensi, useEkskul, useHariLibur, useJurnal, useMapel, useNilai, useNilaiEkskul, usePengguna, useRaporKelas, useSekolah } from "../lib/data";
import { BukuMutasi, DaftarHadir, RekapJurnal, type KonteksHarian } from "../cetak/DokumenHarian";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useRombel, useSemester, useSiswa, useTahunAjaran } from "../lib/data";
import type { Mutasi } from "../lib/types";
import { akhirBulan, hariIni } from "../lib/tanggal";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { Grafik, HasilBelajar, Identitas, Leger, Sampul, type KonteksRapor } from "../cetak/DokumenRapor";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan } from "../components/ui";
import { FormatRemedi } from "../cetak/DokumenRemedi";
import { useRemediKelas } from "../lib/penilaian";
import "../cetak/cetak.css";
import { useGambar } from "../lib/gambar";

type Bagian = "sampul" | "identitas" | "hasil" | "grafik";
type Jenis = "rapor" | "remedi" | "leger" | "hadir" | "blangko" | "jurnal" | "mutasi";
const LANSKAP: Jenis[] = ["leger", "hadir", "blangko", "mutasi"];
const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;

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
  // watermark logo di rapor (pilihan disimpan di perangkat ini)
  const [wm, setWm] = useState<{ aktif: boolean; logo: "pemda" | "sekolah" }>(() => {
    try { return { aktif: false, logo: "pemda", ...JSON.parse(localStorage.getItem("sidianri-watermark") ?? "{}") }; } catch { return { aktif: false, logo: "pemda" }; }
  });
  const ubahWm = (x: Partial<typeof wm>) => setWm((w) => { const b = { ...w, ...x }; try { localStorage.setItem("sidianri-watermark", JSON.stringify(b)); } catch { /* abaikan */ } return b; });
  const [tempat, setTempat] = useState("");
  const [tanggal, setTanggal] = useState("");
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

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
    return { ...m, nama: sw?.nama ?? "-", nisn: sw?.nisn ?? null, jk: sw?.jk ?? null, kelas: semuaRombel.data?.find((x) => x.id === m.rombel_id)?.nama ?? "" };
  });
  const lebar = LANSKAP.includes(jenis) ? UKURAN[kertas][1] : UKURAN[kertas][0];
  const margin = sekolah.data?.margin_mm ?? 20;

  useLayoutEffect(() => {
    const hitung = () => {
      const w = wadah.current?.clientWidth ?? 800;
      setZoom(Math.min(1, (w - 32) / ((lebar / 25.4) * 96)));
    };
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [lebar]);

  // ukuran kertas untuk printer
  useEffect(() => {
    const el = document.createElement("style");
    const [w, h] = UKURAN[kertas];
    el.textContent = LANSKAP.includes(jenis)
      ? `@page { size: ${h}mm ${w}mm; margin: ${Math.min(margin, 12)}mm; }`
      : `@page { size: ${w}mm ${h}mm; margin: ${margin}mm; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kertas, margin, jenis]);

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
      wali: isi.wali ? { nama: isi.wali.nama, nip: isi.wali.nip } : null, tempat, tanggal: tanggal || null, denganKop: kop,
    };
  }, [sekolah.data, r, semesterPakai, taPakai, mapelPakai, isi.murid, isi.wali, nilai.data, rapor.data, ekskul.data, nilaiEkskul.data, tempat, tanggal, kop]);

  const kh = useMemo<KonteksHarian | null>(() => {
    if (!sekolah.data || !r || !semester || !tahunAjaran) return null;
    return {
      sekolah: sekolah.data, rombel: r, semester, tahunAjaran, murid: isi.murid, bulan,
      libur: new Set((libur.data ?? []).map((l) => l.tanggal)), tempat, tanggal: tanggal || null, denganKop: kop,
      wali: isi.wali ? { nama: isi.wali.nama, nip: isi.wali.nip } : null,
    };
  }, [sekolah.data, r, semester, tahunAjaran, isi.murid, isi.wali, bulan, libur.data, tempat, tanggal, kop]);

  const murid = muridId === "semua" ? isi.murid : isi.murid.filter((s) => s.id === muridId);
  const logoPemda = useGambar(sekolah.data?.logo_pemda_path);
  const logoSekolah = useGambar(sekolah.data?.logo_path);
  const logoWm = wm.logo === "pemda" ? logoPemda : logoSekolah;
  const pakaiWm = jenis === "rapor" && wm.aktif && Boolean(logoWm);
  const varHalaman = {
    ...(pakaiWm ? { ["--watermark" as string]: `url("${logoWm!.replace(/"/g, "%22")}")` } : {}),
    ["--lebar" as string]: `${UKURAN[kertas][0]}mm`,
    ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`,
    ["--margin" as string]: `${margin}mm`,
    ["--margin-l" as string]: `${Math.min(margin, 12)}mm`,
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
                  <div className="pilih-chip">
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
              {jenis === "rapor" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label className="saklar"><input type="checkbox" checked={wm.aktif} onChange={(e) => ubahWm({ aktif: e.target.checked })} />Watermark logo di setiap halaman rapor</label>
                  {wm.aktif && (
                    <div className="pilih-chip" style={{ paddingLeft: 4 }}>
                      <button className={"chip" + (wm.logo === "pemda" ? " terpilih" : "")} onClick={() => ubahWm({ logo: "pemda" })}>Logo kabupaten/Kemendikbud (logo kiri)</button>
                      <button className={"chip" + (wm.logo === "sekolah" ? " terpilih" : "")} onClick={() => ubahWm({ logo: "sekolah" })}>Logo sekolah (logo kanan)</button>
                    </div>
                  )}
                  {wm.aktif && !logoWm && <Pesan jenis="peringatan">Logo {wm.logo === "pemda" ? "kiri (kabupaten/Kemendikbud)" : "kanan (sekolah)"} belum diatur atau belum termuat. Atur di Pengaturan → Profil sekolah.</Pesan>}
                </div>
              )}
              <button className="tombol utama" onClick={() => window.print()} disabled={memuatData}><Printer size={20} /> Cetak / simpan PDF</button>
              <p className="kecil-teks redup">
                Di jendela cetak pilih printer, atau "Simpan sebagai PDF". Ukuran kertas sudah diatur {kertas}; bila printer meminta, pilih ukuran yang sama dan skala 100%.
              </p>
            </div>
            {!semester?.tanggal_rapor && <Pesan jenis="peringatan">Tanggal rapor semester belum diatur; isi kolom Tanggal rapor di atas.</Pesan>}
            <div ref={wadah}>
              {memuatData ? <Memuat teks="Menyiapkan rapor…" /> : (
                <div className="pratinjau">
                  <div className={"area-cetak" + (pakaiWm ? " dengan-watermark" : "")} style={{ zoom, ...varHalaman }}>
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
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}
