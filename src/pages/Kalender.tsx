// Kalender akademik: hari libur (tidak dihitung hari efektif) dan agenda sekolah (ujian, rapat, pembagian rapor, kegiatan).
import { Halaman } from "../cetak/Halaman";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, Check, ChevronLeft, ChevronRight, Download, Eye, Palette, Pencil, Save, Trash2, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useAgenda, useHariLibur, usePeriodeAktif, useSekolah } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { geser, hariEfektif, hariIni, iso, keDate, hariAktif } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import { unduhExcel } from "../lib/excel";
import { LABEL_AGENDA, type Agenda, type JenisAgenda } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, UbinStat, useToast } from "../components/ui";
import { JendelaCetak, UKURAN_KERTAS } from "../components/JendelaCetak";
import { Kop } from "../components/Kop";
import { TandaTangan } from "../cetak/DokumenRapor";
import { marginSekolah, teksMargin } from "../lib/halaman";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const WARNA_AGENDA: Record<JenisAgenda | "libur" | "tidak_efektif", string> = {
  libur: "#C62828", tidak_efektif: "#8C9DB8", ujian: "#6D3FD6", rapat: "#1E5AA8", rapor: "#1E8E4F", kegiatan: "#F0841F", upacara: "#0E8FA0",
  peringatan: "#E0488C", kokurikuler: "#2FA36B", lomba: "#F5A800", pelatihan: "#3C7BD6", mpls: "#AF2E68", ekskul: "#C2620C", supervisi: "#4E25A8", lainnya: "#66778F",
};
/** Pilihan warna jadwal (bisa juga warna bebas). */
const PALET = ["#C62828", "#E0488C", "#F0841F", "#F5A800", "#2FA36B", "#1E8E4F", "#0E8FA0", "#1E5AA8", "#3C7BD6", "#6D3FD6", "#4E25A8", "#66778F"];
const warnaAgenda = (a: Agenda) => a.warna || WARNA_AGENDA[a.jenis] || WARNA_AGENDA.lainnya;
type JenisForm = JenisAgenda | "libur" | "tidak_efektif";
type Form = { jenis: JenisForm; mulai: string; selesai: string; judul: string; keterangan: string; warna: string; id?: string };

export default function Kalender() {
  const { isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const libur = useHariLibur();
  const agenda = useAgenda();
  const { semester } = usePeriodeAktif();
  const [bulan, setBulan] = useState(hariIni().slice(0, 7));
  const [pilih, setPilih] = useState(hariIni());
  const [form, setForm] = useState<Form | null>(null);
  const hariSekolah = hariAktif(sekolah.data);

  const petaLibur = useMemo(() => new Map((libur.data ?? []).map((l) => [l.tanggal, l])), [libur.data]);
  const setLibur = useMemo(() => new Set(petaLibur.keys()), [petaLibur]);
  const agendaPada = (t: string) => (agenda.data ?? []).filter((a) => a.mulai <= t && a.selesai >= t);

  const [y, m] = bulan.split("-").map(Number);
  const awal = `${bulan}-01`;
  const akhir = iso(new Date(y, m, 0));
  const sel = useMemo(() => {
    const geserAwal = (keDate(awal).getDay() + 6) % 7;
    const hasil: (string | null)[] = Array(geserAwal).fill(null);
    for (let t = awal; t <= akhir; t = geser(t, 1)) hasil.push(t);
    while (hasil.length % 7) hasil.push(null);
    return hasil;
  }, [awal, akhir]);
  const efektifBulan = hariEfektif(awal, akhir, hariSekolah, setLibur).length;
  const efektifSmt = semester?.tanggal_mulai && semester.tanggal_selesai ? hariEfektif(semester.tanggal_mulai, semester.tanggal_selesai, hariSekolah, setLibur).length : null;
  const agendaBulan = (agenda.data ?? []).filter((a) => a.mulai <= akhir && a.selesai >= awal);
  const liburBulan = (libur.data ?? []).filter((l) => l.tanggal >= awal && l.tanggal <= akhir);
  const ubahBulan = (n: number) => { const d = new Date(y, m - 1 + n, 1); setBulan(iso(d).slice(0, 7)); };
  const bukanSekolah = (t: string) => !hariSekolah.includes(((keDate(t).getDay() + 6) % 7) + 1);
  const [cetak, setCetak] = useState(false);
  const kertas = sekolah.data?.kertas ?? "F4";
  const [kw, kh] = UKURAN_KERTAS[kertas];
  const margin = teksMargin(marginSekolah(sekolah.data, 12));
  // kalender + daftar agenda + tanda tangan diusahakan muat satu lembar mendatar: tinggi kotak tanggal menyesuaikan
  const mg = marginSekolah(sekolah.data, 12);
  const tinggiSel = (() => {
    const pekan = Math.max(4, Math.ceil(sel.length / 7));
    const nAgenda = agendaBulan.length + liburBulan.length;
    const bawah = Math.max(38, 10 + 6 * (nAgenda + 1));
    const ruang = kw - mg.atas - mg.bawah - 26 - 14 - 8 - 6 - bawah;
    return Math.round(Math.max(11, Math.min(21, ruang / pekan)) * 10) / 10;
  })();
  useEffect(() => {
    if (!cetak) return;
    const el = document.createElement("style");
    el.textContent = `@page { size: ${kh}mm ${kw}mm; margin: 0; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [cetak, kw, kh, margin]);
  const formBaru = (t: string): Form => ({ jenis: "kegiatan", mulai: t, selesai: "", judul: "", keterangan: "", warna: "" });

  async function simpan() {
    if (!form) return;
    const selesai = form.selesai && form.selesai >= form.mulai ? form.selesai : form.mulai;
    if (!form.mulai || form.judul.trim().length < 2) return kabar("Isi tanggal dan nama kegiatan", "salah");
    if (form.jenis === "libur" || form.jenis === "tidak_efektif") {
      const baris: { tanggal: string; keterangan: string; jenis: string }[] = [];
      for (let t = form.mulai; t <= selesai && baris.length <= 60; t = geser(t, 1)) baris.push({ tanggal: t, keterangan: form.judul.trim(), jenis: form.jenis });
      const { error } = await supabase.from("hari_libur").upsert(baris, { onConflict: "tanggal" });
      if (error) return kabar(pesanGalat(error), "salah");
      qc.invalidateQueries({ queryKey: ["hari_libur"] });
      kabar(`${baris.length} hari ${form.jenis === "libur" ? "libur" : "tidak efektif"} tersimpan`);
    } else {
      const isi = { mulai: form.mulai, selesai, judul: form.judul.trim(), jenis: form.jenis, keterangan: form.keterangan.trim() || null, warna: form.warna || null };
      const { error } = form.id ? await supabase.from("agenda").update(isi).eq("id", form.id) : await supabase.from("agenda").insert(isi);
      if (error) return kabar(pesanGalat(error), "salah");
      qc.invalidateQueries({ queryKey: ["agenda"] });
      kabar("Agenda tersimpan");
    }
    setForm(null);
  }
  async function hapusAgenda(a: Agenda) {
    if (!(await tanya({ judul: "Hapus agenda?", isi: a.judul, ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("agenda").delete().eq("id", a.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["agenda"] });
  }
  async function hapusLibur(id: string) {
    const { error } = await supabase.from("hari_libur").delete().eq("id", id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["hari_libur"] });
  }
  async function unduh() {
    const dari = semester?.tanggal_mulai ?? awal;
    const sampai = semester?.tanggal_selesai ?? akhir;
    const baris = [
      ...(agenda.data ?? []).filter((a) => a.selesai >= dari && a.mulai <= sampai).map((a) => ({ mulai: a.mulai, selesai: a.selesai, jenis: LABEL_AGENDA[a.jenis], judul: a.judul, ket: a.keterangan ?? "" })),
      ...(libur.data ?? []).filter((l) => l.tanggal >= dari && l.tanggal <= sampai).map((l) => ({ mulai: l.tanggal, selesai: l.tanggal, jenis: l.jenis === "tidak_efektif" ? "Tidak efektif" : "Libur", judul: l.keterangan, ket: "" })),
    ].sort((a, b) => a.mulai.localeCompare(b.mulai));
    await unduhExcel(`Kalender akademik ${semester ? `semester ${semester.nomor}` : bulan}`, [{
      nama: "Kalender", kolom: [
        { judul: "Mulai", kunci: "mulai", lebar: 12 }, { judul: "Selesai", kunci: "selesai", lebar: 12 }, { judul: "Jenis", kunci: "jenis", lebar: 16 },
        { judul: "Kegiatan", kunci: "judul", lebar: 44 }, { judul: "Keterangan", kunci: "ket", lebar: 40 },
      ], data: baris,
    }], [`Kalender akademik ${sekolah.data?.nama ?? ""}, ${dari} s.d. ${sampai}.${efektifSmt !== null ? ` Hari efektif semester: ${efektifSmt}.` : ""}`]);
  }

  const daftarHari = [...agendaPada(pilih).map((a) => ({ a })), ...(petaLibur.get(pilih) ? [{ l: petaLibur.get(pilih)! }] : [])];

  return (
    <>
      <KepalaHalaman judul="Kalender akademik" sub={semester ? `Semester ${semester.nomor}` : undefined}
        aksi={isPimpinan ? <button className="tombol utama kecil" onClick={() => setForm(formBaru(pilih))}><CalendarPlus size={18} /> Tambah</button> : undefined} />
      <main className="isi">
        <div className="kisi-statistik">
          <UbinStat ikon={CalendarCheck2} warna="hijau" nilai={efektifBulan} label={`hari efektif ${BULAN[m - 1]}`} />
          {efektifSmt !== null && <UbinStat ikon={CalendarRange} warna="biru" nilai={efektifSmt} label={`hari efektif semester ${semester?.nomor}`} />}
          <UbinStat ikon={CalendarClock} warna="ungu" nilai={agendaBulan.length} label="agenda bulan ini" />
        </div>

        <div className="kartu" style={{ gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button className="tombol-ikon" aria-label="Bulan sebelumnya" onClick={() => ubahBulan(-1)}><ChevronLeft /></button>
            <h2 style={{ flex: 1, textAlign: "center", margin: 0 }}>{BULAN[m - 1]} {y}</h2>
            <button className="tombol-ikon" aria-label="Bulan berikutnya" onClick={() => ubahBulan(1)}><ChevronRight /></button>
          </div>
          {libur.isLoading || agenda.isLoading ? <Memuat /> : (
            <div className="kalender-kisi" role="grid" aria-label={`Kalender ${BULAN[m - 1]} ${y}`}>
              {HARI.map((h) => <div key={h} className="kalender-hari">{h}</div>)}
              {sel.map((t, i) => {
                if (!t) return <div key={i} />;
                const lb = petaLibur.get(t);
                const ag = agendaPada(t);
                const kelas = "kalender-sel" + (t === pilih ? " terpilih" : "") + (t === hariIni() ? " hari-ini" : "") + (lb ? (lb.jenis === "tidak_efektif" ? " tak-efektif" : " libur") : bukanSekolah(t) ? " minggu" : "");
                return (
                  <button key={t} className={kelas} onClick={() => setPilih(t)} aria-label={`${tanggalPanjang(t, true)}${lb ? ", libur" : ""}${ag.length ? `, ${ag.length} agenda` : ""}`}>
                    <span>{Number(t.slice(8))}</span>
                    <span className="kalender-titik">{ag.slice(0, 4).map((a) => <i key={a.id} style={{ background: warnaAgenda(a) }} />)}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="pilih-chip" style={{ fontSize: 13 }}>
            {(["libur", "tidak_efektif"] as const).map((j) => (
              <span key={j} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 10, height: 10, borderRadius: 5, background: WARNA_AGENDA[j], display: "inline-block" }} />{j === "libur" ? "Libur" : "Tidak efektif"}</span>
            ))}
            {[...new Map(agendaBulan.map((a) => [warnaAgenda(a) + a.jenis, a])).values()].map((a) => (
              <span key={a.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 10, height: 10, borderRadius: 5, background: warnaAgenda(a), display: "inline-block" }} />{LABEL_AGENDA[a.jenis]}</span>
            ))}
          </div>
        </div>

        <div className="kartu" style={{ gap: 8 }}>
          <h2 style={{ margin: 0 }}>{tanggalPanjang(pilih, true)}</h2>
          {daftarHari.length === 0 ? <p className="redup">{bukanSekolah(pilih) ? "Bukan hari sekolah." : "Hari sekolah biasa."}</p> : daftarHari.map((x) => "a" in x ? (
            <BarisAgenda key={x.a.id} a={x.a} bisa={isPimpinan} ubah={() => setForm({ id: x.a.id, jenis: x.a.jenis, mulai: x.a.mulai, selesai: x.a.selesai, judul: x.a.judul, keterangan: x.a.keterangan ?? "", warna: x.a.warna ?? "" })} hapus={() => hapusAgenda(x.a)} />
          ) : (
            <div key={x.l.id} className="baris-orang" style={{ cursor: "default", minHeight: 52 }}>
              <span className="teks"><div className="tebal" style={{ color: WARNA_AGENDA[x.l.jenis === "tidak_efektif" ? "tidak_efektif" : "libur"] }}>{x.l.jenis === "tidak_efektif" ? "Tidak ada kegiatan belajar" : "Libur"}</div><div className="ket">{x.l.keterangan}</div></span>
              {isPimpinan && <button className="tombol-ikon" style={{ background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Hapus libur" onClick={() => hapusLibur(x.l.id)}><Trash2 size={18} /></button>}
            </div>
          ))}
        </div>

        <div className="kartu" style={{ gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h2 style={{ margin: 0, flex: 1 }}>Agenda {BULAN[m - 1]}</h2>
            <button className="tombol tipis" onClick={() => setCetak(true)}><Eye size={18} /> Cetak bulanan</button>
            <button className="tombol tipis" onClick={unduh}><Download size={18} /> Excel {semester ? "semester" : ""}</button>
          </div>
          {agendaBulan.length === 0 && liburBulan.length === 0 ? <Kosong ikon={CalendarDays} judul="Belum ada agenda" ket={isPimpinan ? "Tekan Tambah untuk mencatat ujian, rapat, pembagian rapor, atau hari libur." : undefined} /> : (
            <>
              {agendaBulan.map((a) => <BarisAgenda key={a.id} a={a} bisa={isPimpinan} ubah={() => setForm({ id: a.id, jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, judul: a.judul, keterangan: a.keterangan ?? "", warna: a.warna ?? "" })} hapus={() => hapusAgenda(a)} />)}
              {liburBulan.length > 0 && <p className="kecil-teks"><strong style={{ color: WARNA_AGENDA.libur }}>Libur:</strong> {liburBulan.map((l) => `${Number(l.tanggal.slice(8))} (${l.keterangan})`).join(", ")}</p>}
            </>
          )}
        </div>
      </main>

      {form && (
        <Lembar judul={form.id ? "Ubah agenda" : "Tambah ke kalender"} tutup={() => setForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
          {!form.id && (
            <Pilihan label="Jenis" nilai={form.jenis} ubah={(v) => setForm({ ...form, jenis: v as JenisForm })}
              pilihan={[{ nilai: "libur", label: "Hari libur" }, { nilai: "tidak_efektif", label: "Tidak ada kegiatan belajar (tidak efektif)" }, ...Object.entries(LABEL_AGENDA).map(([k, l]) => ({ nilai: k, label: l }))]} />
          )}
          {(form.jenis === "libur" || form.jenis === "tidak_efektif") && <Pesan>Tanggal ini tidak dihitung hari efektif: absensi murid dan kehadiran guru tidak bisa diisi.</Pesan>}
          <div className="kisi-isian dua">
            <Isian label="Mulai" type="date" value={form.mulai} onChange={(e) => setForm({ ...form, mulai: e.target.value })} />
            <Isian label="Sampai (opsional)" type="date" value={form.selesai} min={form.mulai} onChange={(e) => setForm({ ...form, selesai: e.target.value })} />
          </div>
          <Isian label={form.jenis === "libur" || form.jenis === "tidak_efektif" ? "Keterangan" : "Nama kegiatan"} value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })}
            placeholder={form.jenis === "libur" ? "contoh: Libur semester ganjil" : form.jenis === "tidak_efektif" ? "contoh: Class meeting" : "contoh: Asesmen sumatif akhir semester"} />
          {form.jenis !== "libur" && form.jenis !== "tidak_efektif" && (
            <>
              <label className="isian"><span>Keterangan (opsional)</span><textarea rows={2} value={form.keterangan} placeholder="Tempat, waktu, atau penanggung jawab" onChange={(e) => setForm({ ...form, keterangan: e.target.value })} /></label>
              <div className="isian">
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Palette size={18} /> Warna jadwal</span>
                <div className="palet-warna">
                  {PALET.map((w) => {
                    const aktif = (form.warna || WARNA_AGENDA[form.jenis as JenisAgenda]).toLowerCase() === w.toLowerCase();
                    return <button key={w} type="button" className={"palet" + (aktif ? " aktif" : "")} style={{ background: w }} aria-label={`Warna ${w}`} onClick={() => setForm({ ...form, warna: w })}>{aktif && <Check size={18} color="#fff" />}</button>;
                  })}
                  <label className="palet bebas" title="Warna lain"><input type="color" value={form.warna || WARNA_AGENDA[form.jenis as JenisAgenda]} onChange={(e) => setForm({ ...form, warna: e.target.value })} /><Pencil size={16} /></label>
                  {form.warna && <button type="button" className="tombol tipis kecil" onClick={() => setForm({ ...form, warna: "" })}>Warna bawaan</button>}
                </div>
              </div>
            </>
          )}
        </Lembar>
      )}

      {cetak && sekolah.data && (
        <JendelaCetak judul={`Pratinjau: Kalender ${BULAN[m - 1]} ${y}`} kertas={kertas} lanskap tutup={() => setCetak(false)}
          gaya={{ ["--lebar" as string]: `${kw}mm`, ["--tinggi" as string]: `${kh}mm`, ["--margin-l" as string]: margin, ["--margin" as string]: margin }}>
          <Halaman kelas="lanskap">
            <div style={{ marginBottom: "2mm" }}><Kop sekolah={sekolah.data} skala={0.7} /></div>
            <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt" }}>KALENDER AKADEMIK BULAN {BULAN[m - 1].toUpperCase()} {y}</div>
            <div style={{ textAlign: "center", fontSize: "10pt", marginBottom: "3mm" }}>
              {semester ? `Semester ${semester.nomor} · ` : ""}Hari efektif bulan ini: {efektifBulan} hari
            </div>
            <table className="tabel-cetak kalender-cetak" style={{ ["--tinggi-sel" as string]: `${tinggiSel}mm` }}>
              <thead><tr>{["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: sel.length / 7 }, (_, r) => (
                  <tr key={r}>
                    {sel.slice(r * 7, r * 7 + 7).map((t, i) => {
                      if (!t) return <td key={i} style={{ background: "var(--permukaan-2)" }} />;
                      const lb = petaLibur.get(t);
                      const merah = lb?.jenis !== "tidak_efektif" && (lb || keDate(t).getDay() === 0);
                      return (
                        <td key={t} style={{ background: lb ? (lb.jenis === "tidak_efektif" ? "#eef1f5" : "#fdecec") : bukanSekolah(t) ? "#f7f8fa" : undefined }}>
                          <div style={{ fontWeight: 700, fontSize: "11pt", color: merah ? "#C62828" : undefined }}>{Number(t.slice(8))}</div>
                          {lb && <div className="kc-item" style={{ color: lb.jenis === "tidak_efektif" ? "#4a5568" : "#C62828" }}>{lb.keterangan}</div>}
                          {agendaPada(t).map((a) => <div key={a.id} className="kc-item" style={{ background: warnaAgenda(a), color: "#fff" }}>{a.judul}</div>)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: "flex", gap: "8mm", marginTop: "4mm", alignItems: "flex-start" }}>
              <div style={{ flex: 1, fontSize: "9.5pt" }}>
                <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Daftar agenda</div>
                {agendaBulan.length === 0 && liburBulan.length === 0 ? <div>-</div> : (
                  <table className="tabel-cetak" style={{ fontSize: "9pt" }}>
                    <thead><tr><th style={{ width: "8mm" }}>No</th><th style={{ width: "38mm" }}>Tanggal</th><th>Kegiatan</th><th style={{ width: "34mm" }}>Jenis</th></tr></thead>
                    <tbody>
                      {[...agendaBulan.map((a) => ({ k: a.id, mulai: a.mulai, tgl: a.mulai === a.selesai ? tanggalPanjang(a.mulai) : `${Number(a.mulai.slice(8))}–${tanggalPanjang(a.selesai)}`, judul: a.judul, jenis: LABEL_AGENDA[a.jenis], warna: warnaAgenda(a) })),
                        ...liburBulan.map((l) => ({ k: l.id, mulai: l.tanggal, tgl: tanggalPanjang(l.tanggal), judul: l.keterangan, jenis: l.jenis === "tidak_efektif" ? "Tidak efektif" : "Libur", warna: WARNA_AGENDA[l.jenis === "tidak_efektif" ? "tidak_efektif" : "libur"] }))]
                        .sort((a, b) => a.mulai.localeCompare(b.mulai)).map((x, i) => (
                          <tr key={x.k}><td className="tengah" style={{ padding: "0.8mm 1mm", fontSize: "9pt" }}>{i + 1}</td><td style={{ padding: "0.8mm 1.5mm", fontSize: "9pt" }}>{x.tgl}</td>
                            <td style={{ padding: "0.8mm 1.5mm", fontSize: "9pt" }}><span style={{ display: "inline-block", width: "3mm", height: "3mm", borderRadius: "50%", background: x.warna, marginRight: "1.5mm", verticalAlign: "middle" }} />{x.judul}</td>
                            <td style={{ padding: "0.8mm 1.5mm", fontSize: "9pt" }}>{x.jenis}</td></tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div className="tanpa-pecah" style={{ fontSize: "10.5pt" }}>
                <TandaTangan atas={`${(sekolah.data.kabupaten ?? "").replace(/^Kab(upaten)?\.?\s*/i, "")}, ${tanggalPanjang(hariIni())}`} jabatan="Mengetahui, Kepala Sekolah," nama={sekolah.data.kepala_nama ?? ""} nip={sekolah.data.kepala_nip ?? null} />
              </div>
            </div>
          </Halaman>
        </JendelaCetak>
      )}
    </>
  );
}

function BarisAgenda({ a, bisa, ubah, hapus }: { a: Agenda; bisa: boolean; ubah: () => void; hapus: () => void }) {
  return (
    <div className="baris-orang" style={{ cursor: bisa ? "pointer" : "default", minHeight: 56, borderLeft: `5px solid ${warnaAgenda(a)}` }} onClick={bisa ? ubah : undefined}>
      <span className="teks">
        <div className="tebal">{a.judul}</div>
        <div className="ket">{LABEL_AGENDA[a.jenis]} · {a.mulai === a.selesai ? tanggalPanjang(a.mulai, true) : `${tanggalPanjang(a.mulai)} – ${tanggalPanjang(a.selesai)}`}{a.keterangan ? ` · ${a.keterangan}` : ""}</div>
      </span>
      {bisa && <button className="tombol-ikon" style={{ background: "var(--merah-muda)", color: "var(--merah)" }} aria-label={`Hapus ${a.judul}`} onClick={(e) => { e.stopPropagation(); hapus(); }}><Trash2 size={18} /></button>}
    </div>
  );
}
