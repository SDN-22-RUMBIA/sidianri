import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lightbulb, Pencil, Plus, Printer, Recycle, Save, Sparkles, Trash2, Users, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePeriodeAktif, useRaporKelas, useRombel } from "../lib/data";
import { useIsiKelas, useKelasSaya, type MuridKelas } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { simpanAtauAntre } from "../lib/antrean";
import { KATALOG_P5, LABEL_NILAI_P5, TEMA_P5, TINGKAT_P5, draftCatatanP5, keKokurikuler, type NilaiP5, type SubElemen } from "../lib/p5";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

export type Projek = { id: string; rombel_id: string; semester_id: string; nama: string; tema: string; deskripsi: string | null; sub_elemen: SubElemen[]; urutan: number };
export type BarisNilaiP5 = { id: string; projek_id: string; siswa_id: string; kode: string; capaian: NilaiP5 };
export type BarisCatatanP5 = { id: string; projek_id: string; siswa_id: string; catatan: string };

type FormProjek = { id?: string; nama: string; tema: string; deskripsi: string; sub: SubElemen[] };

export function useDataP5(rid?: string, sid?: string) {
  const aktif = Boolean(rid && sid);
  const projek = useQuery({
    enabled: aktif, queryKey: ["projek_p5", rid, sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("projek_p5").select("*").eq("rombel_id", rid!).eq("semester_id", sid!).order("urutan").order("dibuat_pada");
      if (error) throw error;
      return (data ?? []) as Projek[];
    },
  });
  const nilai = useQuery({
    enabled: aktif, queryKey: ["nilai_p5", rid, sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("nilai_p5").select("id, projek_id, siswa_id, kode, capaian").eq("rombel_id", rid!).eq("semester_id", sid!);
      if (error) throw error;
      return (data ?? []) as BarisNilaiP5[];
    },
  });
  const catatan = useQuery({
    enabled: aktif, queryKey: ["catatan_p5", rid, sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("catatan_p5").select("id, projek_id, siswa_id, catatan").eq("rombel_id", rid!).eq("semester_id", sid!);
      if (error) throw error;
      return (data ?? []) as BarisCatatanP5[];
    },
  });
  return { projek, nilai, catatan };
}

export default function P5() {
  const { isAdmin, profil } = useAuth();
  const koordinator = (profil?.izin ?? []).includes("koordinator_p5");
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const { tahunAjaran } = usePeriodeAktif();
  const { daftar, semester, memuat, isWali } = useKelasSaya();
  const semuaRombel = useRombel(tahunAjaran?.id);
  const kelas = isAdmin || koordinator ? (semuaRombel.data ?? []) : daftar.filter((r) => isWali(r));
  const [rid, setRid] = useState("");
  const [pid, setPid] = useState("");
  const [tab, setTab] = useState<"nilai" | "catatan">("nilai");
  const [form, setForm] = useState<FormProjek | null>(null);
  const [draf, setDraf] = useState<Record<string, string>>({});

  useEffect(() => { if (!rid && kelas.length) setRid(kelas[0].id); }, [kelas, rid]);
  const r = kelas.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const rapor = useRaporKelas(rid, semester?.id);
  const petaRapor = useMemo(() => new Map((rapor.data ?? []).map((x) => [x.siswa_id, x])), [rapor.data]);
  const { projek, nilai, catatan } = useDataP5(rid, semester?.id);
  useEffect(() => { if (projek.data && !projek.data.some((p) => p.id === pid)) setPid(projek.data[0]?.id ?? ""); }, [projek.data, pid]);
  const p = projek.data?.find((x) => x.id === pid);
  const waliIni = Boolean(r && (isAdmin || isWali(r)));
  const terkunci = (s: MuridKelas) => !isAdmin && (petaRapor.get(s.id)?.status ?? "draf") !== "draf";
  const nilaiMurid = (sid: string) => Object.fromEntries((nilai.data ?? []).filter((x) => x.projek_id === pid && x.siswa_id === sid).map((x) => [x.kode, x.capaian])) as Record<string, NilaiP5>;
  const catatanMurid = (sid: string) => catatan.data?.find((x) => x.projek_id === pid && x.siswa_id === sid)?.catatan ?? "";
  const kunci = ["nilai_p5", rid, semester?.id];

  async function simpanProjek() {
    if (!form?.nama.trim() || !form.tema.trim() || !form.sub.length) return kabar("Isi nama projek, tema, dan pilih minimal satu sub-elemen", "salah");
    const baris = { rombel_id: rid, semester_id: semester!.id, nama: form.nama.trim(), tema: form.tema.trim(), deskripsi: form.deskripsi.trim() || null, sub_elemen: [...form.sub].sort((a, b) => a.kode.localeCompare(b.kode, undefined, { numeric: true })) };
    const { data, error } = form.id
      ? await supabase.from("projek_p5").update(baris).eq("id", form.id).select().single()
      : await supabase.from("projek_p5").insert({ ...baris, urutan: (projek.data?.length ?? 0) + 1 }).select().single();
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["projek_p5", rid, semester?.id] });
    setPid((data as Projek).id);
    setForm(null);
    kabar("Projek tersimpan");
  }

  async function hapusProjek() {
    if (!form?.id || !(await tanya({ judul: "Hapus projek?", isi: "Projek beserta semua nilai dan catatan prosesnya dihapus.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("projek_p5").delete().eq("id", form.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["projek_p5", rid, semester?.id] });
    setForm(null);
  }

  async function pilih(s: MuridKelas, kode: string, c: NilaiP5) {
    if (!p) return;
    const lama = nilai.data?.find((x) => x.projek_id === p.id && x.siswa_id === s.id && x.kode === kode);
    if (lama?.capaian === c) {
      const { error } = await supabase.from("nilai_p5").delete().eq("id", lama.id);
      if (error) kabar(pesanGalat(error), "salah");
      return qc.invalidateQueries({ queryKey: kunci });
    }
    qc.setQueryData<BarisNilaiP5[]>(kunci, (x = []) => [...x.filter((y) => !(y.projek_id === p.id && y.siswa_id === s.id && y.kode === kode)),
      { id: lama?.id ?? `sementara-${s.id}-${kode}`, projek_id: p.id, siswa_id: s.id, kode, capaian: c }]);
    try {
      const h = await simpanAtauAntre("nilai_p5", [{ projek_id: p.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, kode, capaian: c }], "projek_id,siswa_id,kode", "Nilai P5");
      if (h === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      else qc.invalidateQueries({ queryKey: kunci });
    } catch (e) {
      kabar(pesanGalat(e), "salah");
      qc.invalidateQueries({ queryKey: kunci });
    }
  }

  async function isiKosong(kode: string, c: NilaiP5) {
    if (!p) return;
    const baris = isi.murid.filter((s) => !terkunci(s) && !nilaiMurid(s.id)[kode])
      .map((s) => ({ projek_id: p.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, kode, capaian: c }));
    if (!baris.length) return kabar("Semua murid sudah terisi", "info");
    const { error } = await supabase.from("nilai_p5").upsert(baris, { onConflict: "projek_id,siswa_id,kode" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: kunci });
    kabar(`${baris.length} murid diisi ${c}`);
  }

  async function simpanCatatan(s: MuridKelas, teks: string) {
    if (!p) return;
    const t = teks.trim();
    if (!t) {
      const ada = catatan.data?.find((x) => x.projek_id === p.id && x.siswa_id === s.id);
      if (ada) await supabase.from("catatan_p5").delete().eq("id", ada.id);
    } else {
      try {
        const h = await simpanAtauAntre("catatan_p5", [{ projek_id: p.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, catatan: t }], "projek_id,siswa_id", "Catatan P5");
        if (h === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      } catch (e) { return kabar(pesanGalat(e), "salah"); }
    }
    setDraf((d) => { const n = { ...d }; delete n[s.id]; return n; });
    qc.invalidateQueries({ queryKey: ["catatan_p5", rid, semester?.id] });
  }

  function susunKosong() {
    if (!p) return;
    const n: Record<string, string> = {};
    for (const s of isi.murid) {
      if (terkunci(s) || catatanMurid(s.id) || draf[s.id]) continue;
      const t = draftCatatanP5(s.nama_panggilan || s.nama.split(" ")[0], p.nama, p.sub_elemen, nilaiMurid(s.id));
      if (t) n[s.id] = t;
    }
    if (!Object.keys(n).length) return kabar("Tidak ada catatan kosong yang bisa disusun (isi nilainya dulu)", "info");
    setDraf((d) => ({ ...d, ...n }));
    kabar(`${Object.keys(n).length} draf disusun. Baca, sunting, lalu tekan Simpan pada setiap murid.`);
  }

  async function keKoku() {
    if (!p) return;
    if (!(await tanya({ judul: "Pakai untuk kokurikuler?", isi: `Projek "${p.nama}" dicatat sebagai kegiatan kokurikuler, dan capaiannya diubah otomatis: SB → sangat baik, BSH → baik, MB/BB → perlu penguatan. Guru tidak perlu menilai dua kali.`, ya: "Pakai" }))) return;
    const dims = [...new Set(keKokurikuler(p.sub_elemen, Object.fromEntries(p.sub_elemen.map((s) => [s.kode, "BSH" as NilaiP5]))).map((x) => x.dimensi))];
    const { data: ada } = await supabase.from("kokurikuler").select("id").eq("rombel_id", rid).eq("semester_id", semester!.id).eq("nama", p.nama).maybeSingle();
    const kg = ada ?? (await supabase.from("kokurikuler").insert({ rombel_id: rid, semester_id: semester!.id, nama: p.nama, deskripsi: `Projek P5 · ${p.tema}`, dimensi: dims, urutan: 50 }).select("id").single()).data;
    if (!kg) return kabar("Gagal membuat kegiatan kokurikuler", "salah");
    const baris = isi.murid.filter((s) => !terkunci(s)).flatMap((s) => keKokurikuler(p.sub_elemen, nilaiMurid(s.id))
      .map((x) => ({ kokurikuler_id: kg.id, siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, dimensi: x.dimensi, capaian: x.capaian })));
    if (baris.length) {
      const { error } = await supabase.from("nilai_kokurikuler").upsert(baris, { onConflict: "kokurikuler_id,siswa_id,dimensi" });
      if (error) return kabar(pesanGalat(error), "salah");
    }
    qc.invalidateQueries({ queryKey: ["kokurikuler"] });
    qc.invalidateQueries({ queryKey: ["nilai_kokurikuler"] });
    kabar(`Tercatat di Kokurikuler (${baris.length} capaian). Susun paragrafnya dari menu Kokurikuler.`);
  }

  if (memuat || semuaRombel.isLoading) return <><KepalaHalaman judul="Rapor P5" /><Memuat /></>;
  const jumlahIsi = (s: MuridKelas) => p ? p.sub_elemen.filter((x) => nilaiMurid(s.id)[x.kode]).length : 0;

  return (
    <>
      <KepalaHalaman judul="Rapor P5" sub={semester ? `Semester ${semester.nomor}${r ? ` · Kelas ${r.nama}` : ""}` : undefined}
        aksi={rid ? <Link to={`/p5/cetak?kelas=${rid}`} className="tombol-ikon" aria-label="Cetak rapor P5" style={{ color: "inherit" }}><Printer size={22} /></Link> : undefined} />
      <main className="isi">
        {kelas.length === 0 ? <div className="kartu"><Kosong ikon={Users} judul="Khusus wali kelas dan koordinator P5" ket="Operator dapat memberi izin koordinator P5 di menu Akun guru." /></div> : (
          <>
            {kelas.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setPid(""); setDraf({}); }} pilihan={kelas.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <div className="pilih-chip">
              {(projek.data ?? []).map((x) => <button key={x.id} className={"chip" + (x.id === pid ? " terpilih" : "")} onClick={() => { setPid(x.id); setDraf({}); }}>{x.nama}</button>)}
              <button className="chip" onClick={() => setForm({ nama: "", tema: TEMA_P5[1], deskripsi: "", sub: [] })}><Plus size={16} /> Projek</button>
            </div>
            {projek.isLoading || nilai.isLoading ? <Memuat /> : !p ? (
              <div className="kartu"><Kosong ikon={Lightbulb} judul="Belum ada projek" ket="Contoh: Jajanan Tradisional Turatea (Kearifan Lokal), Sampahku Berkah (Gaya Hidup Berkelanjutan)."
                aksi={<button className="tombol utama" onClick={() => setForm({ nama: "", tema: TEMA_P5[1], deskripsi: "", sub: [] })}><Plus size={20} /> Buat projek</button>} /></div>
            ) : (
              <>
                <div className="kartu" style={{ gap: 6 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <h2 style={{ fontSize: 18 }}>{p.nama}</h2>
                      <div className="kecil-teks redup">Tema: {p.tema} · {p.sub_elemen.length} sub-elemen</div>
                    </div>
                    <button className="tombol kedua kecil" onClick={() => setForm({ id: p.id, nama: p.nama, tema: p.tema, deskripsi: p.deskripsi ?? "", sub: p.sub_elemen })}><Pencil size={18} /> Ubah</button>
                  </div>
                  {p.deskripsi && <p className="kecil-teks">{p.deskripsi}</p>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link className="tombol kedua kecil" to={`/p5/cetak?kelas=${rid}`}><Printer size={16} /> Cetak rapor P5</Link>
                    {waliIni && <button className="tombol kedua kecil" onClick={keKoku}><Recycle size={16} /> Pakai untuk kokurikuler</button>}
                  </div>
                </div>
                <div className="pilih-chip">
                  <button className={"chip" + (tab === "nilai" ? " terpilih" : "")} onClick={() => setTab("nilai")}>Penilaian</button>
                  <button className={"chip" + (tab === "catatan" ? " terpilih" : "")} onClick={() => setTab("catatan")}>Catatan proses</button>
                </div>

                {tab === "nilai" ? (
                  <>
                    <details className="kartu" style={{ gap: 6 }}>
                      <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 32 }}>Isi cepat yang masih kosong</summary>
                      {p.sub_elemen.map((x) => (
                        <div key={x.kode} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: "1px solid var(--garis)", paddingTop: 6 }}>
                          <span className="kecil-teks">{x.sub}</span>
                          <div style={{ display: "flex", gap: 6 }}>{(["BSH", "SB"] as NilaiP5[]).map((c) => <button key={c} className="tombol kedua kecil" onClick={() => isiKosong(x.kode, c)}>Semua {c}</button>)}</div>
                        </div>
                      ))}
                    </details>
                    <div className="daftar-menu">
                      {isi.murid.map((s) => (
                        <div key={s.id} className="kartu" style={{ gap: 8, padding: 12 }}>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <strong style={{ flex: 1 }}>{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</strong>
                            {terkunci(s) ? <span className="lencana abu">Rapor terkunci</span>
                              : <span className={"lencana " + (jumlahIsi(s) === p.sub_elemen.length ? "hijau" : "oranye")}>{jumlahIsi(s)}/{p.sub_elemen.length}</span>}
                          </div>
                          {p.sub_elemen.map((x) => {
                            const v = nilaiMurid(s.id)[x.kode];
                            return (
                              <div key={x.kode} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <span className="kecil-teks">{x.sub}</span>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                                  {TINGKAT_P5.map((c) => (
                                    <button key={c} disabled={terkunci(s)} className={"chip" + (v === c ? " terpilih" : "")} style={{ minHeight: 40, padding: 0, fontSize: 14, justifyContent: "center" }}
                                      title={LABEL_NILAI_P5[c]} onClick={() => pilih(s, x.kode, c)}>{c}</button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    <p className="kecil-teks redup">BB = belum berkembang · MB = mulai berkembang · BSH = berkembang sesuai harapan · SB = sangat berkembang.</p>
                  </>
                ) : (
                  <>
                    <Pesan>Catatan proses menonjolkan kekuatan anak dan satu harapan yang membangun. Draf disusun dari nilai; wajib dibaca dan disunting.</Pesan>
                    <button className="tombol kedua" onClick={susunKosong}><Sparkles size={20} /> Susun draf untuk catatan yang kosong</button>
                    <div className="daftar-menu">
                      {isi.murid.map((s) => {
                        const tersimpan = catatanMurid(s.id);
                        const nilaiTeks = draf[s.id] ?? tersimpan;
                        return (
                          <div key={s.id} className="kartu" style={{ gap: 6, padding: 12 }}>
                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                              <strong style={{ flex: 1 }}>{s.nama}</strong>
                              {terkunci(s) ? <span className="lencana abu">Rapor terkunci</span> : draf[s.id] !== undefined ? <span className="lencana oranye">Belum disimpan</span> : tersimpan ? <span className="lencana hijau">Tersimpan</span> : null}
                            </div>
                            <textarea rows={3} value={nilaiTeks} disabled={terkunci(s)} onChange={(e) => setDraf((d) => ({ ...d, [s.id]: e.target.value }))}
                              placeholder="Tulis catatan proses, atau tekan Susun draf." style={{ width: "100%", borderRadius: 12, border: "1.5px solid var(--garis)", padding: 10, font: "inherit", fontSize: 15 }} />
                            {draf[s.id] !== undefined && !terkunci(s) && (
                              <div style={{ display: "flex", gap: 8 }}>
                                <button className="tombol utama kecil" onClick={() => simpanCatatan(s, draf[s.id])}><Save size={18} /> Simpan</button>
                                <button className="tombol kedua kecil" onClick={() => setDraf((d) => { const n = { ...d }; delete n[s.id]; return n; })}>Batal</button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>

      {form && (
        <Lembar judul={form.id ? "Ubah projek" : "Projek P5"} lebar tutup={() => setForm(null)}
          kaki={<>
            {form.id && <button className="tombol bahaya" onClick={hapusProjek}><Trash2 size={18} /> Hapus</button>}
            <button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={simpanProjek}><Save size={18} /> Simpan</button>
          </>}>
          <Isian label="Nama projek" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="contoh: Jajanan Tradisional Turatea" />
          <div className="isian"><span>Tema</span>
            <div className="pilih-chip">{TEMA_P5.map((t) => <button key={t} type="button" className={"chip" + (form.tema === t ? " terpilih" : "")} onClick={() => setForm({ ...form, tema: t })}>{t}</button>)}</div>
          </div>
          <label className="isian"><span>Deskripsi singkat</span>
            <textarea rows={3} value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} placeholder="Apa yang dilakukan murid dan hasil akhirnya." /></label>
          <div className="isian">
            <span>Sub-elemen yang dinilai ({form.sub.length} dipilih, disarankan 3–6)</span>
            {KATALOG_P5.map((d) => (
              <details key={d.dimensi} className="kartu" style={{ padding: 10, gap: 4, background: "var(--latar)" }} open={form.sub.some((x) => x.dimensi === d.dimensi)}>
                <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 36 }}>{d.dimensi} {form.sub.filter((x) => x.dimensi === d.dimensi).length ? `(${form.sub.filter((x) => x.dimensi === d.dimensi).length})` : ""}</summary>
                {d.elemen.map((e) => (
                  <div key={e.nama} style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 4 }}>
                    <span className="kecil-teks redup tebal">{e.nama}</span>
                    {e.sub.map((x) => (
                      <label key={x.kode} className="saklar" style={{ minHeight: 40 }}>
                        <input type="checkbox" checked={form.sub.some((y) => y.kode === x.kode)}
                          onChange={(ev) => setForm({ ...form, sub: ev.target.checked ? [...form.sub, x] : form.sub.filter((y) => y.kode !== x.kode) })} />
                        <span style={{ fontSize: 15 }}>{x.sub}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </details>
            ))}
          </div>
        </Lembar>
      )}
    </>
  );
}
