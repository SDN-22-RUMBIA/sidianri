import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Sparkles, Users } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useRaporKelas } from "../lib/data";
import { useIsiKelas, useKelasSaya, type MuridKelas } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { simpanAtauAntre } from "../lib/antrean";
import { DIMENSI, LABEL_CAPAIAN, type Capaian, type Dimensi, type Kokurikuler as Kegiatan, type NilaiKokurikuler } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const frasa = (d: Dimensi) => DIMENSI.find((x) => x.kode === d)?.frasa ?? d;
const label = (d: Dimensi) => DIMENSI.find((x) => x.kode === d)?.label ?? d;
function daftarKata(x: string[]) {
  return x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} dan ${x[x.length - 1]}`;
}

/** Paragraf kokurikuler rapor dari capaian murid pada setiap kegiatan. */
export function susunParagraf(pgl: string, kegiatan: Kegiatan[], nilai: NilaiKokurikuler[]) {
  const kalimat: string[] = [];
  for (const k of kegiatan) {
    const n = nilai.filter((x) => x.kokurikuler_id === k.id && k.dimensi.includes(x.dimensi));
    const per = (c: Capaian) => k.dimensi.filter((d) => n.some((x) => x.dimensi === d && x.capaian === c)).map(frasa);
    const sb = per("sangat_baik"), b = per("baik"), pp = per("perlu_penguatan");
    if (!sb.length && !b.length && !pp.length) continue;
    if (!sb.length && !b.length) {
      kalimat.push(`Melalui kegiatan ${k.nama}, Ananda ${pgl} masih perlu penguatan dalam ${daftarKata(pp)}.`);
      continue;
    }
    let s = `Melalui kegiatan ${k.nama}, Ananda ${pgl} menunjukkan capaian`;
    if (sb.length) s += ` sangat baik dalam ${daftarKata(sb)}`;
    if (b.length) s += `${sb.length ? ", serta" : ""} baik dalam ${daftarKata(b)}`;
    s += ".";
    if (pp.length) s += ` Ananda masih perlu penguatan dalam ${daftarKata(pp)}.`;
    kalimat.push(s);
  }
  return kalimat.join(" ");
}

type FormKegiatan = { id?: string; nama: string; deskripsi: string; dimensi: Dimensi[] };

export default function KokurikulerHal() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const { daftar, semester, memuat, isWali } = useKelasSaya();
  const kelas = isAdmin ? daftar : daftar.filter((r) => isWali(r));
  const [rid, setRid] = useState("");
  const [kid, setKid] = useState("");
  const [form, setForm] = useState<FormKegiatan | null>(null);
  const [susun, setSusun] = useState<{ timpa: boolean } | null>(null);
  const [proses, setProses] = useState(false);

  useEffect(() => { if (!rid && kelas.length) setRid(kelas[0].id); }, [kelas, rid]);
  const r = kelas.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const rapor = useRaporKelas(rid, semester?.id);
  const petaRapor = useMemo(() => new Map((rapor.data ?? []).map((x) => [x.siswa_id, x])), [rapor.data]);

  const kegiatan = useQuery({
    enabled: Boolean(rid && semester),
    queryKey: ["kokurikuler", rid, semester?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("kokurikuler").select("*").eq("rombel_id", rid).eq("semester_id", semester!.id).order("urutan").order("dibuat_pada");
      if (error) throw error;
      return (data ?? []) as Kegiatan[];
    },
  });
  const nilai = useQuery({
    enabled: Boolean(rid && semester),
    queryKey: ["nilai_kokurikuler", rid, semester?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("nilai_kokurikuler").select("*").eq("rombel_id", rid).eq("semester_id", semester!.id);
      if (error) throw error;
      return (data ?? []) as NilaiKokurikuler[];
    },
  });
  useEffect(() => {
    if (kegiatan.data && !kegiatan.data.some((k) => k.id === kid)) setKid(kegiatan.data[0]?.id ?? "");
  }, [kegiatan.data, kid]);
  const k = kegiatan.data?.find((x) => x.id === kid);
  const terkunci = (s: MuridKelas) => !isAdmin && (petaRapor.get(s.id)?.status ?? "draf") !== "draf";
  const segarkan = () => qc.invalidateQueries({ queryKey: ["nilai_kokurikuler", rid, semester?.id] });

  async function simpanKegiatan() {
    if (!form?.nama.trim() || !form.dimensi.length) return kabar("Isi nama kegiatan dan pilih minimal satu dimensi", "salah");
    const isiBaru = { rombel_id: rid, semester_id: semester!.id, nama: form.nama.trim(), deskripsi: form.deskripsi.trim() || null, dimensi: form.dimensi };
    const { data, error } = form.id
      ? await supabase.from("kokurikuler").update(isiBaru).eq("id", form.id).select().single()
      : await supabase.from("kokurikuler").insert({ ...isiBaru, urutan: (kegiatan.data?.length ?? 0) + 1 }).select().single();
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["kokurikuler", rid, semester?.id] });
    setKid((data as Kegiatan).id);
    setForm(null);
    kabar("Kegiatan tersimpan");
  }

  async function hapusKegiatan() {
    if (!form?.id) return;
    if (!(await tanya({ judul: "Hapus kegiatan?", isi: "Kegiatan dan semua capaian murid pada kegiatan ini dihapus.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("kokurikuler").delete().eq("id", form.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["kokurikuler", rid, semester?.id] });
    segarkan();
    setForm(null);
  }

  async function pilihCapaian(s: MuridKelas, d: Dimensi, c: Capaian) {
    if (!k) return;
    const lama = nilai.data?.find((x) => x.kokurikuler_id === k.id && x.siswa_id === s.id && x.dimensi === d);
    if (lama?.capaian === c) {
      const { error } = await supabase.from("nilai_kokurikuler").delete().eq("id", lama.id);
      if (error) kabar(pesanGalat(error), "salah");
      return segarkan();
    }
    qc.setQueryData<NilaiKokurikuler[]>(["nilai_kokurikuler", rid, semester?.id], (x = []) =>
      [...x.filter((y) => !(y.kokurikuler_id === k.id && y.siswa_id === s.id && y.dimensi === d)),
       { id: lama?.id ?? `sementara-${s.id}-${d}`, kokurikuler_id: k.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, dimensi: d, capaian: c }]);
    try {
      const h = await simpanAtauAntre("nilai_kokurikuler",
        [{ kokurikuler_id: k.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, dimensi: d, capaian: c }],
        "kokurikuler_id,siswa_id,dimensi", "Kokurikuler");
      if (h === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      else segarkan();
    } catch (e) {
      kabar(pesanGalat(e), "salah");
      segarkan();
    }
  }

  async function isiKosong(d: Dimensi, c: Capaian) {
    if (!k) return;
    const baris = isi.murid
      .filter((s) => !terkunci(s) && !nilai.data?.some((x) => x.kokurikuler_id === k.id && x.siswa_id === s.id && x.dimensi === d))
      .map((s) => ({ kokurikuler_id: k.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, dimensi: d, capaian: c }));
    if (!baris.length) return kabar("Semua murid sudah terisi untuk dimensi ini", "info");
    const { error } = await supabase.from("nilai_kokurikuler").upsert(baris, { onConflict: "kokurikuler_id,siswa_id,dimensi" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar(`${baris.length} murid diisi "${LABEL_CAPAIAN[c]}" untuk ${label(d)}`);
  }

  const paragraf = useMemo(() => isi.murid.map((s) => ({
    s, teks: susunParagraf(s.nama_panggilan || s.nama.split(" ")[0], kegiatan.data ?? [], (nilai.data ?? []).filter((x) => x.siswa_id === s.id)),
    lama: petaRapor.get(s.id)?.kokurikuler ?? "",
  })), [isi.murid, kegiatan.data, nilai.data, petaRapor]);

  async function simpanKeRapor() {
    if (!susun) return;
    const baris = paragraf
      .filter((p) => p.teks && !terkunci(p.s) && (susun.timpa || !p.lama))
      .map((p) => {
        const lama = petaRapor.get(p.s.id);
        return {
          siswa_id: p.s.id, rombel_id: rid, semester_id: semester!.id, sakit: lama?.sakit ?? 0, izin: lama?.izin ?? 0, alpa: lama?.alpa ?? 0,
          catatan_wali: lama?.catatan_wali ?? null, kokurikuler: p.teks,
        };
      });
    if (!baris.length) return kabar("Tidak ada paragraf baru untuk disimpan", "info");
    setProses(true);
    const { error } = await supabase.from("rapor").upsert(baris, { onConflict: "siswa_id,semester_id" });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rapor", rid, semester?.id] });
    setSusun(null);
    kabar(`Paragraf kokurikuler ${baris.length} murid tersimpan di rapor. Sunting bila perlu di menu Rapor.`);
  }

  if (memuat) return <><KepalaHalaman judul="Kokurikuler" /><Memuat /></>;
  const terisi = (s: MuridKelas) => k ? k.dimensi.filter((d) => nilai.data?.some((x) => x.kokurikuler_id === k.id && x.siswa_id === s.id && x.dimensi === d)).length : 0;

  return (
    <>
      <KepalaHalaman judul="Kokurikuler" sub={semester ? `Semester ${semester.nomor}${r ? ` · Kelas ${r.nama}` : ""}` : undefined} />
      <main className="isi">
        {kelas.length === 0 ? <div className="kartu"><Kosong ikon={Users} judul="Khusus wali kelas" ket="Kokurikuler dinilai wali kelas untuk kelasnya." /></div> : (
          <>
            {kelas.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setKid(""); }} pilihan={kelas.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <Pesan>
              Catat kegiatan kokurikuler semester ini, pilih dimensi profil lulusan yang dinilai, lalu ketuk capaian tiap murid. Paragraf kokurikuler di rapor
              tersusun otomatis dan tetap bisa disunting.
            </Pesan>
            <div className="pilih-chip">
              {(kegiatan.data ?? []).map((x) => (
                <button key={x.id} className={"chip" + (x.id === kid ? " terpilih" : "")} onClick={() => setKid(x.id)}>{x.nama}</button>
              ))}
              <button className="chip" onClick={() => setForm({ nama: "", deskripsi: "", dimensi: [] })}><Plus size={16} /> Kegiatan</button>
            </div>
            {kegiatan.isLoading || nilai.isLoading ? <Memuat /> : !k ? (
              <div className="kartu"><Kosong ikon={Sparkles} judul="Belum ada kegiatan" ket="Contoh: Gerakan Sekolah Bersih, Pameran Karya Kearifan Lokal, Tanam Sayur di Sekolah."
                aksi={<button className="tombol utama" onClick={() => setForm({ nama: "", deskripsi: "", dimensi: [] })}><Plus size={20} /> Tambah kegiatan</button>} /></div>
            ) : (
              <>
                <div className="kartu" style={{ gap: 6 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <h2 style={{ flex: 1, fontSize: 18 }}>{k.nama}</h2>
                    <button className="tombol kedua kecil" onClick={() => setForm({ id: k.id, nama: k.nama, deskripsi: k.deskripsi ?? "", dimensi: k.dimensi })}>Ubah</button>
                  </div>
                  {k.deskripsi && <p className="kecil-teks">{k.deskripsi}</p>}
                  <div className="kecil-teks redup">Dimensi: {k.dimensi.map(label).join(", ")}</div>
                  <details>
                    <summary style={{ cursor: "pointer", fontWeight: 600, minHeight: 36 }}>Isi cepat yang masih kosong</summary>
                    {k.dimensi.map((d) => (
                      <div key={d} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
                        <span style={{ minWidth: 150 }}>{label(d)}</span>
                        {(["sangat_baik", "baik"] as Capaian[]).map((c) => <button key={c} className="tombol kedua kecil" onClick={() => isiKosong(d, c)}>Semua {LABEL_CAPAIAN[c].toLowerCase()}</button>)}
                      </div>
                    ))}
                  </details>
                </div>
                <div className="daftar-menu">
                  {isi.murid.map((s) => (
                    <div key={s.id} className="kartu" style={{ gap: 6, padding: 12 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <strong style={{ flex: 1 }}>{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</strong>
                        {terkunci(s) ? <span className="lencana abu">Rapor terkunci</span>
                          : <span className={"lencana " + (terisi(s) === k.dimensi.length ? "hijau" : "oranye")}>{terisi(s)}/{k.dimensi.length}</span>}
                      </div>
                      {k.dimensi.map((d) => {
                        const v = nilai.data?.find((x) => x.kokurikuler_id === k.id && x.siswa_id === s.id && x.dimensi === d)?.capaian;
                        return (
                          <div key={d} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                            <span className="kecil-teks" style={{ minWidth: 130, flex: "1 1 130px" }}>{label(d)}</span>
                            {(["sangat_baik", "baik", "perlu_penguatan"] as Capaian[]).map((c) => (
                              <button key={c} disabled={terkunci(s)} className={"chip" + (v === c ? " terpilih" : "")} style={{ minHeight: 40, padding: "0 12px", fontSize: 14 }}
                                onClick={() => pilihCapaian(s, d, c)}>{c === "sangat_baik" ? "SB" : c === "baik" ? "B" : "PP"}</button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <p className="kecil-teks redup">SB = sangat baik · B = baik · PP = perlu penguatan. Ketuk lagi pilihan yang sama untuk mengosongkan.</p>
                <button className="tombol utama penuh" onClick={() => setSusun({ timpa: false })}><Sparkles size={20} /> Susun paragraf kokurikuler di rapor</button>
              </>
            )}
          </>
        )}
      </main>

      {form && (
        <Lembar judul={form.id ? "Ubah kegiatan" : "Kegiatan kokurikuler"} tutup={() => setForm(null)}
          kaki={<>
            {form.id && <button className="tombol bahaya" onClick={hapusKegiatan}>Hapus</button>}
            <button className="tombol kedua" onClick={() => setForm(null)}>Batal</button>
            <button className="tombol utama" onClick={simpanKegiatan}>Simpan</button>
          </>}>
          <Isian label="Nama kegiatan" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="mis. Gerakan Sekolah Bersih" />
          <label className="isian"><span>Uraian singkat (boleh kosong)</span>
            <textarea rows={2} value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} /></label>
          <div className="isian">
            <span>Dimensi profil lulusan yang dinilai</span>
            <div className="pilih-chip">
              {DIMENSI.map((d) => (
                <button key={d.kode} type="button" className={"chip" + (form.dimensi.includes(d.kode) ? " terpilih" : "")}
                  onClick={() => setForm({ ...form, dimensi: form.dimensi.includes(d.kode) ? form.dimensi.filter((x) => x !== d.kode) : [...form.dimensi, d.kode] })}>{d.label}</button>
              ))}
            </div>
            <small className="redup">Pilih 2–3 dimensi yang paling tampak pada kegiatan ini.</small>
          </div>
        </Lembar>
      )}

      {susun && (
        <Lembar judul="Paragraf kokurikuler" lebar tutup={() => setSusun(null)}
          kaki={<>
            <button className="tombol kedua" onClick={() => setSusun(null)}>Batal</button>
            <button className="tombol utama" onClick={simpanKeRapor} disabled={proses}>{proses ? "Menyimpan…" : "Simpan ke rapor"}</button>
          </>}>
          <Pesan>Periksa susunannya. Setelah disimpan, paragraf tetap bisa disunting satu per satu di menu Rapor → Kokurikuler.</Pesan>
          <label className="saklar"><input type="checkbox" checked={susun.timpa} onChange={(e) => setSusun({ timpa: e.target.checked })} />Timpa paragraf yang sudah ada di rapor</label>
          {paragraf.map((p) => (
            <div key={p.s.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <strong>{p.s.nama}</strong>
                {terkunci(p.s) ? <span className="lencana abu">Rapor terkunci</span>
                  : !p.teks ? <span className="lencana oranye">Belum ada capaian</span>
                  : p.lama && !susun.timpa ? <span className="lencana abu">Sudah ada, tidak ditimpa</span> : <span className="lencana hijau">Akan disimpan</span>}
              </div>
              <p className="kecil-teks" style={{ marginTop: 4 }}>{p.teks || "—"}</p>
            </div>
          ))}
        </Lembar>
      )}
    </>
  );
}
