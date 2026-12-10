// Kalender akademik: hari libur (tidak dihitung hari efektif) dan agenda sekolah (ujian, rapat, pembagian rapor, kegiatan).
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Download, Trash2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useAgenda, useHariLibur, usePeriodeAktif, useSekolah } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { geser, hariEfektif, hariIni, iso, keDate } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import { unduhExcel } from "../lib/excel";
import { LABEL_AGENDA, type Agenda, type JenisAgenda } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const WARNA_AGENDA: Record<JenisAgenda | "libur", string> = {
  libur: "#C62828", ujian: "#6D3FD6", rapat: "#1E5AA8", rapor: "#1E8E4F", kegiatan: "#F0841F", lainnya: "#66778F",
};
type Form = { jenis: JenisAgenda | "libur"; mulai: string; selesai: string; judul: string; keterangan: string; id?: string };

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
  const hariSekolah = sekolah.data?.hari_sekolah ?? 6;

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
  const bukanSekolah = (t: string) => { const h = keDate(t).getDay(); return h === 0 || (hariSekolah === 5 && h === 6); };

  async function simpan() {
    if (!form) return;
    const selesai = form.selesai && form.selesai >= form.mulai ? form.selesai : form.mulai;
    if (!form.mulai || form.judul.trim().length < 2) return kabar("Isi tanggal dan nama kegiatan", "salah");
    if (form.jenis === "libur") {
      const baris: { tanggal: string; keterangan: string }[] = [];
      for (let t = form.mulai; t <= selesai && baris.length <= 60; t = geser(t, 1)) baris.push({ tanggal: t, keterangan: form.judul.trim() });
      const { error } = await supabase.from("hari_libur").upsert(baris, { onConflict: "tanggal" });
      if (error) return kabar(pesanGalat(error), "salah");
      qc.invalidateQueries({ queryKey: ["hari_libur"] });
      kabar(`${baris.length} hari libur tersimpan. Hari efektif absensi ikut menyesuaikan.`);
    } else {
      const isi = { mulai: form.mulai, selesai, judul: form.judul.trim(), jenis: form.jenis, keterangan: form.keterangan.trim() || null };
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
      ...(libur.data ?? []).filter((l) => l.tanggal >= dari && l.tanggal <= sampai).map((l) => ({ mulai: l.tanggal, selesai: l.tanggal, jenis: "Libur", judul: l.keterangan, ket: "" })),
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
        aksi={isPimpinan ? <button className="tombol utama kecil" onClick={() => setForm({ jenis: "kegiatan", mulai: pilih, selesai: "", judul: "", keterangan: "" })}><CalendarPlus size={18} /> Tambah</button> : undefined} />
      <main className="isi">
        <div className="kisi-statistik">
          <div className="kartu ubin-stat"><strong>{efektifBulan}</strong><span>hari efektif {BULAN[m - 1]}</span></div>
          {efektifSmt !== null && <div className="kartu ubin-stat"><strong>{efektifSmt}</strong><span>hari efektif semester {semester?.nomor}</span></div>}
          <div className="kartu ubin-stat"><strong>{agendaBulan.length}</strong><span>agenda bulan ini</span></div>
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
                const kelas = "kalender-sel" + (t === pilih ? " terpilih" : "") + (t === hariIni() ? " hari-ini" : "") + (lb ? " libur" : bukanSekolah(t) ? " minggu" : "");
                return (
                  <button key={t} className={kelas} onClick={() => setPilih(t)} aria-label={`${tanggalPanjang(t, true)}${lb ? ", libur" : ""}${ag.length ? `, ${ag.length} agenda` : ""}`}>
                    <span>{Number(t.slice(8))}</span>
                    <span className="kalender-titik">{ag.slice(0, 3).map((a) => <i key={a.id} style={{ background: WARNA_AGENDA[a.jenis] }} />)}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="pilih-chip" style={{ fontSize: 13 }}>
            {(["libur", "ujian", "rapat", "rapor", "kegiatan"] as const).map((j) => (
              <span key={j} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><i style={{ width: 10, height: 10, borderRadius: 5, background: WARNA_AGENDA[j], display: "inline-block" }} />{j === "libur" ? "Libur" : LABEL_AGENDA[j]}</span>
            ))}
          </div>
        </div>

        <div className="kartu" style={{ gap: 8 }}>
          <h2 style={{ margin: 0 }}>{tanggalPanjang(pilih, true)}</h2>
          {daftarHari.length === 0 ? <p className="redup">{bukanSekolah(pilih) ? "Bukan hari sekolah." : "Hari sekolah biasa."}</p> : daftarHari.map((x) => "a" in x ? (
            <BarisAgenda key={x.a.id} a={x.a} bisa={isPimpinan} ubah={() => setForm({ id: x.a.id, jenis: x.a.jenis, mulai: x.a.mulai, selesai: x.a.selesai, judul: x.a.judul, keterangan: x.a.keterangan ?? "" })} hapus={() => hapusAgenda(x.a)} />
          ) : (
            <div key={x.l.id} className="baris-orang" style={{ cursor: "default", minHeight: 52 }}>
              <span className="teks"><div className="tebal" style={{ color: WARNA_AGENDA.libur }}>Libur</div><div className="ket">{x.l.keterangan}</div></span>
              {isPimpinan && <button className="tombol-ikon" style={{ background: "#fdecec", color: "var(--merah)" }} aria-label="Hapus libur" onClick={() => hapusLibur(x.l.id)}><Trash2 size={18} /></button>}
            </div>
          ))}
        </div>

        <div className="kartu" style={{ gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h2 style={{ margin: 0, flex: 1 }}>Agenda {BULAN[m - 1]}</h2>
            <button className="tombol tipis" onClick={unduh}><Download size={18} /> Excel {semester ? "semester" : ""}</button>
          </div>
          {agendaBulan.length === 0 && liburBulan.length === 0 ? <Kosong ikon={CalendarDays} judul="Belum ada agenda" ket={isPimpinan ? "Tekan Tambah untuk mencatat ujian, rapat, pembagian rapor, atau hari libur." : undefined} /> : (
            <>
              {agendaBulan.map((a) => <BarisAgenda key={a.id} a={a} bisa={isPimpinan} ubah={() => setForm({ id: a.id, jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, judul: a.judul, keterangan: a.keterangan ?? "" })} hapus={() => hapusAgenda(a)} />)}
              {liburBulan.length > 0 && <p className="kecil-teks"><strong style={{ color: WARNA_AGENDA.libur }}>Libur:</strong> {liburBulan.map((l) => `${Number(l.tanggal.slice(8))} (${l.keterangan})`).join(", ")}</p>}
            </>
          )}
        </div>
      </main>

      {form && (
        <Lembar judul={form.id ? "Ubah agenda" : "Tambah ke kalender"} tutup={() => setForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setForm(null)}>Batal</button><button className="tombol utama" onClick={simpan}>Simpan</button></>}>
          {!form.id && (
            <Pilihan label="Jenis" nilai={form.jenis} ubah={(v) => setForm({ ...form, jenis: v as Form["jenis"] })}
              pilihan={[{ nilai: "libur", label: "Hari libur / tidak efektif" }, ...Object.entries(LABEL_AGENDA).map(([k, l]) => ({ nilai: k, label: l }))]} />
          )}
          {form.jenis === "libur" && <Pesan>Hari libur tidak dihitung sebagai hari efektif absensi dan tidak muncul di daftar hadir.</Pesan>}
          <div className="kisi-isian dua">
            <Isian label="Mulai" type="date" value={form.mulai} onChange={(e) => setForm({ ...form, mulai: e.target.value })} />
            <Isian label="Sampai (opsional)" type="date" value={form.selesai} min={form.mulai} onChange={(e) => setForm({ ...form, selesai: e.target.value })} />
          </div>
          <Isian label={form.jenis === "libur" ? "Keterangan libur" : "Nama kegiatan"} value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })}
            placeholder={form.jenis === "libur" ? "mis. Libur semester ganjil" : "mis. Asesmen sumatif akhir semester"} />
          {form.jenis !== "libur" && (
            <label className="isian"><span>Keterangan (opsional)</span><textarea rows={2} value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} /></label>
          )}
        </Lembar>
      )}
    </>
  );
}

function BarisAgenda({ a, bisa, ubah, hapus }: { a: Agenda; bisa: boolean; ubah: () => void; hapus: () => void }) {
  return (
    <div className="baris-orang" style={{ cursor: bisa ? "pointer" : "default", minHeight: 56, borderLeft: `5px solid ${WARNA_AGENDA[a.jenis]}` }} onClick={bisa ? ubah : undefined}>
      <span className="teks">
        <div className="tebal">{a.judul}</div>
        <div className="ket">{LABEL_AGENDA[a.jenis]} · {a.mulai === a.selesai ? tanggalPanjang(a.mulai, true) : `${tanggalPanjang(a.mulai)} – ${tanggalPanjang(a.selesai)}`}{a.keterangan ? ` · ${a.keterangan}` : ""}</div>
      </span>
      {bisa && <button className="tombol-ikon" style={{ background: "#fdecec", color: "var(--merah)" }} aria-label={`Hapus ${a.judul}`} onClick={(e) => { e.stopPropagation(); hapus(); }}><Trash2 size={18} /></button>}
    </div>
  );
}
