// Absensi dan izin guru. Guru: tandai hadir hari ini dan ajukan izin. Kepala sekolah/operator: isi kehadiran semua guru,
// setujui izin, dan rekap (pekanan, bulanan, triwulan, semester, rentang) yang bisa diunduh Excel.
import { Halaman } from "../cetak/Halaman";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Download, Eye, FileSpreadsheet, Send, UserCheck, UserPlus, X } from "lucide-react";
import { AksiCetak, JendelaCetak, UKURAN_KERTAS } from "../components/JendelaCetak";
import { Kop } from "../components/Kop";
import { TandaTangan } from "../cetak/DokumenRapor";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { useAuth } from "../lib/auth";
import { useAbsensiGuru, useHariLibur, usePengguna, usePeriodeAktif, useSekolah } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { geser, hariAktif, hariAktifBelajar, hariEfektif, hariIni } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import { unduhExcel } from "../lib/excel";
import { LABEL_STATUS_GURU, type AbsensiGuru, type Profil, type StatusGuru } from "../lib/types";
import { PilihRentang, useRentang } from "../components/PilihRentang";
import { IkonLabel, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const WARNA: Record<StatusGuru, string> = { H: "#1E8E4F", S: "#1E5AA8", I: "#B05A00", DL: "#6D3FD6", C: "#0E8FA0", A: "#C62828" };
const URUT: StatusGuru[] = ["H", "S", "I", "DL", "C", "A"];
const jamSekarang = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

/** Keterangan hari tidak efektif (libur/tidak ada kegiatan/bukan hari aktif), atau null bila hari efektif. */
function useHariEfektif() {
  const sekolah = useSekolah();
  const libur = useHariLibur();
  const set = useMemo(() => new Set((libur.data ?? []).map((l) => l.tanggal)), [libur.data]);
  return (t: string): string | null => {
    if (hariAktifBelajar(t, hariAktif(sekolah.data), set)) return null;
    const l = libur.data?.find((x) => x.tanggal === t);
    return l ? `${l.jenis === "tidak_efektif" ? "Tidak ada kegiatan belajar" : "Hari libur"}: ${l.keterangan}` : "Bukan hari aktif belajar";
  };
}

export const pendidikAktif = (p: Profil[]) => p.filter((g) => g.aktif && g.peran.some((x) => x !== "superadmin")).sort((a, b) => a.nama.localeCompare(b.nama, "id"));

export default function KehadiranGuru() {
  const { isPimpinan } = useAuth();
  const [tab, setTab] = useState<"saya" | "harian" | "rekap">(isPimpinan ? "harian" : "saya");
  return (
    <>
      <KepalaHalaman judul="Kehadiran guru" />
      <main className="isi">
        {isPimpinan && <div className="pilih-chip" role="tablist">
          {isPimpinan && <button role="tab" aria-selected={tab === "harian"} className={"chip" + (tab === "harian" ? " terpilih" : "")} onClick={() => setTab("harian")}><IkonLabel teks="Semua guru" />Semua guru</button>}
          <button role="tab" aria-selected={tab === "saya"} className={"chip" + (tab === "saya" ? " terpilih" : "")} onClick={() => setTab("saya")}><IkonLabel teks="Kehadiran saya" />Kehadiran saya</button>
          {isPimpinan && <button role="tab" aria-selected={tab === "rekap"} className={"chip" + (tab === "rekap" ? " terpilih" : "")} onClick={() => setTab("rekap")}><IkonLabel teks="Rekap" />Rekap</button>}
        </div>}
        {tab === "saya" && <KehadiranSaya />}
        {tab === "harian" && isPimpinan && <Harian />}
        {tab === "rekap" && isPimpinan && <Rekap />}
      </main>
    </>
  );
}

function KehadiranSaya() {
  const { profil } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const hari = hariIni();
  const data = useAbsensiGuru(geser(hari, -40), geser(hari, 30));
  const milik = (data.data ?? []).filter((x) => x.guru_id === profil?.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const hariIniSaya = milik.find((x) => x.tanggal === hari);
  const [izin, setIzin] = useState<{ status: StatusGuru; dari: string; sampai: string; ket: string } | null>(null);
  const segarkan = () => { qc.invalidateQueries({ queryKey: ["absensi_guru"] }); qc.invalidateQueries({ queryKey: ["pengingat"] }); };
  const tidakEfektif = useHariEfektif();
  const ketHariIni = tidakEfektif(hari);

  const [proses, setProses] = useState(false);
  async function hadir() {
    if (proses) return;
    setProses(true);
    const { error } = await supabase.from("absensi_guru").upsert({ guru_id: profil!.id, tanggal: hari, status: "H", jam_datang: jamSekarang() }, { onConflict: "guru_id,tanggal", ignoreDuplicates: true });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar("Kehadiran hari ini tercatat");
  }
  async function ajukan() {
    if (!izin) return;
    if (izin.ket.trim().length < 3) return kabar("Tulis keterangan singkat", "salah");
    const sampai = izin.sampai && izin.sampai >= izin.dari ? izin.sampai : izin.dari;
    const baris = [];
    for (let t = izin.dari; t <= sampai && baris.length < 14; t = geser(t, 1)) {
      if (tidakEfektif(t)) continue;
      baris.push({ guru_id: profil!.id, tanggal: t, status: izin.status, keterangan: izin.ket.trim(), izin_status: "menunggu" });
    }
    if (!baris.length) return kabar("Tanggal yang dipilih bukan hari efektif", "salah");
    const { error } = await supabase.from("absensi_guru").upsert(baris, { onConflict: "guru_id,tanggal" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setIzin(null);
    kabar(`Ajuan ${LABEL_STATUS_GURU[izin.status].toLowerCase()} ${baris.length} hari terkirim ke kepala sekolah`);
  }
  async function batal(x: AbsensiGuru) {
    if (!(await tanya({ judul: "Batalkan ajuan?", isi: `${LABEL_STATUS_GURU[x.status]} ${tanggalPanjang(x.tanggal, true)}`, ya: "Batalkan", bahaya: true }))) return;
    const { error } = await supabase.from("absensi_guru").delete().eq("id", x.id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }

  return (
    <>
      <div className="kartu" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>{tanggalPanjang(hari, true)}</h2>
        {data.isLoading ? <Memuat /> : hariIniSaya ? (
          <Pesan jenis={hariIniSaya.status === "H" ? "berhasil" : "info"}>
            {hariIniSaya.status === "H" ? `Hadir${hariIniSaya.jam_datang ? ` pukul ${hariIniSaya.jam_datang.slice(0, 5)}` : ""}.` : `${LABEL_STATUS_GURU[hariIniSaya.status]} — ${hariIniSaya.izin_status === "menunggu" ? "menunggu persetujuan" : hariIniSaya.izin_status === "ditolak" ? "ditolak" : "tercatat"}.`}
          </Pesan>
        ) : ketHariIni ? <Pesan jenis="peringatan"><strong>{ketHariIni}.</strong> Kehadiran tidak perlu diisi.</Pesan> : (
          <button className="tombol utama" data-tur="hadir-guru" onClick={hadir} disabled={proses}><UserCheck size={20} /> Saya hadir hari ini</button>
        )}
        <button className="tombol kedua" onClick={() => setIzin({ status: "I", dari: hari, sampai: "", ket: "" })}><Clock size={20} /> Ajukan izin / sakit / dinas luar / cuti</button>
      </div>
      <div className="kartu" style={{ gap: 6 }}>
        <h2 style={{ margin: 0 }}>Riwayat saya</h2>
        {milik.length === 0 ? <p className="redup">Belum ada catatan.</p> : milik.slice(0, 40).map((x) => (
          <div key={x.id} className="baris-orang" style={{ cursor: "default", minHeight: 52 }}>
            <span className="lencana" style={{ background: WARNA[x.status], color: "#fff", minWidth: 34, textAlign: "center" }}>{x.status}</span>
            <span className="teks">
              <div className="tebal">{tanggalPanjang(x.tanggal, true)}</div>
              <div className="ket">{LABEL_STATUS_GURU[x.status]}{x.jam_datang ? ` · ${x.jam_datang.slice(0, 5)}` : ""}{x.keterangan ? ` · ${x.keterangan}` : ""}
                {x.izin_status && ` · ${x.izin_status === "menunggu" ? "menunggu" : x.izin_status === "disetujui" ? "disetujui" : "ditolak"}`}{x.catatan_kepsek ? ` · Catatan: ${x.catatan_kepsek}` : ""}</div>
            </span>
            {x.izin_status === "menunggu" && <button className="tombol tipis" onClick={() => batal(x)}><Ban size={18} /> Batalkan</button>}
          </div>
        ))}
      </div>
      {izin && (
        <Lembar judul="Ajukan ketidakhadiran" tutup={() => setIzin(null)}
          kaki={<><button className="tombol kedua" onClick={() => setIzin(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={ajukan}><Send size={18} /> Kirim ajuan</button></>}>
          <div className="pilih-chip">
            {(["S", "I", "DL", "C"] as StatusGuru[]).map((s) => <button key={s} className={"chip" + (izin.status === s ? " terpilih" : "")} onClick={() => setIzin({ ...izin, status: s })}>{LABEL_STATUS_GURU[s]}</button>)}
          </div>
          <div className="kisi-isian dua">
            <Isian label="Dari tanggal" type="date" value={izin.dari} min={geser(hari, -3)} max={geser(hari, 30)} onChange={(e) => setIzin({ ...izin, dari: e.target.value })} />
            <Isian label="Sampai (opsional)" type="date" value={izin.sampai} min={izin.dari} max={geser(hari, 30)} onChange={(e) => setIzin({ ...izin, sampai: e.target.value })} />
          </div>
          <label className="isian"><span>Keterangan</span><textarea rows={2} value={izin.ket} onChange={(e) => setIzin({ ...izin, ket: e.target.value })} placeholder="contoh: Diklat di Dinas Pendidikan Kabupaten" /></label>
          <small className="redup">Paling lama 14 hari sekali ajuan; hari tidak efektif dilewati.</small>
        </Lembar>
      )}
    </>
  );
}

function Harian() {
  const { profil } = useAuth();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const guru = usePengguna();
  const [tanggal, setTanggal] = useState(hariIni());
  const data = useAbsensiGuru(geser(hariIni(), -60), geser(hariIni(), 30));
  const daftar = pendidikAktif(guru.data ?? []);
  const hariItu = new Map((data.data ?? []).filter((x) => x.tanggal === tanggal).map((x) => [x.guru_id, x]));
  const menunggu = (data.data ?? []).filter((x) => x.izin_status === "menunggu").sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const [putus, setPutus] = useState<{ x: AbsensiGuru; setuju: boolean; catatan: string } | null>(null);
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "–";
  const segarkan = () => qc.invalidateQueries({ queryKey: ["absensi_guru"] });
  const tidakEfektif = useHariEfektif();
  const ketTgl = tidakEfektif(tanggal);
  const maks = geser(hariIni(), 30);

  async function atur(g: Profil, status: StatusGuru) {
    if (ketTgl) return kabar(ketTgl, "salah");
    const ada = hariItu.get(g.id);
    if (ada?.status === status) return;
    const { error } = await supabase.from("absensi_guru").upsert({
      guru_id: g.id, tanggal, status, izin_status: status === "H" || status === "A" ? null : "disetujui",
      jam_datang: status === "H" ? ada?.jam_datang ?? (tanggal === hariIni() ? jamSekarang() : null) : null,
      keterangan: ada?.keterangan ?? null, dicatat_oleh: profil?.id, diputuskan_oleh: status === "H" || status === "A" ? null : profil?.id,
    }, { onConflict: "guru_id,tanggal" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }
  async function semuaHadir() {
    if (ketTgl) return kabar(ketTgl, "salah");
    const baris = daftar.filter((g) => !hariItu.has(g.id)).map((g) => ({ guru_id: g.id, tanggal, status: "H", dicatat_oleh: profil?.id }));
    if (!baris.length) return kabar("Semua guru sudah tercatat", "info");
    const { error } = await supabase.from("absensi_guru").upsert(baris, { onConflict: "guru_id,tanggal", ignoreDuplicates: true });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar(`${baris.length} guru ditandai hadir`);
  }
  async function putuskan() {
    if (!putus) return;
    const { error } = await supabase.from("absensi_guru").update({
      izin_status: putus.setuju ? "disetujui" : "ditolak", catatan_kepsek: putus.catatan.trim() || null, diputuskan_oleh: profil?.id,
      ...(putus.setuju ? {} : { status: "A" as StatusGuru }),
    }).eq("id", putus.x.id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setPutus(null);
    kabar(putus.setuju ? "Izin disetujui" : "Izin ditolak (tercatat tanpa keterangan)");
  }

  const jumlah = URUT.map((s) => [s, [...hariItu.values()].filter((x) => x.status === s && x.izin_status !== "ditolak").length] as const);

  return (
    <>
      {menunggu.length > 0 && (
        <div className="kartu" style={{ gap: 8, borderLeft: "5px solid var(--oranye, #F0841F)" }}>
          <h2 style={{ margin: 0 }}>Ajuan izin menunggu ({menunggu.length})</h2>
          {menunggu.map((x) => (
            <div key={x.id} className="baris-orang" style={{ cursor: "default", minHeight: 56, flexWrap: "wrap" }}>
              <span className="teks" style={{ flex: "1 1 240px" }}><div className="tebal">{nama(x.guru_id)} · {LABEL_STATUS_GURU[x.status]}</div><div className="ket">{tanggalPanjang(x.tanggal, true)}{x.keterangan ? ` · ${x.keterangan}` : ""}</div></span>
              <button className="tombol utama kecil" onClick={() => setPutus({ x, setuju: true, catatan: "" })}><Check size={16} /> Setujui</button>
              <button className="tombol kedua kecil" onClick={() => setPutus({ x, setuju: false, catatan: "" })}><X size={16} /> Tolak</button>
            </div>
          ))}
          <Link className="tombol tipis" style={{ alignSelf: "flex-start" }} to="/absensi?tab=pengganti"><UserPlus size={18} /> Tunjuk guru pengganti</Link>
        </div>
      )}
      <div className="kartu" style={{ gap: 10 }}>
        <div className="pilih-tanggal">
          <button className="tombol-ikon" aria-label="Hari sebelumnya" onClick={() => setTanggal(geser(tanggal, -1))}><ChevronLeft /></button>
          <label className="tanggal-lengkap" title="Ketuk untuk memilih tanggal">
            <CalendarDays size={22} />
            <span><strong>{tanggalPanjang(tanggal, true)}</strong><small>{tanggal === hariIni() ? "Hari ini" : ketTgl ? "Bukan hari efektif" : "Hari efektif"}</small></span>
            <input type="date" value={tanggal} max={maks} aria-label="Tanggal" onChange={(e) => e.target.value && setTanggal(e.target.value)}
              onClick={(e) => { try { (e.target as HTMLInputElement).showPicker?.(); } catch { /* abaikan */ } }} />
          </label>
          <button className="tombol-ikon" aria-label="Hari berikutnya" disabled={tanggal >= maks} onClick={() => setTanggal(geser(tanggal, 1))}><ChevronRight /></button>
        </div>
        {ketTgl && <Pesan jenis="peringatan"><strong>{ketTgl}.</strong> Kehadiran guru tidak bisa diisi pada tanggal ini.</Pesan>}
        <div className="pilih-chip" style={{ fontSize: 14 }}>
          {jumlah.map(([s, n]) => <span key={s} className="lencana" style={{ background: WARNA[s], color: "#fff" }}>{LABEL_STATUS_GURU[s]} {n}</span>)}
          <span className="lencana abu">Belum {daftar.filter((g) => !hariItu.has(g.id)).length}</span>
        </div>
        {!ketTgl && <button className="tombol kedua" onClick={semuaHadir}><UserCheck size={20} /> Tandai hadir semua yang belum tercatat</button>}
      </div>
      {ketTgl ? null : guru.isLoading || data.isLoading ? <Memuat /> : daftar.length === 0 ? <Kosong ikon={UserCheck} judul="Belum ada akun guru" /> : (
        <div className="daftar-menu">
          {daftar.map((g) => {
            const x = hariItu.get(g.id);
            return (
              <div key={g.id} className="kartu" style={{ gap: 6, padding: 12 }}>
                <div className="tebal">{g.nama}</div>
                <div className="kecil-teks redup">{x ? `${LABEL_STATUS_GURU[x.status]}${x.jam_datang ? ` · ${x.jam_datang.slice(0, 5)}` : ""}${x.izin_status === "menunggu" ? " · ajuan menunggu" : x.izin_status === "ditolak" ? " · ditolak" : ""}${x.keterangan ? ` · ${x.keterangan}` : ""}` : "Belum tercatat"}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0,1fr))", gap: 4 }}>
                  {URUT.map((s) => (
                    <button key={s} title={LABEL_STATUS_GURU[s]} aria-pressed={x?.status === s} onClick={() => atur(g, s)}
                      style={{ minHeight: 42, borderRadius: 10, fontWeight: 800, border: `2px solid ${WARNA[s]}`, cursor: "pointer", background: x?.status === s ? WARNA[s] : "#fff", color: x?.status === s ? "#fff" : WARNA[s] }}>{s}</button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="kecil-teks redup">H hadir · S sakit · I izin · DL dinas luar · C cuti · A tanpa keterangan.</p>
      {putus && (
        <Lembar judul={putus.setuju ? "Setujui izin" : "Tolak izin"} tutup={() => setPutus(null)}
          kaki={<><button className="tombol kedua" onClick={() => setPutus(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={putuskan}><X size={18} /> {putus.setuju ? "Setujui" : "Tolak"}</button></>}>
          <p>{nama(putus.x.guru_id)} · {LABEL_STATUS_GURU[putus.x.status]} · {tanggalPanjang(putus.x.tanggal, true)}</p>
          {putus.x.keterangan && <Pesan>“{putus.x.keterangan}”</Pesan>}
          <label className="isian"><span>Catatan untuk guru (boleh kosong)</span><textarea rows={2} value={putus.catatan} onChange={(e) => setPutus({ ...putus, catatan: e.target.value })} /></label>
        </Lembar>
      )}
    </>
  );
}

function Rekap() {
  const guru = usePengguna();
  const sekolah = useSekolah();
  const libur = useHariLibur();
  const { semester } = usePeriodeAktif();
  const r = useRentang(semester);
  const data = useAbsensiGuru(r.batas.dari, r.batas.sampai);
  const daftar = pendidikAktif(guru.data ?? []);
  const setLibur = useMemo(() => new Set((libur.data ?? []).map((l) => l.tanggal)), [libur.data]);
  const efektif = hariEfektif(r.batas.dari, [r.batas.sampai, hariIni()].sort()[0], hariAktif(sekolah.data), setLibur);
  const setEfektif = new Set(efektif);
  const [urut, setUrut] = useState<"nama" | "hadir">("nama");
  const [cetak, setCetak] = useState(false);
  const kertas = sekolah.data?.kertas ?? "F4";
  const [kw, kh] = UKURAN_KERTAS[kertas];
  const margin = teksMargin(marginSekolah(sekolah.data, 12));
  useEffect(() => {
    if (!cetak) return;
    const el = document.createElement("style");
    el.textContent = `@page { size: ${kh}mm ${kw}mm; margin: 0; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [cetak, kw, kh, margin]);
  // kolom harian hanya bila rentangnya paling lama satu bulan
  const semuaEfektif = hariEfektif(r.batas.dari, r.batas.sampai, hariAktif(sekolah.data), setLibur);
  const kolomHari = semuaEfektif.length <= 31 ? semuaEfektif : [];
  const peta = new Map((data.data ?? []).filter((x) => x.izin_status !== "menunggu").map((x) => [`${x.guru_id}|${x.tanggal}`, x.izin_status === "ditolak" ? "A" : x.status]));
  const baris = daftar.map((g) => {
    const milik = (data.data ?? []).filter((x) => x.guru_id === g.id && setEfektif.has(x.tanggal) && x.izin_status !== "menunggu");
    const n = Object.fromEntries(URUT.map((s) => [s, milik.filter((x) => (x.izin_status === "ditolak" ? "A" : x.status) === s).length])) as Record<StatusGuru, number>;
    const tercatat = milik.length;
    return { g, n, tercatat, persen: efektif.length ? Math.round((n.H + n.DL) * 100 / efektif.length) : 0 };
  }).sort((a, b) => urut === "nama" ? a.g.nama.localeCompare(b.g.nama, "id") : b.persen - a.persen);

  async function unduh() {
    await unduhExcel(`Rekap kehadiran guru ${r.batas.label}`.replace(/[/\\:]/g, "-"), [
      { nama: "Rekap", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "Nama guru", kunci: "nama", lebar: 32 }, { judul: "NIP", kunci: "nip", lebar: 22 },
        ...URUT.map((s) => ({ judul: LABEL_STATUS_GURU[s], kunci: s, lebar: 10 })), { judul: "Belum tercatat", kunci: "kosong", lebar: 12 }, { judul: "% hadir (+DL)", kunci: "persen", lebar: 12 },
      ], data: baris.map((b, i) => ({ no: i + 1, nama: b.g.nama, nip: b.g.nip ?? "", ...b.n, kosong: Math.max(0, efektif.length - b.tercatat), persen: b.persen })) },
      { nama: "Rincian", kolom: [
        { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Nama guru", kunci: "nama", lebar: 30 }, { judul: "Status", kunci: "status", lebar: 16 },
        { judul: "Jam datang", kunci: "jam", lebar: 10 }, { judul: "Keterangan", kunci: "keterangan", lebar: 36 }, { judul: "Persetujuan", kunci: "izin", lebar: 12 },
      ], data: (data.data ?? []).filter((x) => daftar.some((g) => g.id === x.guru_id)).map((x) => ({ tanggal: x.tanggal, nama: daftar.find((g) => g.id === x.guru_id)?.nama ?? "", status: LABEL_STATUS_GURU[x.status], jam: x.jam_datang?.slice(0, 5) ?? "", keterangan: x.keterangan ?? "", izin: x.izin_status ?? "" })) },
    ], [`Rekap kehadiran guru ${sekolah.data?.nama ?? ""}, ${r.batas.label} (${r.batas.dari} s.d. ${r.batas.sampai}). Hari efektif sampai hari ini: ${efektif.length}. Izin yang ditolak dihitung tanpa keterangan; ajuan yang masih menunggu belum dihitung.`]);
  }

  return (
    <>
      <PilihRentang r={r} tombol={<>
        <button className="tombol kedua" style={{ flex: 1 }} onClick={unduh} disabled={!daftar.length}><Download size={20} /> Excel</button>
        <button className="tombol utama" style={{ flex: 1 }} onClick={() => setCetak(true)} disabled={!daftar.length || data.isLoading}><Eye size={20} /> Cetak / PDF</button>
      </>} />
      <Pesan>Rekap {r.batas.label}. Hari efektif sampai hari ini: <strong>{efektif.length}</strong>.</Pesan>
      <Pilihan label="Urutkan" nilai={urut} ubah={(v) => setUrut(v as "nama" | "hadir")} pilihan={[{ nilai: "nama", label: "Nama" }, { nilai: "hadir", label: "Persentase hadir" }]} />
      {data.isLoading ? <Memuat /> : (
        <div className="kartu" style={{ overflowX: "auto", padding: 0 }}>
          <table className="tabel">
            <thead><tr><th>Guru</th>{URUT.map((s) => <th key={s} className="angka">{s}</th>)}<th className="angka">%</th></tr></thead>
            <tbody>{baris.map((b) => (
              <tr key={b.g.id}><td>{b.g.nama}</td>{URUT.map((s) => <td key={s} className="angka">{b.n[s] || ""}</td>)}<td className="angka">{b.persen}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {cetak && sekolah.data && (
        <JendelaCetak judul={`Pratinjau: Kehadiran guru · ${r.batas.label}`} kertas={kertas} lanskap tutup={() => setCetak(false)}
          gaya={{ ["--lebar" as string]: `${kw}mm`, ["--tinggi" as string]: `${kh}mm`, ["--margin-l" as string]: margin, ["--margin" as string]: margin }}
          aksi={<AksiCetak ikon={<FileSpreadsheet size={22} />} label="Unduh Excel" warna="hijau" onClick={unduh} />}>
          <Halaman kelas="lanskap">
            <div style={{ marginBottom: "2mm" }}><Kop sekolah={sekolah.data} skala={0.7} /></div>
            <div style={{ textAlign: "center", fontWeight: 700, fontSize: "12.5pt" }}>DAFTAR HADIR GURU</div>
            <div style={{ textAlign: "center", fontSize: "10pt", marginBottom: "3mm" }}>
              {r.batas.label.charAt(0).toUpperCase() + r.batas.label.slice(1)} ({tanggalPanjang(r.batas.dari)} – {tanggalPanjang(r.batas.sampai)}) · hari efektif {efektif.length}
            </div>
            <table className="tabel-cetak leger">
              <thead>
                <tr>
                  <th rowSpan={kolomHari.length ? 2 : 1} style={{ width: "7mm" }}>No</th>
                  <th rowSpan={kolomHari.length ? 2 : 1}>Nama / NIP</th>
                  {kolomHari.length > 0 && <th colSpan={kolomHari.length}>Tanggal</th>}
                  {URUT.map((s) => <th key={s} rowSpan={kolomHari.length ? 2 : 1} style={{ width: "8mm" }}>{s}</th>)}
                  <th rowSpan={kolomHari.length ? 2 : 1} style={{ width: "10mm" }}>%</th>
                </tr>
                {kolomHari.length > 0 && <tr>{kolomHari.map((t) => <th key={t} style={{ width: "5.5mm", padding: "0.6mm" }}>{Number(t.slice(8))}</th>)}</tr>}
              </thead>
              <tbody>
                {baris.map((b, i) => (
                  <tr key={b.g.id}>
                    <td className="tengah">{i + 1}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{b.g.nama}{b.g.nip ? <div style={{ fontSize: "7.5pt" }}>NIP {b.g.nip}</div> : null}</td>
                    {kolomHari.map((t) => {
                      const st = peta.get(`${b.g.id}|${t}`);
                      return <td key={t} className="tengah" style={{ padding: "0.6mm", fontSize: "8pt", color: st && st !== "H" ? WARNA[st as StatusGuru] : undefined, fontWeight: st && st !== "H" ? 700 : 400 }}>{st === "H" ? "•" : st ?? ""}</td>;
                    })}
                    {URUT.map((s) => <td key={s} className="tengah">{b.n[s] || ""}</td>)}
                    <td className="tengah">{b.persen}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "8mm", marginTop: "3mm", fontSize: "9.5pt" }}>
              <div>Keterangan: • = hadir · S = sakit · I = izin · DL = dinas luar · C = cuti · A = tanpa keterangan.<br />% = (hadir + dinas luar) ÷ hari efektif.</div>
              <div className="tanpa-pecah" style={{ fontSize: "10.5pt" }}>
                <TandaTangan atas={`${(sekolah.data.kabupaten ?? "").replace(/^Kab(upaten)?\.?\s*/i, "")}, ${tanggalPanjang(hariIni())}`} jabatan="Kepala Sekolah," nama={sekolah.data.kepala_nama ?? ""} nip={sekolah.data.kepala_nip ?? null} />
              </div>
            </div>
          </Halaman>
        </JendelaCetak>
      )}
    </>
  );
}
