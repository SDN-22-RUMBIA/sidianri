// Layar penilaian lengkap di menu Nilai: Daftar TP, Input nilai per penilaian, Centang TP, Remedi.
import { sebutan, useSebutNama } from "../../lib/sebutNama";
import { PilihSebutNama } from "../../components/PilihSebutNama";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, Download, FileUp, Plus, Printer, Sparkles, X } from "lucide-react";
import { supabase, pesanGalat } from "../../lib/supabase";
import { simpanAtauAntre } from "../../lib/antrean";
import { bacaExcel, keTeks, normalJudul, unduhExcel } from "../../lib/excel";
import type { MapelKelas, MuridKelas } from "../../lib/kelas";
import type { NilaiAkhir, Rombel } from "../../lib/types";
import {
  LABEL_JENIS, SINGKAT_JENIS, URUT_JENIS, deskripsiTP, hitungMurid, panggilan, statusTP, usulCentang, type Bobot, type Komponen, type JenisKomponen, type Remedi, type TP, type usePenilaian,
} from "../../lib/penilaian";
import { Isian, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";
import { tanggalPanjang } from "../../lib/format";
import { useFokusSekolah } from "../../lib/raporPendidikan";
import { Flag } from "lucide-react";

type Data = ReturnType<typeof usePenilaian>;
type Dasar = { r: Rombel; m: MapelKelas; sid: string; boleh: boolean; murid: MuridKelas[]; terkunci: (s: MuridKelas) => boolean; d: Data };
const labelKomponen = (k: Komponen) => `${SINGKAT_JENIS[k.jenis]} · ${k.judul}`;

/* ── Daftar TP ─────────────────────────────────────────── */
export function TabTP({ r, m, sid, boleh, d }: Dasar) {
  const fokus = useFokusSekolah();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const [form, setForm] = useState<Partial<TP> | null>(null);
  const [tempel, setTempel] = useState<string | null>(null);
  const tp = d.tp.data ?? [];
  const segarkan = () => qc.invalidateQueries({ queryKey: ["tujuan_pembelajaran", ...d.kunci] });

  async function simpan() {
    if (!form?.rumusan?.trim()) return kabar("Tulis rumusan TP", "salah");
    const isi = { rombel_id: r.id, mapel_id: m.id, semester_id: sid, kode: form.kode?.trim() || `TP${tp.length + 1}`, rumusan: form.rumusan.trim(), ringkas: form.ringkas?.trim() || null,
      rp_fokus_id: form.rp_fokus_id || null };
    const { error } = form.id ? await supabase.from("tujuan_pembelajaran").update(isi).eq("id", form.id)
      : await supabase.from("tujuan_pembelajaran").insert({ ...isi, urutan: tp.length + 1 });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setForm(null);
  }
  async function hapus() {
    if (!form?.id || !(await tanya({ judul: "Hapus TP?", isi: "Centang capaian TP ini ikut terhapus. Penilaian yang terkait tetap ada tanpa TP.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("tujuan_pembelajaran").delete().eq("id", form.id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    qc.invalidateQueries({ queryKey: ["capaian_tp", ...d.kunci] });
    setForm(null);
  }
  async function simpanTempel() {
    const baris = (tempel ?? "").split("\n").map((x) => x.replace(/^\s*(tp\s*\d+[.:)]?|\d+[.)])\s*/i, "").trim()).filter(Boolean);
    if (!baris.length) return kabar("Tempel minimal satu TP", "salah");
    const isi = baris.map((t, i) => {
      const [rumusan, ringkas] = t.split("|").map((x) => x.trim());
      return { rombel_id: r.id, mapel_id: m.id, semester_id: sid, kode: `TP${tp.length + i + 1}`, rumusan, ringkas: ringkas || null, urutan: tp.length + i + 1 };
    });
    const { error } = await supabase.from("tujuan_pembelajaran").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setTempel(null);
    kabar(`${isi.length} TP ditambahkan`);
  }

  return (
    <>
      {boleh && (
        <div className="baris-tombol">
          <button className="tombol utama kecil" onClick={() => setForm({})}><Plus size={18} /> Tambah TP</button>
          <button className="tombol kedua kecil" onClick={() => setTempel("")}><ClipboardList size={18} /> Tempel banyak TP</button>
        </div>
      )}
      {tp.some((t) => statusTP(t.id, d.diajarkan, d.komponen.data ?? []) === "siap") && (
        <Pesan jenis="peringatan">
          {tp.filter((t) => statusTP(t.id, d.diajarkan, d.komponen.data ?? []) === "siap").map((t) => t.kode).join(", ")} sudah diajarkan (tercatat di jurnal) tetapi belum punya penilaian. Buat penilaiannya di tab Input nilai.
        </Pesan>
      )}
      {d.tp.isLoading ? <Memuat /> : tp.length === 0 ? (
        <div className="kartu"><Kosong ikon={ClipboardList} judul="Belum ada TP" ket="Tambahkan tujuan pembelajaran semester ini. TP dipakai untuk menautkan penilaian, centang capaian, dan deskripsi rapor." /></div>
      ) : (
        <div className="daftar-menu">
          {tp.map((t) => (
            <button key={t.id} className="kartu" disabled={!boleh} onClick={() => setForm(t)}
              style={{ gap: 4, textAlign: "left", border: 0, cursor: boleh ? "pointer" : "default", color: "var(--teks)", padding: 14 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}><span className="lencana biru">{t.kode}</span><strong style={{ flex: 1 }}>{t.rumusan}</strong></div>
              <span className="kecil-teks redup">Di rapor: {t.ringkas || <em>(memakai rumusan lengkap)</em>}</span>
              {t.rp_fokus_id && (
                <span className="lencana oranye" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>
                  <Flag size={12} style={{ verticalAlign: "-1px" }} /> Fokus Rapor Pendidikan{(() => { const f = fokus.data?.find((x) => x.id === t.rp_fokus_id); return f ? `: ${f.indikator.slice(0, 50)}${f.indikator.length > 50 ? "…" : ""}` : ""; })()}
                </span>
              )}
              {(() => {
                const st = statusTP(t.id, d.diajarkan, d.komponen.data ?? []);
                const a = d.diajarkan.get(t.id);
                return (
                  <span style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <span className={"lencana " + (st === "dinilai" ? "hijau" : st === "siap" ? "oranye" : "abu")}>
                      {st === "dinilai" ? "Sudah dinilai" : st === "siap" ? "Siap dinilai" : "Belum diajarkan"}
                    </span>
                    {a && <span className="kecil-teks redup">Diajarkan {a.kali}× · terakhir {tanggalPanjang(a.terakhir)}</span>}
                  </span>
                );
              })()}
            </button>
          ))}
        </div>
      )}
      {form && (
        <Lembar judul={form.id ? `Ubah ${form.kode}` : "Tujuan pembelajaran"} tutup={() => setForm(null)}
          kaki={<>{form.id && <button className="tombol bahaya" onClick={hapus}>Hapus</button>}<button className="tombol kedua" onClick={() => setForm(null)}>Batal</button><button className="tombol utama" onClick={simpan}>Simpan</button></>}>
          <Isian label="Kode" value={form.kode ?? ""} placeholder={`TP${tp.length + 1}`} onChange={(e) => setForm({ ...form, kode: e.target.value })} />
          <label className="isian"><span>Rumusan TP</span>
            <textarea rows={3} value={form.rumusan ?? ""} onChange={(e) => setForm({ ...form, rumusan: e.target.value })} placeholder="mis. Peserta didik dapat menyelesaikan masalah volume kubus dan balok." /></label>
          <Isian label="Rumusan singkat untuk kalimat rapor" value={form.ringkas ?? ""} onChange={(e) => setForm({ ...form, ringkas: e.target.value })}
            placeholder="mis. menyelesaikan masalah volume kubus dan balok" bantuan="Dipakai pada deskripsi: “…menunjukkan penguasaan yang baik dalam [rumusan singkat]”." />
          {(fokus.data ?? []).length > 0 && (
            <Pilihan label="Mendukung fokus Rapor Pendidikan (opsional)" nilai={form.rp_fokus_id ?? ""} ubah={(v) => setForm({ ...form, rp_fokus_id: v || null })}
              kosong="— Tidak terkait fokus —" pilihan={(fokus.data ?? []).map((f) => ({ nilai: f.id, label: f.indikator.length > 70 ? f.indikator.slice(0, 68) + "…" : f.indikator }))} />
          )}
        </Lembar>
      )}
      {tempel !== null && (
        <Lembar judul="Tempel banyak TP" tutup={() => setTempel(null)}
          kaki={<><button className="tombol kedua" onClick={() => setTempel(null)}>Batal</button><button className="tombol utama" onClick={simpanTempel}>Tambahkan</button></>}>
          <Pesan>Satu TP per baris. Boleh menambahkan rumusan singkat setelah tanda | (garis tegak).</Pesan>
          <textarea rows={8} value={tempel} onChange={(e) => setTempel(e.target.value)} autoFocus
            placeholder={"Mengenal bilangan cacah sampai 1.000 | mengenal bilangan sampai 1.000\nMenjumlahkan dan mengurangkan bilangan | penjumlahan dan pengurangan"}
            style={{ width: "100%", borderRadius: 12, border: "1.5px solid var(--garis)", padding: 12, font: "inherit", fontSize: 15 }} />
        </Lembar>
      )}
    </>
  );
}

/* ── Input nilai per penilaian ─────────────────────────── */
export function TabInput({ r, m, sid, boleh, murid, terkunci, d }: Dasar) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const komponen = useMemo(() => [...(d.komponen.data ?? [])].sort((a, b) => URUT_JENIS.indexOf(a.jenis) - URUT_JENIS.indexOf(b.jenis) || a.urutan - b.urutan), [d.komponen.data]);
  const [kid, setKid] = useState("");
  const [form, setForm] = useState<Partial<Komponen> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const k = komponen.find((x) => x.id === kid) ?? komponen[0];
  const nilaiK = (sid2: string, kom?: Komponen) => d.nilai.data?.find((n) => n.komponen_id === (kom ?? k)?.id && n.siswa_id === sid2)?.nilai ?? null;
  const segarkan = () => qc.invalidateQueries({ queryKey: ["nilai_komponen", ...d.kunci] });

  async function simpanKomponen() {
    if (!form?.jenis || !form.judul?.trim()) return kabar("Pilih jenis dan isi judul penilaian", "salah");
    const isi = { rombel_id: r.id, mapel_id: m.id, semester_id: sid, jenis: form.jenis, judul: form.judul.trim(), tanggal: form.tanggal || null, tp_id: form.tp_id || null };
    const res = form.id ? await supabase.from("komponen_nilai").update(isi).eq("id", form.id).select().single()
      : await supabase.from("komponen_nilai").insert({ ...isi, urutan: komponen.filter((x) => x.jenis === form.jenis).length + 1 }).select().single();
    if (res.error) return kabar(pesanGalat(res.error), "salah");
    qc.invalidateQueries({ queryKey: ["komponen_nilai", ...d.kunci] });
    setKid((res.data as Komponen).id);
    setForm(null);
  }
  async function hapusKomponen() {
    if (!form?.id || !(await tanya({ judul: "Hapus penilaian?", isi: "Semua nilai murid pada penilaian ini ikut terhapus.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("komponen_nilai").delete().eq("id", form.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["komponen_nilai", ...d.kunci] });
    segarkan();
    setForm(null);
  }
  async function simpanNilai(s: MuridKelas, v: string) {
    if (!k) return;
    const angka = v === "" ? null : Number(v);
    if (angka !== null && (isNaN(angka) || angka < 0 || angka > 100)) return kabar("Nilai harus 0–100", "salah");
    if (angka === nilaiK(s.id)) return;
    try {
      const h = await simpanAtauAntre("nilai_komponen", [{ komponen_id: k.id, siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid, nilai: angka }], "komponen_id,siswa_id", "Nilai");
      if (h === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      else segarkan();
    } catch (e) { kabar(pesanGalat(e), "salah"); }
  }

  async function unduh() {
    await unduhExcel(`Penilaian ${m.singkatan ?? m.nama} kelas ${r.nama}`, [{
      nama: "Nilai",
      kolom: [
        { judul: "ID SIDIANRI", kunci: "id", sembunyi: true, lebar: 38 }, { judul: "No", kunci: "no", lebar: 6 }, { judul: "Nama murid", kunci: "nama", lebar: 30 },
        ...komponen.map((x) => ({ judul: labelKomponen(x), kunci: x.id, lebar: 14 })),
        ...(komponen.length ? [] : [{ judul: "UH · UH 1", kunci: "_uh", lebar: 14 }, { judul: "STS · STS", kunci: "_sts", lebar: 14 }, { judul: "SAS · SAS", kunci: "_sas", lebar: 14 }]),
      ],
      data: murid.map((s) => ({ id: s.id, no: s.no_absen ?? "", nama: s.nama, ...Object.fromEntries(komponen.map((x) => [x.id, nilaiK(s.id, x) ?? ""])) })),
    }], [
      `Mapel ${m.nama} · Kelas ${r.nama}. Isi nilai 0–100.`,
      "Judul kolom berbentuk JENIS · JUDUL. Jenis: Harian, UH, STS, SAS, Lain. Kolom baru dengan pola ini otomatis menjadi penilaian baru saat diunggah.",
      "Jangan mengubah kolom tersembunyi ID SIDIANRI. Sel kosong tidak menghapus nilai yang sudah ada.",
    ]);
  }

  async function unggah(f?: File) {
    if (!f) return;
    try {
      const [l] = await bacaExcel(f);
      const iJ = l.baris.findIndex((b) => b.some((c) => normalJudul(c) === "nama murid"));
      if (iJ < 0) throw new Error("Kolom Nama murid tidak ditemukan. Pakai file dari tombol Unduh templat.");
      const judul = l.baris[iJ].map((c) => String(c ?? "").trim());
      const kId = judul.findIndex((c) => normalJudul(c) === "id sidianri"), kNama = judul.findIndex((c) => normalJudul(c) === "nama murid");
      const peta = new Map<number, Komponen>();
      const baru: { i: number; jenis: JenisKomponen; judul: string }[] = [];
      judul.forEach((j, i) => {
        if (i === kId || i === kNama || !j || normalJudul(j) === "no") return;
        const ada = komponen.find((x) => normalJudul(labelKomponen(x)) === normalJudul(j));
        if (ada) return peta.set(i, ada);
        const [depan, ...belakang] = j.split("·");
        const jenis = (Object.keys(SINGKAT_JENIS) as JenisKomponen[]).find((x) => normalJudul(SINGKAT_JENIS[x]) === normalJudul(depan));
        if (jenis) baru.push({ i, jenis, judul: (belakang.join("·").trim() || depan.trim()) });
      });
      if (baru.length) {
        const { data, error } = await supabase.from("komponen_nilai").insert(baru.map((b, n) => ({ rombel_id: r.id, mapel_id: m.id, semester_id: sid, jenis: b.jenis, judul: b.judul, urutan: 50 + n }))).select();
        if (error) throw error;
        (data as Komponen[]).forEach((x, n) => peta.set(baru[n].i, x));
      }
      const isi: Record<string, unknown>[] = [];
      let lewat = 0;
      for (const b of l.baris.slice(iJ + 1)) {
        const s = murid.find((x) => x.id === keTeks(b[kId])) ?? murid.find((x) => x.nama.toLowerCase() === String(b[kNama] ?? "").trim().toLowerCase());
        if (!s) { if (b.some((c) => c !== null && c !== "")) lewat++; continue; }
        if (terkunci(s)) { lewat++; continue; }
        for (const [i, kom] of peta) {
          const t = keTeks(b[i]);
          if (t === null) continue;
          const a = Math.round(Number(t.replace(",", ".")));
          if (isNaN(a) || a < 0 || a > 100) { lewat++; continue; }
          isi.push({ komponen_id: kom.id, siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid, nilai: a });
        }
      }
      if (!isi.length) throw new Error("Tidak ada nilai yang terbaca");
      const { error } = await supabase.from("nilai_komponen").upsert(isi, { onConflict: "komponen_id,siswa_id" });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["komponen_nilai", ...d.kunci] });
      segarkan();
      kabar(`${isi.length} nilai masuk${baru.length ? `, ${baru.length} penilaian baru dibuat` : ""}${lewat ? `, ${lewat} sel/baris dilewati` : ""}`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const terisi = k ? murid.filter((s) => nilaiK(s.id) !== null).length : 0;
  const siap = (d.tp.data ?? []).filter((t) => statusTP(t.id, d.diajarkan, komponen) === "siap");
  return (
    <>
      {boleh && siap.length > 0 && (
        <Pesan jenis="peringatan">Siap dinilai (sudah diajarkan): {siap.map((t) => `${t.kode} ${t.ringkas || t.rumusan}`).join("; ")}. Tekan “Penilaian” untuk menilainya.</Pesan>
      )}
      {boleh && (
        <div className="baris-tombol">
          <button className="tombol utama kecil" onClick={() => setForm({ jenis: "uh", judul: `UH ${komponen.filter((x) => x.jenis === "uh").length + 1}`, tp_id: siap[0]?.id ?? null })}><Plus size={18} /> Penilaian</button>
          <button className="tombol kedua kecil" onClick={unduh}><Download size={18} /> Unduh templat Excel</button>
          <button className="tombol kedua kecil" onClick={() => fileRef.current?.click()}><FileUp size={18} /> Unggah Excel</button>
          <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => unggah(e.target.files?.[0])} />
        </div>
      )}
      {d.komponen.isLoading ? <Memuat /> : !komponen.length ? (
        <div className="kartu"><Kosong ikon={ClipboardList} judul="Belum ada penilaian" ket="Tambahkan nilai harian, ulangan harian, STS, SAS, atau penilaian lain. Bisa juga lewat Excel: unduh templat, isi, lalu unggah." /></div>
      ) : (
        <>
          {URUT_JENIS.filter((j) => komponen.some((x) => x.jenis === j)).map((j) => (
            <div key={j} className="isian">
              <span>{LABEL_JENIS[j]}</span>
              <div className="pilih-chip">
                {komponen.filter((x) => x.jenis === j).map((x) => {
                  const kosong = murid.filter((s) => nilaiK(s.id, x) === null).length;
                  return (
                    <button key={x.id} className={"chip" + (x.id === k?.id ? " terpilih" : "")} onClick={() => setKid(x.id)}>
                      {x.judul}{kosong > 0 && <span className="titik-merah" aria-label={`${kosong} kosong`}>{kosong}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {k && (
            <div className="kartu" style={{ gap: 6 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <div style={{ flex: 1 }}>
                  <h2 style={{ fontSize: 18 }}>{LABEL_JENIS[k.jenis]} · {k.judul}</h2>
                  <div className="kecil-teks redup">{k.tp_id ? `TP: ${d.tp.data?.find((t) => t.id === k.tp_id)?.kode ?? ""} · ` : ""}{terisi}/{murid.length} terisi</div>
                </div>
                {boleh && <button className="tombol kedua kecil" onClick={() => setForm(k)}>Ubah</button>}
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {murid.map((s, i) => (
                  <label key={s.id + k.id + (nilaiK(s.id) ?? "")} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 56, borderTop: i ? "1px solid var(--garis)" : 0 }}>
                    <span className={"inisial" + (s.jk === "P" ? " p" : "")}>{s.no_absen ?? "–"}</span>
                    <span style={{ flex: 1, fontWeight: 600 }}>{s.nama}{terkunci(s) && <span className="kecil-teks redup"> · terkunci</span>}</span>
                    <input inputMode="numeric" defaultValue={nilaiK(s.id) ?? ""} disabled={!boleh || terkunci(s)} aria-label={`Nilai ${s.nama}`}
                      data-urut={i} onBlur={(e) => simpanNilai(s, e.target.value.trim())}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (document.querySelector(`input[data-urut="${i + 1}"]`) as HTMLInputElement | null)?.focus(); } }}
                      onChange={(e) => { e.target.value = e.target.value.replace(/[^\d]/g, "").slice(0, 3); }}
                      style={{ width: 76, minHeight: 48, fontSize: 20, fontWeight: 800, textAlign: "center", borderRadius: 12, border: `2px solid ${nilaiK(s.id) === null ? "var(--merah)" : nilaiK(s.id)! < m.kktpEfektif ? "var(--oranye)" : "var(--garis)"}`,
                        background: nilaiK(s.id) === null ? "var(--merah-muda)" : "#fff" }} />
                  </label>
                ))}
              </div>
              <p className="kecil-teks redup">Tersimpan otomatis saat pindah kotak. Tekan Enter untuk lanjut ke murid berikutnya. Kotak merah = masih kosong; rapor tidak bisa diajukan sebelum terisi.</p>
            </div>
          )}
        </>
      )}
      {form && (
        <Lembar judul={form.id ? "Ubah penilaian" : "Penilaian baru"} tutup={() => setForm(null)}
          kaki={<>{form.id && <button className="tombol bahaya" onClick={hapusKomponen}>Hapus</button>}<button className="tombol kedua" onClick={() => setForm(null)}>Batal</button><button className="tombol utama" onClick={simpanKomponen}>Simpan</button></>}>
          <div className="isian"><span>Jenis</span>
            <div className="pilih-chip">
              {URUT_JENIS.map((j) => <button key={j} type="button" className={"chip" + (form.jenis === j ? " terpilih" : "")}
                onClick={() => setForm({ ...form, jenis: j, judul: form.id ? form.judul : j === "sts" ? "STS" : j === "sas" ? "SAS" : `${SINGKAT_JENIS[j]} ${komponen.filter((x) => x.jenis === j).length + 1}` })}>{LABEL_JENIS[j]}</button>)}
            </div>
          </div>
          <Isian label="Judul" value={form.judul ?? ""} onChange={(e) => setForm({ ...form, judul: e.target.value })} placeholder="mis. UH 1 Pecahan, Praktik membaca" />
          <Isian label="Tanggal (boleh kosong)" type="date" value={form.tanggal ?? ""} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
          <Pilihan label="TP yang dinilai (boleh kosong)" nilai={form.tp_id ?? ""} ubah={(v) => setForm({ ...form, tp_id: v || null })} kosong="— Tanpa TP —"
            pilihan={(d.tp.data ?? []).map((t) => {
              const st = statusTP(t.id, d.diajarkan, komponen);
              return { nilai: t.id, label: `${st === "siap" ? "★ " : ""}${t.kode} · ${t.ringkas || t.rumusan}`.slice(0, 80) + (st === "siap" ? " (siap dinilai)" : "") };
            })} />
          {!(d.tp.data ?? []).length && <small className="redup">Isi Daftar TP dulu agar penilaian bisa dikaitkan ke TP dan centang capaian terisi otomatis.</small>}
        </Lembar>
      )}
    </>
  );
}

/* ── Centang capaian TP ────────────────────────────────── */
/** Peta centang satu murid: tersimpan (atau ubahan yang sedang dikirim), selain itu usulan dari nilai. */
function petaCentang(sid: string, tp: TP[], tersimpan: (s: string, t: string) => boolean | undefined, perTP: Map<string, number> | undefined, kktp: number) {
  return new Map(tp.map((t) => [t.id, tersimpan(sid, t.id) ?? usulCentang(perTP ?? new Map(), t.id, kktp) ?? undefined])) as Map<string, boolean>;
}

export function TabCentang({ r, m, sid, boleh, murid, terkunci, d, hadir, nilaiAkhir = [], segarkanNilai }: Dasar & {
  hadir: Map<string, number | null> | undefined; nilaiAkhir?: NilaiAkhir[]; segarkanNilai?: () => void;
}) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const tp = d.tp.data ?? [];
  const komponen = d.komponen.data ?? [];
  const nilai = d.nilai.data ?? [];
  // ubahan yang baru diketuk tampil seketika, sebelum data dari server kembali
  const [lokal, setLokal] = useState<Map<string, boolean>>(new Map());
  useEffect(() => { setLokal(new Map()); }, [d.capaian.data]);
  const tersimpan = (s: string, t: string) => lokal.get(s + "|" + t) ?? d.capaian.data?.find((x) => x.siswa_id === s && x.tp_id === t)?.tercapai;
  const hitungan = useMemo(() => new Map(murid.map((s) => [s.id, hitungMurid(s.id, komponen, nilai, d.bobot, hadir?.get(s.id))])), [murid, komponen, nilai, d.bobot, hadir]);
  const perTP = useMemo(() => new Map([...hitungan].map(([k, h]) => [k, h.perTP])), [hitungan]);
  const segarkan = () => qc.invalidateQueries({ queryKey: ["capaian_tp", ...d.kunci] });
  const na = (s: MuridKelas) => nilaiAkhir.find((n) => n.siswa_id === s.id && n.mapel_id === m.id);
  /** nilai yang dipakai untuk kata "sangat baik/baik/cukup": nilai akhir tersimpan, kalau belum ada hasil hitungan */
  const nilaiPakai = (s: MuridKelas) => na(s)?.nilai ?? hitungan.get(s.id)?.akhir ?? null;
  const [sebutNama] = useSebutNama();
  const desk = (s: MuridKelas, peta: Map<string, boolean>, sebut = sebutNama) => deskripsiTP(sebutan(panggilan(s), sebut), nilaiPakai(s), m.kktpEfektif, tp, peta, perTP.get(s.id) ?? new Map());

  /** Simpan deskripsi ke Nilai akhir bila deskripsi di sana kosong atau masih buatan otomatis sebelumnya (belum disunting guru). */
  async function perbaruiDeskripsi(daftar: { s: MuridKelas; lama: string; baru: string; lamaLain?: string }[]) {
    const isi = daftar.filter(({ s, lama, baru, lamaLain }) => {
      const kini = na(s)?.capaian?.trim() ?? "";
      return baru && baru !== kini && (!kini || kini === lama || kini === lamaLain);
    }).map(({ s, baru }) => ({ siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid, nilai: na(s)?.nilai ?? null, capaian: baru }));
    if (!isi.length) return;
    const { error } = await supabase.from("nilai_akhir").upsert(isi, { onConflict: "siswa_id,mapel_id,semester_id" });
    if (!error) segarkanNilai?.();
  }

  async function setel(s: MuridKelas, t: TP, v: boolean) {
    const petaLama = petaCentang(s.id, tp, tersimpan, perTP.get(s.id), m.kktpEfektif);
    const lama = desk(s, petaLama);
    const lamaLain = desk(s, petaLama, !sebutNama); // deskripsi otomatis lama dengan pilihan sebutan sebelumnya
    const petaBaru = petaCentang(s.id, tp, tersimpan, perTP.get(s.id), m.kktpEfektif);
    petaBaru.set(t.id, v);
    setLokal((x) => new Map(x).set(s.id + "|" + t.id, v));
    try {
      const h = await simpanAtauAntre("capaian_tp", [{ tp_id: t.id, siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid, tercapai: v }], "tp_id,siswa_id", "Centang TP");
      if (h === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      else {
        segarkan();
        await perbaruiDeskripsi([{ s, lama, lamaLain, baru: desk(s, petaBaru) }]);
      }
    } catch (e) {
      setLokal((x) => { const y = new Map(x); y.delete(s.id + "|" + t.id); return y; });
      kabar(pesanGalat(e), "salah");
    }
  }
  async function terapkanUsulan() {
    const isi = murid.filter((s) => !terkunci(s)).flatMap((s) => tp.map((t) => {
      if (tersimpan(s.id, t.id) !== undefined) return null;
      const u = usulCentang(perTP.get(s.id)!, t.id, m.kktpEfektif);
      return u === null ? null : { tp_id: t.id, siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid, tercapai: u };
    })).filter(Boolean);
    if (!isi.length) return kabar("Tidak ada usulan baru (TP belum dinilai atau sudah dicentang)", "info");
    const { error } = await supabase.from("capaian_tp").upsert(isi as object[], { onConflict: "tp_id,siswa_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    // peta sesudah = peta sebelum (usulan sudah ikut di dalamnya), jadi deskripsi kosong langsung terisi
    await perbaruiDeskripsi(murid.filter((s) => !terkunci(s)).map((s) => {
      const peta = petaCentang(s.id, tp, tersimpan, perTP.get(s.id), m.kktpEfektif);
      return { s, lama: "", baru: desk(s, peta) };
    }));
    kabar(`${isi.length} centang diisi dari nilai. Periksa dan ubah bila perlu.`);
  }

  if (!tp.length) return <div className="kartu"><Kosong ikon={Check} judul="Belum ada TP" ket="Isi Daftar TP dulu." /></div>;
  return (
    <>
      <Pesan>Centang TP yang sudah tercapai. Usulan otomatis: TP tercapai bila rata-rata nilai penilaian yang dikaitkan ke TP itu mencapai KKTP {m.kktpEfektif}. Deskripsi rapor di bawah nama murid ikut berubah setiap kali TP dicentang.</Pesan>
      {boleh && <PilihSebutNama contoh={murid[0] ? panggilan(murid[0]) : "Rafa"} />}
      {boleh && <button className="tombol kedua" onClick={terapkanUsulan}><Sparkles size={20} /> Isi centang dari nilai (yang masih kosong)</button>}
      <div className="kecil-teks redup" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {tp.map((t) => <span key={t.id}><strong>{t.kode}</strong> {t.ringkas || t.rumusan};</span>)}
      </div>
      {d.capaian.isLoading ? <Memuat /> : (
        <div className="daftar-menu">
          {murid.map((s) => {
            const peta = petaCentang(s.id, tp, tersimpan, perTP.get(s.id), m.kktpEfektif);
            const deskripsi = desk(s, peta);
            const tersimpanNa = na(s);
            const nAkhir = tersimpanNa?.nilai ?? null;
            const nHitung = hitungan.get(s.id)?.akhir ?? null;
            const capKini = tersimpanNa?.capaian?.trim() ?? "";
            const beda = capKini && deskripsi && capKini !== deskripsi;
            return (
              <div key={s.id} className="kartu" style={{ gap: 8, padding: 12 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ flex: 1 }}>{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}{terkunci(s) && <span className="kecil-teks redup"> · terkunci</span>}</strong>
                  <span className={"lencana " + (nAkhir === null && nHitung === null ? "abu" : (nAkhir ?? nHitung)! < m.kktpEfektif ? "oranye" : "hijau")}
                    title={nAkhir === null ? "Belum ada nilai akhir tersimpan; angka ini hasil hitungan dari penilaian" : "Nilai akhir tersimpan"}>
                    Nilai akhir {nAkhir ?? (nHitung !== null ? `${nHitung} (hitungan)` : "–")}
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {tp.map((t) => {
                    const v = tersimpan(s.id, t.id);
                    const u = usulCentang(perTP.get(s.id)!, t.id, m.kktpEfektif);
                    const tampil = v ?? u;
                    return (
                      <button key={t.id} disabled={!boleh || terkunci(s)} onClick={() => setel(s, t, !(tampil ?? false))}
                        title={t.rumusan + (perTP.get(s.id)?.has(t.id) ? ` · rata-rata ${Math.round(perTP.get(s.id)!.get(t.id)!)}` : "")}
                        className="chip" style={{
                          minHeight: 42, padding: "0 12px", gap: 4,
                          background: tampil === true ? (v === undefined ? "#E7F6EE" : "var(--hijau)") : tampil === false ? (v === undefined ? "#FFF3E6" : "#FDE3E3") : "#fff",
                          color: tampil === true && v !== undefined ? "#fff" : "var(--teks)",
                          borderStyle: v === undefined ? "dashed" : "solid",
                          borderColor: v === undefined ? "var(--merah)" : undefined,
                        }}>
                        {tampil === true ? <Check size={16} /> : tampil === false ? <X size={16} /> : null}{t.kode}
                      </button>
                    );
                  })}
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.45, background: "#F4F7FB", borderRadius: 10, padding: "8px 10px", color: deskripsi ? "var(--teks)" : "var(--redup, #66778F)" }}>
                  <span style={{ fontWeight: 700, color: "var(--biru)" }}>Deskripsi rapor: </span>
                  {deskripsi || "Centang minimal satu TP (tercapai atau belum) agar deskripsi tersusun."}
                  {beda && <div className="redup" style={{ fontSize: 12, marginTop: 4 }}>Deskripsi yang tersimpan di Nilai akhir berbeda (sudah disunting atau dibuat dengan cara lain), jadi tidak diganti otomatis. Untuk memakai versi ini: tab Nilai akhir → Deskripsi dari centang TP → centang Timpa.</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="kecil-teks redup">Garis merah putus-putus = belum disimpan (warna di dalamnya usulan dari nilai). Ketuk untuk menyimpan atau membalik centang. Deskripsi tersimpan otomatis ke tab Nilai akhir selama belum disunting manual. Rapor tidak bisa diajukan selama masih ada TP yang belum dicentang.</p>
    </>
  );
}

/* ── Remedi ────────────────────────────────────────────── */
export function TabRemedi({ r, m, sid, boleh, murid, nilaiAkhir, remedi, segarkan }: Omit<Dasar, "d" | "terkunci"> & { nilaiAkhir: NilaiAkhir[]; remedi: Remedi[]; segarkan: () => void }) {
  const { kabar } = useToast();
  const [semua, setSemua] = useState(false);
  const daftar = murid.map((s) => ({ s, na: nilaiAkhir.find((n) => n.siswa_id === s.id && n.mapel_id === m.id)?.nilai ?? null, rm: remedi.find((x) => x.siswa_id === s.id && x.mapel_id === m.id) }))
    .filter((x) => semua || (x.na !== null && x.na < m.kktpEfektif) || x.rm);

  async function simpan(s: MuridKelas, ubah: Partial<Remedi>) {
    const ada = remedi.find((x) => x.siswa_id === s.id && x.mapel_id === m.id);
    const { error } = await supabase.from("nilai_remedi").upsert({
      siswa_id: s.id, rombel_id: r.id, mapel_id: m.id, semester_id: sid,
      nilai_perbaikan: ada?.nilai_perbaikan ?? null, catatan: ada?.catatan ?? null, tanggal: ada?.tanggal ?? null, ...ubah,
    }, { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }

  return (
    <>
      <Pesan>Murid dengan nilai akhir di bawah KKTP {m.kktpEfektif} tampil di sini. Nilai perbaikan disimpan terpisah; nilai akhir rapor tidak berubah.</Pesan>
      <div className="baris-tombol">
        <Link className="tombol kedua kecil" to={`/cetak?kelas=${r.id}&jenis=remedi`}><Printer size={18} /> Cetak format remedi</Link>
        <label className="saklar" style={{ minHeight: 40 }}><input type="checkbox" checked={semua} onChange={(e) => setSemua(e.target.checked)} />Tampilkan semua murid</label>
      </div>
      {daftar.length === 0 ? <div className="kartu"><Kosong ikon={Check} judul="Tidak ada murid di bawah KKTP" ket="Pastikan nilai akhir sudah dihitung di tab Nilai akhir." /></div> : (
        <div className="daftar-menu">
          {daftar.map(({ s, na, rm }) => (
            <div key={s.id + (rm?.nilai_perbaikan ?? "") + (rm?.catatan ?? "")} className="kartu" style={{ gap: 8, padding: 12 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <strong style={{ flex: 1 }}>{s.nama}</strong>
                <span className={"lencana " + (na !== null && na < m.kktpEfektif ? "oranye" : "abu")}>NA {na ?? "-"}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 8 }}>
                <label className="isian"><span>Perbaikan</span>
                  <input inputMode="numeric" defaultValue={rm?.nilai_perbaikan ?? ""} disabled={!boleh}
                    onBlur={(e) => { const v = e.target.value.trim(); const a = v === "" ? null : Number(v); if (a !== (rm?.nilai_perbaikan ?? null) && (a === null || (a >= 0 && a <= 100))) simpan(s, { nilai_perbaikan: a, tanggal: rm?.tanggal ?? new Date().toISOString().slice(0, 10) }); }} /></label>
                <label className="isian"><span>Catatan</span>
                  <input defaultValue={rm?.catatan ?? ""} disabled={!boleh} placeholder="mis. tes ulang TP2, tugas perbaikan"
                    onBlur={(e) => { if (e.target.value.trim() !== (rm?.catatan ?? "")) simpan(s, { catatan: e.target.value.trim() || null }); }} /></label>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ── Bobot dan hitung nilai akhir ──────────────────────── */
export function KartuBobot({ r, m, sid, boleh, d }: Dasar) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [b, setB] = useState<Bobot | null>(null);
  const nilai = b ?? d.bobot;
  const total = nilai.harian + nilai.uh + nilai.sts + nilai.sas + nilai.kehadiran + nilai.lain;
  async function simpan() {
    const { error } = await supabase.from("bobot_nilai").upsert({ rombel_id: r.id, mapel_id: m.id, semester_id: sid, ...nilai }, { onConflict: "rombel_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["bobot_nilai", ...d.kunci] });
    setB(null);
    kabar("Bobot tersimpan");
  }
  const kolom: [keyof Bobot, string][] = [["harian", "Harian"], ["uh", "UH"], ["sts", "STS"], ["sas", "SAS"], ["kehadiran", "Kehadiran"], ["lain", "Lainnya"]];
  return (
    <details className="kartu" style={{ gap: 8 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 32 }}>Bobot nilai akhir: {kolom.filter(([k]) => nilai[k] > 0).map(([k, l]) => `${l} ${nilai[k]}`).join(" · ")}</summary>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {kolom.map(([k, l]) => (
          <label key={k} className="isian"><span>{l}</span>
            <input inputMode="numeric" value={nilai[k]} disabled={!boleh} onChange={(e) => setB({ ...nilai, [k]: Math.min(100, Number(e.target.value.replace(/\D/g, "") || 0)) })} /></label>
        ))}
      </div>
      <p className="kecil-teks redup">Jumlah {total}. Nilai akhir = rata-rata tiap jenis × bobotnya, dibagi jumlah bobot jenis yang sudah ada nilainya. Kehadiran memakai persentase hadir dari absensi harian semester ini.</p>
      {boleh && b && <button className="tombol utama kecil" onClick={simpan}>Simpan bobot</button>}
    </details>
  );
}
