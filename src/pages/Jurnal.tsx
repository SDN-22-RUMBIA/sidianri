import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Printer, Save, X } from "lucide-react";
import { BookOpen, ChevronLeft, ChevronRight, Download, MessageCircle, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { bukaWa } from "../lib/wa";
import { useSekolah } from "../lib/data";
import { useAuth } from "../lib/auth";
import { useAbsensi, useJurnal, useMapel, usePengguna } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { simpanAtauAntre } from "../lib/antrean";
import { akhirBulan, awalBulan, geser, hariIni } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import { supabase, pesanGalat } from "../lib/supabase";
import { unduhExcel } from "../lib/excel";
import type { AbsensiMapel, Jurnal as DataJurnal, StatusHadir } from "../lib/types";
import { useQuery } from "@tanstack/react-query";
import { useDaftarTP } from "../lib/penilaian";
import { PilihRentang, useRentang } from "../components/PilihRentang";
import { IkonLabel, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const JAM = ["1–2", "3–4", "5–6", "7–8"];
const UNGU = "#6D3FD6";

function Area({ label, nilai, ubah, baris = 3, placeholder }: { label: string; nilai: string; ubah: (v: string) => void; baris?: number; placeholder?: string }) {
  return (
    <label className="isian">
      <span>{label}</span>
      <textarea rows={baris} value={nilai} placeholder={placeholder} onChange={(e) => ubah(e.target.value)} />
    </label>
  );
}

type Isian = { id?: string; jam_ke: string; mapel_id: string; tp_id: string; tp: string; kegiatan: string; refleksi: string; kendala: string; tindak_lanjut: string };
const KOSONG: Isian = { jam_ke: "1–2", mapel_id: "", tp_id: "", tp: "", kegiatan: "", refleksi: "", kendala: "", tindak_lanjut: "" };

/** Layar kepala sekolah: semua jurnal per tanggal, beri catatan. */
function SemuaJurnal() {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const { daftar, semester } = useKelasSaya();
  const guru = usePengguna();
  const [tanggal, setTanggal] = useState(hariIni());
  const j = useJurnal({ rombelId: null, dari: geser(tanggal, -6), sampai: tanggal });
  const [catat, setCatat] = useState<DataJurnal | null>(null);
  const [teks, setTeks] = useState("");
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "–";
  const kelas = (id: string) => daftar.find((r) => r.id === id)?.nama ?? "";

  async function simpan() {
    if (!catat) return;
    const { error } = await supabase.rpc("catatan_jurnal", { jurnal: catat.id, catatan: teks });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["jurnal"] });
    setCatat(null);
    kabar("Catatan tersimpan");
  }

  // rekap semua guru untuk laporan (Excel), rentang bebas
  const [bukaRekap, setBukaRekap] = useState(false);
  const rentang = useRentang(semester);
  const jr = useJurnal({ rombelId: null, dari: rentang.batas.dari, sampai: rentang.batas.sampai, aktif: bukaRekap });
  const semuaMapel = useMapel();
  const ringkas = useMemo(() => {
    const m = new Map<string, { pertemuan: number; hari: Set<string>; tp: Set<string>; catatan: number }>();
    for (const x of jr.data ?? []) {
      const g = m.get(x.guru_id) ?? { pertemuan: 0, hari: new Set<string>(), tp: new Set<string>(), catatan: 0 };
      g.pertemuan++; g.hari.add(x.tanggal); if (x.tp) g.tp.add(`${x.mapel_id}|${x.tp}`); if (x.catatan_kepsek) g.catatan++;
      m.set(x.guru_id, g);
    }
    return [...m.entries()].map(([id, g]) => ({ id, nama: nama(id), ...g })).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }, [jr.data, guru.data]); // eslint-disable-line react-hooks/exhaustive-deps
  async function unduhSemua() {
    const b = rentang.batas;
    await unduhExcel(`Rekap jurnal semua guru ${b.label}`.replace(/[/\\:]/g, "-"), [
      { nama: "Ringkasan", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "Nama guru", kunci: "nama", lebar: 32 }, { judul: "Hari mengisi", kunci: "hari", lebar: 12 },
        { judul: "Pertemuan", kunci: "pertemuan", lebar: 11 }, { judul: "Jam pelajaran", kunci: "jp", lebar: 13 }, { judul: "TP/materi", kunci: "tp", lebar: 11 }, { judul: "Dicatat kepsek", kunci: "catatan", lebar: 14 },
      ], data: ringkas.map((g, i) => ({ no: i + 1, nama: g.nama, hari: g.hari.size, pertemuan: g.pertemuan, jp: g.pertemuan * 2, tp: g.tp.size, catatan: g.catatan })) },
      { nama: "Rincian", kolom: [
        { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Guru", kunci: "guru", lebar: 26 }, { judul: "Kelas", kunci: "kelas", lebar: 8 }, { judul: "Jam ke", kunci: "jam_ke", lebar: 8 },
        { judul: "Mapel", kunci: "mapel", lebar: 22 }, { judul: "TP/materi", kunci: "tp", lebar: 40 }, { judul: "Kegiatan", kunci: "kegiatan", lebar: 44 },
        { judul: "Kendala", kunci: "kendala", lebar: 28 }, { judul: "Catatan kepala sekolah", kunci: "catatan_kepsek", lebar: 30 },
      ], data: [...(jr.data ?? [])].sort((a, c) => a.tanggal.localeCompare(c.tanggal) || nama(a.guru_id).localeCompare(nama(c.guru_id)))
        .map((x) => ({ ...x, guru: nama(x.guru_id), kelas: kelas(x.rombel_id), mapel: semuaMapel.data?.find((m) => m.id === x.mapel_id)?.nama ?? "" })) },
    ], [`Rekap jurnal mengajar semua guru, ${b.label} (${b.dari} s.d. ${b.sampai}).`]);
  }

  const perHari = useMemo(() => {
    const m = new Map<string, DataJurnal[]>();
    (j.data ?? []).forEach((x) => m.set(x.tanggal, [...(m.get(x.tanggal) ?? []), x]));
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [j.data]);

  return (
    <>
      <div className="kartu" style={{ gap: 10 }}>
        <button className="tombol tipis" style={{ alignSelf: "flex-start", whiteSpace: "normal", textAlign: "left" }} onClick={() => setBukaRekap(!bukaRekap)}>
          <Download size={18} /> {bukaRekap ? "Tutup rekap semua guru" : "Rekap semua guru (pekanan, triwulan, semester, rentang)"}
        </button>
        {bukaRekap && (<>
          <PilihRentang r={rentang} tombol={<button className="tombol kedua" style={{ flex: 1 }} disabled={!jr.data?.length} onClick={unduhSemua}><Download size={20} /> Excel</button>} />
          {jr.isLoading ? <Memuat /> : ringkas.length === 0 ? <p className="redup">Belum ada jurnal {rentang.batas.label}.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table className="tabel">
                <thead><tr><th>Guru</th><th>Hari</th><th>Pertemuan</th><th>TP</th></tr></thead>
                <tbody>{ringkas.map((g) => <tr key={g.id}><td>{g.nama}</td><td>{g.hari.size}</td><td>{g.pertemuan}</td><td>{g.tp.size}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </>)}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button className="tombol-ikon" aria-label="Pekan sebelumnya" onClick={() => setTanggal(geser(tanggal, -7))}><ChevronLeft /></button>
        <div style={{ flex: 1, textAlign: "center", fontWeight: 700 }}>{tanggalPanjang(geser(tanggal, -6))} – {tanggalPanjang(tanggal)}</div>
        <button className="tombol-ikon" aria-label="Pekan berikutnya" disabled={tanggal >= hariIni()} onClick={() => setTanggal(geser(tanggal, 7) > hariIni() ? hariIni() : geser(tanggal, 7))}><ChevronRight /></button>
      </div>
      {j.isLoading ? <Memuat /> : perHari.length === 0 ? <Kosong ikon={BookOpen} judul="Belum ada jurnal di pekan ini" /> : perHari.map(([t, isi]) => (
        <div key={t} className="kartu" style={{ gap: 10 }}>
          <h2>{tanggalPanjang(t, true)}</h2>
          {isi.sort((a, b) => kelas(a.rombel_id).localeCompare(kelas(b.rombel_id)) || a.jam_ke.localeCompare(b.jam_ke)).map((x) => (
            <div key={x.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
              <div className="tebal">Kelas {kelas(x.rombel_id)} · jam {x.jam_ke} · {nama(x.guru_id)}</div>
              {x.tp && <div><span className="redup">TP/materi:</span> {x.tp}</div>}
              {x.kegiatan && <div className="kecil-teks">{x.kegiatan}</div>}
              {x.kendala && <div className="kecil-teks"><span className="redup">Kendala:</span> {x.kendala}</div>}
              {x.catatan_kepsek && <Pesan>Catatan: {x.catatan_kepsek}</Pesan>}
              <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => { setCatat(x); setTeks(x.catatan_kepsek ?? ""); }}>
                <MessageSquare size={18} /> {x.catatan_kepsek ? "Ubah catatan" : "Beri catatan"}
              </button>
            </div>
          ))}
        </div>
      ))}
      {catat && (
        <Lembar judul="Catatan kepala sekolah" tutup={() => setCatat(null)}
          kaki={<><button className="tombol kedua" onClick={() => setCatat(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
          <p className="redup">Kelas {kelas(catat.rombel_id)} · {tanggalPanjang(catat.tanggal, true)} · jam {catat.jam_ke}</p>
          <Area label="Catatan untuk guru" nilai={teks} ubah={setTeks} baris={4} />
        </Lembar>
      )}
    </>
  );
}

export default function Jurnal() {
  const { profil, isAdmin, isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const { daftar, semester, isWali, isPengganti, mapelDiampu, memuat } = useKelasSaya();
  const bolehIsi = daftar.filter((r) => isAdmin || isWali(r) || isPengganti(r) || mapelDiampu(r.id).length > 0);
  const [tab, setTab] = useState<"isi" | "rekap" | "semua">("isi");
  useEffect(() => { if (!memuat && !bolehIsi.length && isPimpinan) setTab("semua"); }, [memuat, bolehIsi.length, isPimpinan]);
  const [rid, setRid] = useState("");
  const [tanggal, setTanggal] = useState(hariIni());
  const [d, setD] = useState<Isian>(KOSONG);
  const [lebih, setLebih] = useState(false);
  const [proses, setProses] = useState(false);

  useEffect(() => { if (!rid && bolehIsi.length) setRid(bolehIsi[0].id); }, [bolehIsi, rid]);
  const r = daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const mapelBoleh = useMemo(() => {
    if (!r) return [];
    if (isAdmin || isWali(r) || isPengganti(r)) return isi.mapel;
    const milik = mapelDiampu(r.id);
    return isi.mapel.filter((m) => milik.includes(m.id));
  }, [r, isi.mapel, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mapelBoleh.length && !mapelBoleh.some((m) => m.id === d.mapel_id)) setD((x) => ({ ...x, mapel_id: mapelBoleh[0].id })); }, [mapelBoleh, d.mapel_id]);

  const jurnalKelas = useJurnal({ rombelId: rid, dari: awalBulan(tanggal), sampai: akhirBulan(tanggal), aktif: tab === "isi" });
  const hariItu = (jurnalKelas.data ?? []).filter((x) => x.tanggal === tanggal);
  const absen = useAbsensi(rid, tanggal, tanggal);
  const tidakHadir = (absen.data ?? []).filter((a) => a.status !== "H").map((a) => {
    const s = isi.murid.find((m) => m.id === a.siswa_id);
    return `${s?.nama ?? "?"} (${{ S: "sakit", I: "izin", A: "alpa" }[a.status as "S" | "I" | "A"]})`;
  });
  // ── absensi per jam (guru mapel/pengganti; opsional untuk wali kelas) ──
  const wajibAbsenJam = Boolean(r && !isWali(r));
  const [absenJamBuka, setAbsenJamBuka] = useState(false);
  const absenJam = useQuery({
    enabled: Boolean(rid),
    queryKey: ["absensi_mapel", rid, tanggal],
    queryFn: async () => {
      const { data, error } = await supabase.from("absensi_mapel").select("*").eq("rombel_id", rid).eq("tanggal", tanggal);
      if (error) throw error;
      return (data ?? []) as AbsensiMapel[];
    },
  });
  const [hadirJam, setHadirJam] = useState<Record<string, StatusHadir>>({});
  useEffect(() => {
    const awal: Record<string, StatusHadir> = {};
    isi.murid.forEach((m) => {
      const ada = absenJam.data?.find((a) => a.siswa_id === m.id && a.jam_ke === d.jam_ke);
      const harian = absen.data?.find((a) => a.siswa_id === m.id);
      awal[m.id] = (ada?.status ?? harian?.status ?? "H") as StatusHadir;
    });
    setHadirJam(awal);
  }, [isi.murid, absenJam.data, absen.data, d.jam_ke]);
  const tampilAbsenJam = wajibAbsenJam || absenJamBuka;

  const daftarTP = useDaftarTP(rid || undefined, d.mapel_id || undefined, semester?.id);
  const tpTerpilih = (daftarTP.data ?? []).find((t) => t.id === d.tp_id);
  const labelTP = (t: { kode: string; ringkas: string | null; rumusan: string }) => `${t.kode} ${t.ringkas?.trim() || t.rumusan.trim()}`;
  const kaliDiajar = useMemo(() => {
    const n = new Map<string, number>();
    for (const x of jurnalKelas.data ?? []) if (x.tp_id && x.id !== d.id) n.set(x.tp_id, (n.get(x.tp_id) ?? 0) + 1);
    return n;
  }, [jurnalKelas.data, d.id]);
  const saranTp = useMemo(
    () => [...new Set((jurnalKelas.data ?? []).filter((x) => x.mapel_id === d.mapel_id && x.tp && !x.tp_id).map((x) => x.tp as string))],
    [jurnalKelas.data, d.mapel_id],
  );

  // rekap milik guru ini: bulanan, pekanan, triwulan, semester, atau rentang tanggal
  const rentang = useRentang(semester);
  const bulan = rentang.batas.dari.slice(0, 7);
  const milikku = useJurnal({ guruId: profil?.id, dari: rentang.batas.dari, sampai: rentang.batas.sampai, aktif: tab === "rekap" });

  function ubahIsian(x: DataJurnal) {
    setD({
      id: x.id, jam_ke: x.jam_ke, mapel_id: x.mapel_id ?? "", tp_id: x.tp_id ?? "", tp: x.tp_id ? (x.tp ?? "").split(" — ").slice(1).join(" — ") : x.tp ?? "", kegiatan: x.kegiatan ?? "",
      refleksi: x.refleksi ?? "", kendala: x.kendala ?? "", tindak_lanjut: x.tindak_lanjut ?? "",
    });
    setLebih(Boolean(x.refleksi || x.kendala || x.tindak_lanjut));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function simpan() {
    if (!r || !semester) return;
    if (!d.mapel_id) return kabar("Pilih mata pelajaran", "salah");
    if (!d.tp_id && !d.tp.trim() && !d.kegiatan.trim()) return kabar("Pilih TP atau isi materi/kegiatan pembelajaran", "salah");
    const teksTp = tpTerpilih ? labelTP(tpTerpilih) + (d.tp.trim() ? ` — ${d.tp.trim()}` : "") : d.tp.trim();
    const lain = hariItu.find((x) => x.jam_ke === d.jam_ke && x.id !== d.id);
    if (lain && lain.guru_id !== profil?.id && !isAdmin) return kabar(`Jam ${d.jam_ke} sudah diisi guru lain`, "salah");
    setProses(true);
    try {
      const baris = {
        id: d.id ?? lain?.id ?? crypto.randomUUID(), rombel_id: r.id, semester_id: semester.id, mapel_id: d.mapel_id,
        guru_id: (lain ?? hariItu.find((x) => x.id === d.id))?.guru_id ?? profil!.id,
        tanggal, jam_ke: d.jam_ke, tp: teksTp || null, tp_id: tpTerpilih?.id ?? null, kegiatan: d.kegiatan.trim() || null,
        refleksi: d.refleksi.trim() || null, kendala: d.kendala.trim() || null, tindak_lanjut: d.tindak_lanjut.trim() || null,
      };
      const hasil = await simpanAtauAntre("jurnal_mengajar", [baris], "rombel_id,tanggal,jam_ke", `Jurnal ${r.nama} ${tanggal}`);
      if (tampilAbsenJam && isi.murid.length) {
        await simpanAtauAntre("absensi_mapel", isi.murid.map((m) => ({
          siswa_id: m.id, rombel_id: r.id, semester_id: semester.id, mapel_id: d.mapel_id, tanggal, jam_ke: d.jam_ke, status: hadirJam[m.id] ?? "H",
        })), "siswa_id,tanggal,jam_ke", `Absensi jam ${r.nama} ${tanggal}`);
        qc.invalidateQueries({ queryKey: ["absensi_mapel", rid, tanggal] });
      }
      if (hasil === "antre") kabar("Tersimpan di HP, terkirim otomatis saat ada sinyal", "info");
      else {
        qc.invalidateQueries({ queryKey: ["jurnal"] });
        kabar(tpTerpilih ? `Jurnal tersimpan. ${tpTerpilih.kode} tercatat diajarkan dan siap dinilai di menu Nilai.` : "Jurnal tersimpan");
      }
      const berikut = JAM[JAM.indexOf(d.jam_ke) + 1] ?? d.jam_ke;
      setD({ ...KOSONG, jam_ke: berikut, mapel_id: d.mapel_id });
      setLebih(false);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  /** Laporan harian kelas (jurnal + kehadiran) untuk grup WhatsApp guru/kepala sekolah. */
  function bagikanLaporan() {
    const urut = [...hariItu].sort((a, b) => a.jam_ke.localeCompare(b.jam_ke));
    const n = (st: string) => (absen.data ?? []).filter((a) => a.status === st).length;
    const baris = [
      `*Laporan harian kelas ${r?.nama ?? ""}*`,
      tanggalPanjang(tanggal, true) + (sekolahQ.data ? ` · ${sekolahQ.data.nama}` : ""),
      "",
      "*Pembelajaran*",
      ...urut.map((x) => `• Jam ${x.jam_ke} ${nama(x.mapel_id)}: ${x.tp ?? x.kegiatan ?? "-"}`),
      "",
      "*Kehadiran*",
      absen.data?.length ? `Hadir ${n("H")} · Sakit ${n("S")} · Izin ${n("I")} · Alpa ${n("A")} (dari ${isi.murid.length} murid)` : "Absensi harian belum diisi wali kelas.",
      ...(tidakHadir.length ? [`Tidak hadir: ${tidakHadir.join(", ")}`] : []),
      "",
      `— ${profil?.nama ?? ""}`,
    ];
    bukaWa(baris.join("\n"));
  }

  async function hapus(x: DataJurnal) {
    if (!(await tanya({ judul: "Hapus jurnal ini?", isi: `Jurnal jam ${x.jam_ke} tanggal ${tanggalPanjang(x.tanggal)} dihapus.`, ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("jurnal_mengajar").delete().eq("id", x.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["jurnal"] });
  }

  const semuaMapel = useMapel();
  const sekolahQ = useSekolah();
  const nama = (id: string | null) => semuaMapel.data?.find((m) => m.id === id)?.nama ?? "–";
  const kelasNama = (id: string) => daftar.find((x) => x.id === id)?.nama ?? "";
  const rekap = milikku.data ?? [];
  const tpUnik = new Set(rekap.filter((x) => x.tp).map((x) => `${x.mapel_id}|${x.tp}`)).size;

  async function unduhRekap() {
    await unduhExcel(`Jurnal mengajar ${profil?.nama ?? ""} ${rentang.batas.label}`.replace(/[/\\:]/g, "-"), [{
      nama: "Jurnal",
      kolom: [
        { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Kelas", kunci: "kelas", lebar: 8 }, { judul: "Jam ke", kunci: "jam_ke", lebar: 8 },
        { judul: "Mapel", kunci: "mapel", lebar: 24 }, { judul: "TP/materi", kunci: "tp", lebar: 40 }, { judul: "Kegiatan", kunci: "kegiatan", lebar: 50 },
        { judul: "Refleksi", kunci: "refleksi", lebar: 40 }, { judul: "Kendala", kunci: "kendala", lebar: 30 }, { judul: "Tindak lanjut", kunci: "tindak_lanjut", lebar: 30 },
        { judul: "Catatan kepala sekolah", kunci: "catatan_kepsek", lebar: 30 },
      ],
      data: [...rekap].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.jam_ke.localeCompare(b.jam_ke))
        .map((x) => ({ ...x, kelas: kelasNama(x.rombel_id), mapel: nama(x.mapel_id) })),
    }], [`Jurnal mengajar ${profil?.nama ?? ""}, ${rentang.batas.label} (${rentang.batas.dari} s.d. ${rentang.batas.sampai}). ${rekap.length} pertemuan.`]);
  }

  if (memuat) return <><KepalaHalaman judul="Jurnal mengajar" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Jurnal mengajar" sub={tab === "isi" ? `${tanggalPanjang(tanggal, true)}${r ? ` · Kelas ${r.nama}` : ""}` : undefined} />
      <main className="isi">
        <div className="pilih-chip" role="tablist" data-tur="tab-jurnal">
          {bolehIsi.length > 0 && <button role="tab" aria-selected={tab === "isi"} className={"chip" + (tab === "isi" ? " terpilih" : "")} onClick={() => setTab("isi")}><IkonLabel teks="Isi jurnal" />Isi jurnal</button>}
          {bolehIsi.length > 0 && <button role="tab" aria-selected={tab === "rekap"} className={"chip" + (tab === "rekap" ? " terpilih" : "")} onClick={() => setTab("rekap")}><IkonLabel teks="Rekap saya" />Rekap saya</button>}
          {isPimpinan && <button role="tab" aria-selected={tab === "semua"} className={"chip" + (tab === "semua" ? " terpilih" : "")} onClick={() => setTab("semua")}><IkonLabel teks="Semua guru" />Semua guru</button>}
        </div>

        {tab === "semua" && <SemuaJurnal />}

        {tab === "isi" && (bolehIsi.length === 0 ? (
          <div className="kartu"><Kosong ikon={BookOpen} judul="Belum ada kelas" ket="Jurnal diisi wali kelas dan guru mapel di kelas yang diajarnya." /></div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button className="tombol-ikon" aria-label="Hari sebelumnya" onClick={() => setTanggal(geser(tanggal, -1))}><ChevronLeft /></button>
              <label className="isian" style={{ flex: 1 }}><input type="date" value={tanggal} max={hariIni()} aria-label="Tanggal" onChange={(e) => e.target.value && setTanggal(e.target.value)} /></label>
              <button className="tombol-ikon" aria-label="Hari berikutnya" disabled={tanggal >= hariIni()} onClick={() => setTanggal(geser(tanggal, 1))}><ChevronRight /></button>
            </div>
            {bolehIsi.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setD(KOSONG); }} pilihan={bolehIsi.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}

            <div className="kartu" style={{ gap: 14 }}>
              <div className="isian">
                <span>Jam ke</span>
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${JAM.length}, minmax(0,1fr))`, gap: 6, background: "var(--latar)", borderRadius: 12, padding: 4 }}>
                  {JAM.map((j) => {
                    const ada = hariItu.some((x) => x.jam_ke === j);
                    return (
                      <button key={j} type="button" aria-pressed={d.jam_ke === j} onClick={() => setD({ ...d, jam_ke: j })}
                        style={{ minHeight: 46, borderRadius: 10, border: 0, fontWeight: 700, fontSize: 16, cursor: "pointer",
                          background: d.jam_ke === j ? UNGU : "transparent", color: d.jam_ke === j ? "#fff" : "#4A5D80" }}>
                        {j}{ada ? " ✓" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Pilihan label="Mata pelajaran" nilai={d.mapel_id} ubah={(v) => setD({ ...d, mapel_id: v, tp_id: "" })} pilihan={mapelBoleh.map((m) => ({ nilai: m.id, label: m.nama }))} />
              {(daftarTP.data ?? []).length > 0 ? (
                <div className="isian">
                  <span>Tujuan pembelajaran (dari Daftar TP)</span>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {(daftarTP.data ?? []).map((t) => {
                      const pilih = d.tp_id === t.id;
                      const kali = kaliDiajar.get(t.id) ?? 0;
                      return (
                        <button key={t.id} type="button" aria-pressed={pilih} onClick={() => setD({ ...d, tp_id: pilih ? "" : t.id })}
                          style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", minHeight: 52, padding: "8px 12px", borderRadius: 14, cursor: "pointer",
                            border: `2px solid ${pilih ? UNGU : "var(--garis)"}`, background: pilih ? "#F1EBFD" : "#fff", color: "var(--teks)", font: "inherit" }}>
                          <span className="lencana biru" style={{ flex: "none" }}>{t.kode}</span>
                          {t.rp_fokus_id && <span title="Mendukung fokus Rapor Pendidikan" style={{ flex: "none" }}>🚩</span>}
                          <span style={{ flex: 1, fontSize: 15, fontWeight: pilih ? 700 : 500 }}>{t.ringkas?.trim() || t.rumusan}</span>
                          {kali > 0 && <span className="kecil-teks redup" style={{ flex: "none" }}>{kali}× bulan ini</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Pesan>Daftar TP mapel ini belum diisi. Isi di menu Nilai → Daftar TP supaya TP bisa dipilih di sini.</Pesan>
              )}
              <label className="isian">
                <span>{(daftarTP.data ?? []).length ? (d.tp_id ? "Materi/sub-bahasan (boleh kosong)" : "Atau tulis materi sendiri") : "Tujuan pembelajaran / materi"}</span>
                <input list="saran-tp" value={d.tp} onChange={(e) => setD({ ...d, tp: e.target.value })} placeholder="contoh: Menentukan pecahan senilai dengan gambar" />
                <datalist id="saran-tp">{saranTp.map((t) => <option key={t} value={t} />)}</datalist>
              </label>
              <Area label="Kegiatan pembelajaran" nilai={d.kegiatan} ubah={(v) => setD({ ...d, kegiatan: v })} />
              {lebih ? (
                <>
                  <Area label="Refleksi (yang sudah dan belum dipahami murid)" nilai={d.refleksi} ubah={(v) => setD({ ...d, refleksi: v })} baris={2} />
                  <Area label="Kendala" nilai={d.kendala} ubah={(v) => setD({ ...d, kendala: v })} baris={2} />
                  <Area label="Tindak lanjut" nilai={d.tindak_lanjut} ubah={(v) => setD({ ...d, tindak_lanjut: v })} baris={2} />
                </>
              ) : (
                <button type="button" className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => setLebih(true)}>+ Refleksi, kendala, tindak lanjut</button>
              )}
            </div>

            {tampilAbsenJam ? (
              <div className="kartu" style={{ gap: 8 }}>
                <div className="kartu-judul">
                  <h2>Kehadiran jam {d.jam_ke}</h2>
                  <span className="kecil-teks redup">Terisi dari absensi wali kelas; ketuk untuk mengubah</span>
                </div>
                {isi.murid.map((m) => {
                  const harian = absen.data?.find((a) => a.siswa_id === m.id)?.status;
                  const beda = harian && harian !== hadirJam[m.id];
                  return (
                    <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
                      <span style={{ flex: 1, minWidth: 130, fontWeight: 600 }}>{m.nama}{beda && <span className="lencana oranye" style={{ marginLeft: 6 }}>beda dgn harian ({harian})</span>}</span>
                      <div style={{ display: "flex", gap: 4 }}>
                        {(["H", "S", "I", "A"] as StatusHadir[]).map((k) => (
                          <button key={k} type="button" aria-pressed={hadirJam[m.id] === k} onClick={() => setHadirJam({ ...hadirJam, [m.id]: k })}
                            style={{ width: 42, height: 40, borderRadius: 10, border: 0, fontWeight: 800, cursor: "pointer",
                              background: hadirJam[m.id] === k ? { H: "#1E8E4F", S: "#1E5AA8", I: "#B05A00", A: "#C62828" }[k] : "var(--latar)",
                              color: hadirJam[m.id] === k ? "#fff" : "#4A5D80" }}>
                            {k}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <button type="button" className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => setAbsenJamBuka(true)}>+ Catat kehadiran per jam (opsional)</button>
            )}

            <div className="kartu" style={{ background: "var(--pelita-muda)", gap: 2 }}>
              <span className="tebal" style={{ color: "var(--oranye-teks)", fontSize: 14 }}>Tidak hadir (otomatis dari absensi)</span>
              <span>{absen.isLoading ? "…" : (absen.data ?? []).length === 0 ? "Absensi hari ini belum diisi wali kelas" : tidakHadir.length ? tidakHadir.join(", ") : "Semua hadir"}</span>
            </div>

            <button className="tombol penuh" onClick={simpan} disabled={proses} style={{ minHeight: 56, fontSize: 18, background: UNGU, color: "#fff" }}>
              <Save size={18} /> {d.id ? "Simpan perubahan jurnal" : "Simpan jurnal"}
            </button>
            {d.id && <button className="tombol tipis" onClick={() => { setD({ ...KOSONG, mapel_id: d.mapel_id }); setLebih(false); }}>Batal ubah</button>}

            {hariItu.length > 0 && (
              <div className="kartu" style={{ gap: 10 }}>
                <div className="kartu-judul">
                  <h2>Jurnal tanggal ini</h2>
                  <button className="tombol wa kecil" onClick={bagikanLaporan}><MessageCircle size={16} /> Bagikan ke WA</button>
                </div>
                {hariItu.sort((a, b) => a.jam_ke.localeCompare(b.jam_ke)).map((x) => (
                  <div key={x.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 8, display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <div className="tebal">Jam {x.jam_ke} · {nama(x.mapel_id)}</div>
                      <div className="kecil-teks">{x.tp ?? x.kegiatan}</div>
                      {x.catatan_kepsek && <div className="kecil-teks" style={{ color: "var(--biru)" }}>Catatan kepala sekolah: {x.catatan_kepsek}</div>}
                    </div>
                    {(x.guru_id === profil?.id || isAdmin) && (
                      <>
                        <button className="tombol-ikon" style={{ width: 44, height: 44 }} aria-label="Ubah jurnal" onClick={() => ubahIsian(x)}><Pencil size={18} /></button>
                        <button className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Hapus jurnal" onClick={() => hapus(x)}><Trash2 size={18} /></button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        ))}

        {tab === "rekap" && (
          <>
            <PilihRentang r={rentang} tombol={<>
              <button className="tombol kedua" style={{ flex: 1 }} onClick={unduhRekap} disabled={!rekap.length}><Download size={20} /> Excel</button>
              {rid && <Link className="tombol kedua" style={{ flex: 1 }} to={`/cetak?kelas=${rid}&jenis=jurnal&bulan=${bulan}`}><Printer size={20} /> Cetak kelas</Link>}
            </>} />
            <div className="kartu" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
              {[[rekap.length * 2, "jam pelajaran"], [rekap.length, "pertemuan"], [tpUnik, "TP diajarkan"]].map(([n, l]) => (
                <div key={l as string} style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 26, fontWeight: 800, color: UNGU }}>{n}</span><span className="kecil-teks redup">{l}</span>
                </div>
              ))}
            </div>
            {milikku.isLoading ? <Memuat /> : rekap.length === 0 ? <Kosong ikon={BookOpen} judul={`Belum ada jurnal ${rentang.batas.label}`} /> : (
              <div className="daftar-menu">
                {rekap.map((x) => (
                  <div key={x.id} className="kartu" style={{ gap: 4, padding: 12 }}>
                    <div className="tebal">{tanggalPanjang(x.tanggal, true)} · Kelas {kelasNama(x.rombel_id)} · jam {x.jam_ke}</div>
                    <div className="kecil-teks">{x.tp ?? x.kegiatan}</div>
                    {x.catatan_kepsek && <div className="kecil-teks" style={{ color: "var(--biru)" }}>Catatan kepala sekolah: {x.catatan_kepsek}</div>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
