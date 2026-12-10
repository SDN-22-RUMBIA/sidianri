// Rapor Pendidikan sekolah (mutu sekolah dari Kemendikdasmen). Berbeda dengan rapor murid.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePeriodeAktif, useRombel } from "../lib/data";
import { ArrowDown, ArrowUp, ExternalLink, FileUp, Flag, GraduationCap, Minus, PencilLine, Save, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase, pesanGalat } from "../lib/supabase";
import { bacaExcel } from "../lib/excel";
import { tanggalPanjang } from "../lib/format";
import { DIMENSI } from "../lib/types";
import {
  GOLONGAN, bacaRaporPBD, dimensiDariNama, kelasCapaian, useIsiRaporPendidikan, useRaporPendidikan, utama, type HasilBaca, type Indikator, type Rekomendasi,
} from "../lib/raporPendidikan";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, useToast } from "../components/ui";

const angka = (v: number | null) => (v === null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 2 }));
function Perubahan({ v }: { v: number | null }) {
  if (v === null) return null;
  const naik = v > 0, sama = v === 0;
  return (
    <span className="kecil-teks" style={{ display: "inline-flex", alignItems: "center", gap: 2, color: sama ? "var(--teks-2)" : naik ? "var(--hijau-teks)" : "var(--merah)", fontWeight: 700 }}>
      {sama ? <Minus size={14} /> : naik ? <ArrowUp size={14} /> : <ArrowDown size={14} />}{angka(Math.abs(v))}
    </span>
  );
}
const ringkas = (t: string | null, n = 220) => (!t ? "" : t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t);

/** Rekap semester aktif untuk satu fokus: TP yang ditandai guru, berapa kali diajarkan (jurnal), dan ketercapaiannya. */
function RekapFokus({ fokusId }: { fokusId: string }) {
  const { semester } = usePeriodeAktif();
  const rombel = useRombel();
  const q = useQuery({
    enabled: Boolean(semester),
    queryKey: ["rekap_fokus", fokusId, semester?.id],
    queryFn: async () => {
      const { data: tp, error } = await supabase.from("tujuan_pembelajaran").select("id, kode, ringkas, rumusan, rombel_id").eq("rp_fokus_id", fokusId).eq("semester_id", semester!.id).limit(500);
      if (error) throw error;
      const ids = (tp ?? []).map((t) => t.id);
      if (!ids.length) return { tp: [], jurnal: 0, ya: 0, total: 0 };
      const [j, c] = await Promise.all([
        supabase.from("jurnal_mengajar").select("*", { count: "exact", head: true }).in("tp_id", ids),
        supabase.from("capaian_tp").select("tercapai").in("tp_id", ids).limit(10000),
      ]);
      return { tp: tp ?? [], jurnal: j.count ?? 0, ya: (c.data ?? []).filter((x) => x.tercapai).length, total: (c.data ?? []).length };
    },
  });
  if (!q.data) return null;
  const kelas = [...new Set(q.data.tp.map((t) => rombel.data?.find((r) => r.id === t.rombel_id)?.nama).filter(Boolean))];
  return (
    <div style={{ background: "var(--pelita-muda)", borderRadius: 12, padding: 10, display: "flex", flexDirection: "column", gap: 4 }}>
      <strong className="kecil-teks">Pelaksanaan semester ini</strong>
      {q.data.tp.length === 0 ? (
        <span className="kecil-teks redup">Belum ada TP yang ditandai mendukung fokus ini. Guru menandainya di menu Nilai → Daftar TP → ubah TP.</span>
      ) : (
        <span className="kecil-teks">
          {q.data.tp.length} TP terkait di kelas {kelas.join(", ")} · diajarkan {q.data.jurnal}× (jurnal) ·
          {q.data.total ? ` ${Math.round((q.data.ya / q.data.total) * 100)}% centang tercapai (${q.data.ya}/${q.data.total})` : " belum ada centang capaian"}
        </span>
      )}
    </div>
  );
}

export default function RaporPendidikanHal() {
  const { isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const daftar = useRaporPendidikan();
  const [pid, setPid] = useState("");
  const [baca, setBaca] = useState<(HasilBaca & { sumber: string }) | null>(null);
  const [proses, setProses] = useState(false);
  const [langkah, setLangkah] = useState<{ r: Rekomendasi & { id: string }; teks: string } | null>(null);
  const [buka, setBuka] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!pid && daftar.data?.length) setPid(daftar.data[0].id); }, [daftar.data, pid]);
  const rp = daftar.data?.find((x) => x.id === pid);
  const { indikator, rekomendasi } = useIsiRaporPendidikan(pid || undefined);
  const ind = indikator.data ?? [];
  const rek = rekomendasi.data ?? [];
  const utamaInd = ind.filter((x) => utama(x.kode));
  const hitung = (k: string) => utamaInd.filter((x) => kelasCapaian(x.capaian) === k).length;
  const karakter = useMemo(() => ind.filter((x) => /^A\.3\.\d+$/.test(x.kode) && dimensiDariNama(x.nama) && x.skor !== null).sort((a, b) => (a.skor ?? 0) - (b.skor ?? 0)), [ind]);

  async function pilihFile(f?: File) {
    if (!f) return;
    try {
      const l = await bacaExcel(f);
      const h = bacaRaporPBD(l);
      if (!h.indikator.length && !h.rekomendasi.length) throw new Error("Isi file tidak dikenali. Pastikan memakai file Excel Rapor PBD unduhan platform Rapor Pendidikan.");
      setBaca({ ...h, tahun: h.tahun ?? new Date().getFullYear(), sumber: f.name });
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function simpan() {
    if (!baca?.tahun) return kabar("Isi tahun Rapor Pendidikan", "salah");
    const ada = daftar.data?.find((x) => x.tahun === baca.tahun);
    if (ada && !(await tanya({ judul: `Ganti Rapor Pendidikan ${baca.tahun}?`, isi: "Data tahun ini sudah ada dan akan diganti dengan isi file baru, termasuk fokus penguatan yang sudah ditetapkan.", ya: "Ganti", bahaya: true }))) return;
    setProses(true);
    try {
      if (ada) {
        const { error } = await supabase.from("rapor_pendidikan").delete().eq("id", ada.id);
        if (error) throw error;
      }
      const { data: r, error } = await supabase.from("rapor_pendidikan").insert({ tahun: baca.tahun, nama_sekolah: baca.namaSekolah, sumber: baca.sumber }).select().single();
      if (error) throw error;
      for (let i = 0; i < baca.indikator.length; i += 200) {
        const { error: e } = await supabase.from("rp_indikator").insert(baca.indikator.slice(i, i + 200).map((x) => ({ ...x, rapor_id: r.id })));
        if (e) throw e;
      }
      if (baca.rekomendasi.length) {
        const { error: e } = await supabase.from("rp_rekomendasi").insert(baca.rekomendasi.map((x) => ({ ...x, rapor_id: r.id, fokus: x.jenis === "prioritas" && x.urutan === 1 })));
        if (e) throw e;
      }
      qc.invalidateQueries({ queryKey: ["rapor_pendidikan"] });
      qc.invalidateQueries({ queryKey: ["rp_fokus"] });
      setPid(r.id);
      setBaca(null);
      kabar(`Rapor Pendidikan ${baca.tahun} tersimpan: ${baca.indikator.length} indikator, ${baca.rekomendasi.length} rekomendasi`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  async function ubahRek(r: Rekomendasi & { id: string }, ubah: Partial<Rekomendasi>) {
    const { error } = await supabase.from("rp_rekomendasi").update(ubah).eq("id", r.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rp_rekomendasi", pid] });
    qc.invalidateQueries({ queryKey: ["rp_fokus"] });
  }

  const prioritas = rek.filter((r) => r.jenis === "prioritas");
  const fokus = rek.filter((r) => r.fokus);

  return (
    <>
      <KepalaHalaman judul="Rapor Pendidikan" sub={rp ? `Tahun ${rp.tahun}${rp.nama_sekolah ? ` · ${rp.nama_sekolah}` : ""}` : "Mutu sekolah dari Kemendikdasmen"} />
      <main className="isi">
        <Pesan>Rapor Pendidikan menunjukkan mutu sekolah dari Asesmen Nasional dan survei, bukan nilai murid. Bacaan ini membantu guru tahu apa yang sudah baik dan apa yang perlu dikuatkan di kelas.</Pesan>
        {isPimpinan && (
          <div className="baris-tombol">
            <button className="tombol utama kecil" onClick={() => fileRef.current?.click()}><FileUp size={18} /> Impor file Rapor PBD (Excel)</button>
            <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => pilihFile(e.target.files?.[0])} />
          </div>
        )}
        {(daftar.data?.length ?? 0) > 1 && (
          <div className="pilih-chip">{daftar.data!.map((x) => <button key={x.id} className={"chip" + (x.id === pid ? " terpilih" : "")} onClick={() => setPid(x.id)}>{x.tahun}</button>)}</div>
        )}
        {daftar.isLoading ? <Memuat /> : !rp ? (
          <div className="kartu"><Kosong ikon={GraduationCap} judul="Belum ada Rapor Pendidikan" ket={isPimpinan ? "Unduh file Excel Rapor PBD dari platform Rapor Pendidikan, lalu impor di sini." : "Kepala sekolah atau operator belum mengimpor Rapor Pendidikan."} /></div>
        ) : indikator.isLoading || rekomendasi.isLoading ? <Memuat /> : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {([["hijau", "Baik", "#E3F4EA", "#14693A"], ["oranye", "Sedang", "#FFF1D6", "#8A4B00"], ["merah", "Kurang", "#FBE5E5", "#A11D1D"]] as const).map(([k, l, bg, fg]) => (
                <div key={k} style={{ background: bg, borderRadius: 16, padding: 12, textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: fg }}>{hitung(k)}</div>
                  <div style={{ fontWeight: 700, color: fg }}>{l}</div>
                </div>
              ))}
            </div>
            <p className="kecil-teks redup" style={{ textAlign: "center" }}>Dari {utamaInd.length} indikator utama · diimpor {tanggalPanjang(rp.diimpor_pada.slice(0, 10))}</p>

            {fokus.map((f) => (
              <div key={f.id} className="kartu" style={{ border: "2px solid #FFD27A", gap: 8 }}>
                <span className="kecil-teks tebal" style={{ color: "var(--oranye-teks)", display: "flex", alignItems: "center", gap: 6 }}><Flag size={16} /> FOKUS PENGUATAN SEKOLAH</span>
                <h2 style={{ fontSize: 19 }}>{f.indikator}</h2>
                {f.capaian && <span className={"lencana " + kelasCapaian(f.capaian)} style={{ alignSelf: "flex-start" }}>{f.capaian}</span>}
                {f.akar_masalah && <p className="kecil-teks"><strong>Akar masalah:</strong> {f.akar_masalah}</p>}
                {f.kegiatan && <p className="kecil-teks">{ringkas(f.kegiatan, 300)}</p>}
                <div>
                  <strong>Yang bisa Bapak/Ibu lakukan</strong>
                  <p style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{f.langkah_guru || f.inspirasi || ringkas(f.kegiatan, 420) || "-"}</p>
                </div>
                <RekapFokus fokusId={f.id} />
                <Link to="/jurnal" className="tombol kedua kecil" style={{ alignSelf: "flex-start" }}><PencilLine size={18} /> Isi refleksi di jurnal hari ini</Link>
              </div>
            ))}

            {karakter.length > 0 && (
              <div className="kartu" style={{ gap: 6 }}>
                <h2 style={{ fontSize: 17 }}>Karakter murid (8 dimensi profil lulusan)</h2>
                {karakter.map((x, i) => {
                  const d = DIMENSI.find((y) => y.kode === dimensiDariNama(x.nama));
                  return (
                    <div key={x.kode} style={{ display: "grid", gridTemplateColumns: "140px 1fr 48px", gap: 8, alignItems: "center" }}>
                      <span className="kecil-teks" style={{ fontWeight: i === 0 ? 800 : 500 }}>{d?.label ?? x.nama}</span>
                      <div style={{ height: 10, borderRadius: 6, background: "var(--latar)", overflow: "hidden" }}>
                        <div style={{ width: `${Math.min(100, x.skor ?? 0)}%`, height: "100%", background: i === 0 ? "var(--oranye)" : "var(--biru)" }} />
                      </div>
                      <span className="kecil-teks tebal" style={{ textAlign: "right" }}>{angka(x.skor)}</span>
                    </div>
                  );
                })}
                <p className="kecil-teks redup">Dimensi terendah dapat dijadikan fokus kegiatan kokurikuler. <Link to="/kokurikuler">Buka Kokurikuler</Link></p>
              </div>
            )}

            {prioritas.length > 0 && (
              <>
                <h2 style={{ fontSize: 17 }}>Rekomendasi prioritas dari Kemendikdasmen</h2>
                {prioritas.map((r) => (
                  <details key={r.id} className="kartu" style={{ gap: 6 }}>
                    <summary style={{ cursor: "pointer", display: "flex", gap: 8, alignItems: "center", minHeight: 40 }}>
                      <span className="lencana biru">{r.urutan}</span>
                      <span style={{ flex: 1 }}><strong>{r.indikator}</strong>{r.akar_masalah && <><br /><span className="kecil-teks redup">Akar: {ringkas(r.akar_masalah.split("→").pop()!.trim(), 80)}</span></>}</span>
                      {r.fokus && <Flag size={16} color="#C78300" />}
                    </summary>
                    {r.akar_masalah && <p className="kecil-teks" style={{ whiteSpace: "pre-wrap" }}><strong>Akar masalah:</strong> {r.akar_masalah}</p>}
                    {r.kegiatan && <p className="kecil-teks" style={{ whiteSpace: "pre-wrap" }}><strong>Kegiatan benahi:</strong> {r.kegiatan}</p>}
                    {r.inspirasi && <p className="kecil-teks" style={{ whiteSpace: "pre-wrap" }}><strong>Inspirasi:</strong> {r.inspirasi}</p>}
                    {r.tautan && /^https?:\/\//.test(r.tautan) && <a className="kecil-teks" href={r.tautan} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Materi pendukung</a>}
                    {isPimpinan && (
                      <div className="baris-tombol">
                        <button className="tombol kedua kecil" onClick={() => ubahRek(r, { fokus: !r.fokus })}><Flag size={16} /> {r.fokus ? "Lepas dari fokus" : "Jadikan fokus sekolah"}</button>
                        <button className="tombol kedua kecil" onClick={() => setLangkah({ r, teks: r.langkah_guru ?? "" })}>Tulis langkah untuk guru</button>
                      </div>
                    )}
                  </details>
                ))}
              </>
            )}

            <h2 style={{ fontSize: 17 }}>Semua indikator</h2>
            {Object.entries(GOLONGAN).map(([g, judul]) => {
              const daftarG = utamaInd.filter((x) => x.kode.startsWith(g + "."));
              if (!daftarG.length) return null;
              return (
                <div key={g} className="kartu" style={{ gap: 0, padding: "10px 14px" }}>
                  <div className="kecil-teks redup tebal" style={{ padding: "4px 0" }}>{g}. {judul}</div>
                  {daftarG.map((x) => {
                    const sub = ind.filter((y) => y.kode.startsWith(x.kode + "."));
                    return (
                      <div key={x.kode} style={{ borderTop: "1px solid var(--garis)" }}>
                        <button onClick={() => setBuka(buka === x.kode ? null : x.kode)} disabled={!sub.length && !x.keterangan}
                          style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, minHeight: 52, background: "none", border: 0, textAlign: "left", font: "inherit", color: "var(--teks)", cursor: sub.length || x.keterangan ? "pointer" : "default", padding: "4px 0" }}>
                          <span className="kecil-teks redup" style={{ width: 34 }}>{x.kode}</span>
                          <span style={{ flex: 1 }}>{x.nama}<br /><Perubahan v={x.perubahan} /></span>
                          <span className="kecil-teks tebal">{angka(x.skor)}</span>
                          {x.capaian && <span className={"lencana " + kelasCapaian(x.capaian)}>{x.capaian}</span>}
                        </button>
                        {buka === x.kode && <SubIndikator x={x} sub={sub} />}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </>
        )}
      </main>

      {baca && (
        <Lembar judul="Periksa hasil bacaan" lebar tutup={() => setBaca(null)}
          kaki={<><button className="tombol kedua" onClick={() => setBaca(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan} disabled={proses}><Save size={18} /> {proses ? "Menyimpan…" : "Simpan"}</button></>}>
          <Pesan>Periksa dulu sebelum disimpan. Bila angka atau kategori tampak tertukar, beri tahu pengembang; file ini dibaca otomatis dari {baca.sumber}.</Pesan>
          {baca.catatan.map((c) => <Pesan key={c} jenis="peringatan">{c}</Pesan>)}
          <div className="kisi-isian dua">
            <Isian label="Tahun Rapor Pendidikan" inputMode="numeric" value={baca.tahun ?? ""} onChange={(e) => setBaca({ ...baca, tahun: Number(e.target.value.replace(/\D/g, "")) || null })} />
            <Isian label="Nama sekolah di file" value={baca.namaSekolah ?? ""} onChange={(e) => setBaca({ ...baca, namaSekolah: e.target.value })} />
          </div>
          <p><strong>{baca.indikator.length}</strong> indikator ({baca.indikator.filter((x) => utama(x.kode)).length} utama) · <strong>{baca.rekomendasi.filter((r) => r.jenis === "prioritas").length}</strong> rekomendasi prioritas · {baca.rekomendasi.filter((r) => r.jenis === "keseluruhan").length} rekomendasi keseluruhan</p>
          <div style={{ maxHeight: 340, overflow: "auto", border: "1px solid var(--garis)", borderRadius: 12 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr style={{ background: "var(--latar)", position: "sticky", top: 0 }}><th style={{ textAlign: "left", padding: 6 }}>Kode</th><th style={{ textAlign: "left", padding: 6 }}>Indikator</th><th style={{ padding: 6 }}>Capaian</th><th style={{ padding: 6 }}>Skor</th><th style={{ padding: 6 }}>Lalu</th><th style={{ padding: 6 }}>±</th></tr></thead>
              <tbody>
                {baca.indikator.map((x) => (
                  <tr key={x.kode} style={{ borderTop: "1px solid var(--garis)", fontWeight: utama(x.kode) ? 700 : 400 }}>
                    <td style={{ padding: 6 }}>{x.kode}</td><td style={{ padding: 6 }}>{x.nama}</td><td style={{ padding: 6 }}>{x.capaian ?? "-"}</td>
                    <td style={{ padding: 6, textAlign: "right" }}>{angka(x.skor)}</td><td style={{ padding: 6, textAlign: "right" }}>{angka(x.skor_lalu)}</td><td style={{ padding: 6, textAlign: "right" }}>{angka(x.perubahan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {baca.rekomendasi.filter((r) => r.jenis === "prioritas").slice(0, 5).map((r) => (
            <p key={r.urutan} className="kecil-teks"><strong>Prioritas {r.urutan}: {r.indikator}</strong> — {ringkas(r.akar_masalah, 140)}</p>
          ))}
        </Lembar>
      )}

      {langkah && (
        <Lembar judul="Langkah untuk guru" tutup={() => setLangkah(null)}
          kaki={<><button className="tombol kedua" onClick={() => setLangkah(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={async () => { await ubahRek(langkah.r, { langkah_guru: langkah.teks.trim() || null }); setLangkah(null); }}>Simpan</button></>}>
          <p className="kecil-teks"><strong>{langkah.r.indikator}</strong></p>
          <Pesan>Tulis 3–5 langkah praktis dalam bahasa sederhana yang bisa langsung dilakukan guru di kelas. Tampil di kartu fokus dan beranda guru.</Pesan>
          <textarea rows={8} value={langkah.teks} onChange={(e) => setLangkah({ ...langkah, teks: e.target.value })}
            placeholder={"1. Setelah mengajar, tulis refleksi singkat di jurnal.\n2. …"} style={{ width: "100%", borderRadius: 12, border: "1.5px solid var(--garis)", padding: 12, font: "inherit", fontSize: 15 }} />
          {langkah.r.kegiatan && <details><summary className="kecil-teks tebal" style={{ cursor: "pointer" }}>Lihat kegiatan benahi dari Kemendikdasmen</summary><p className="kecil-teks" style={{ whiteSpace: "pre-wrap" }}>{langkah.r.kegiatan}</p></details>}
        </Lembar>
      )}
    </>
  );
}

function SubIndikator({ x, sub }: { x: Indikator; sub: Indikator[] }) {
  return (
    <div style={{ padding: "0 0 10px 34px", display: "flex", flexDirection: "column", gap: 4 }}>
      {x.keterangan && <p className="kecil-teks redup">{x.keterangan}</p>}
      {sub.map((y) => (
        <div key={y.kode} style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
          <span className="kecil-teks redup" style={{ width: 52 }}>{y.kode}</span>
          <span className="kecil-teks" style={{ flex: 1 }}>{y.nama} <Perubahan v={y.perubahan} /></span>
          <span className="kecil-teks tebal">{angka(y.skor)}</span>
        </div>
      ))}
    </div>
  );
}
