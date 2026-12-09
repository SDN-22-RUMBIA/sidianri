import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, HeartHandshake, MessageCircle, Plus, Save, UserCheck } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePengguna, usePeriodeAktif, useSekolah } from "../lib/data";
import { useMuridTerlihat, type MuridTerlihat } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { perkecilGambar, unggahDrive, useGambar } from "../lib/gambar";
import { LABEL_PEMBINAAN, type JenisPembinaan, type Pembinaan as DataPembinaan, type SiswaAsuh } from "../lib/types";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

/** 0812… → 62812… untuk tautan WhatsApp */
export function nomorWa(no?: string | null): string | null {
  const d = (no ?? "").replace(/\D/g, "");
  if (d.length < 9) return null;
  return d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("8") ? "62" + d : d;
}

function teksWa(p: DataPembinaan, m: MuridTerlihat | undefined, guru: string, sekolah: string) {
  return [
    `*${LABEL_PEMBINAAN[p.jenis]}*`,
    `Murid: ${m?.nama ?? "-"}${m?.rombel ? ` (Kelas ${m.rombel.nama})` : ""}`,
    `Tanggal: ${tanggalPanjang(p.tanggal, true)}`,
    p.bertemu_dengan ? `Bertemu dengan: ${p.bertemu_dengan}` : "",
    `Topik: ${p.topik}`,
    p.uraian ? `Hasil: ${p.uraian}` : "",
    p.tindak_lanjut ? `Tindak lanjut: ${p.tindak_lanjut}` : "",
    "",
    `— ${guru}, ${sekolah}`,
  ].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}

function Foto({ path }: { path: string }) {
  const url = useGambar(path);
  return url ? <img src={url} alt="Foto kegiatan" style={{ width: "100%", maxHeight: 240, objectFit: "cover", borderRadius: 12 }} /> : <div className="kecil-teks redup">Memuat foto…</div>;
}

type Form = Partial<DataPembinaan>;

export default function Pembinaan() {
  const { profil, isPimpinan, akses } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const guru = usePengguna();
  const { tahunAjaran } = usePeriodeAktif();
  const { murid, memuat } = useMuridTerlihat();
  const waliIds = akses?.rombel_wali ?? [];
  const [tab, setTab] = useState<"murid" | "atur">("murid");
  const [saring, setSaring] = useState<"asuh" | "kelas" | "semua" | null>(null);
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [unggah, setUnggah] = useState(false);

  const asuh = useQuery({
    enabled: Boolean(tahunAjaran),
    queryKey: ["siswa_asuh", tahunAjaran?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("siswa_asuh").select("*").eq("tahun_ajaran_id", tahunAjaran!.id);
      if (error) throw error;
      return (data ?? []) as SiswaAsuh[];
    },
  });
  const pembinaan = useQuery({
    queryKey: ["pembinaan"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pembinaan").select("*").order("tanggal", { ascending: false }).limit(3000);
      if (error) throw error;
      return (data ?? []) as DataPembinaan[];
    },
  });

  const asuhSaya = new Set((asuh.data ?? []).filter((a) => a.guru_id === profil?.id).map((a) => a.siswa_id));
  const guruAsuh = new Map((asuh.data ?? []).map((a) => [a.siswa_id, a.guru_id]));
  const namaGuru = (id?: string | null) => guru.data?.find((g) => g.id === id)?.nama ?? "-";
  const diKelasSaya = (m: MuridTerlihat) => Boolean(m.rombel && waliIds.includes(m.rombel.id));
  const bolehTambah = (m?: MuridTerlihat) => Boolean(m && (isPimpinan || asuhSaya.has(m.id) || diKelasSaya(m)));

  useEffect(() => {
    if (saring || asuh.isPending) return;
    setSaring(asuhSaya.size ? "asuh" : waliIds.length ? "kelas" : "semua");
  }, [asuh.isPending]); // eslint-disable-line react-hooks/exhaustive-deps

  const perMurid = useMemo(() => {
    const p = new Map<string, DataPembinaan[]>();
    for (const x of pembinaan.data ?? []) p.set(x.siswa_id, [...(p.get(x.siswa_id) ?? []), x]);
    return p;
  }, [pembinaan.data]);

  const daftar = murid.filter((m) =>
    (saring === "asuh" ? asuhSaya.has(m.id) : saring === "kelas" ? diKelasSaya(m) : isPimpinan || asuhSaya.has(m.id) || diKelasSaya(m)) &&
    (!cari.trim() || m.nama.toLowerCase().includes(cari.trim().toLowerCase())));
  const mBuka = murid.find((m) => m.id === buka);

  async function simpan() {
    if (!form?.siswa_id || !form.jenis || !form.topik?.trim()) return kabar("Pilih jenis kegiatan dan isi topiknya", "salah");
    const isi = {
      siswa_id: form.siswa_id, jenis: form.jenis, tanggal: form.tanggal || hariIni(), topik: form.topik.trim(),
      uraian: form.uraian?.trim() || null, tindak_lanjut: form.tindak_lanjut?.trim() || null,
      bertemu_dengan: form.bertemu_dengan?.trim() || null, foto_path: form.foto_path ?? null,
    };
    const { error } = form.id ? await supabase.from("pembinaan").update(isi).eq("id", form.id) : await supabase.from("pembinaan").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pembinaan"] });
    setForm(null);
    kabar("Catatan pembinaan tersimpan");
  }

  async function hapus(p: Form) {
    if (!(await tanya({ judul: "Hapus catatan pembinaan?", isi: "Catatan ini dihapus permanen.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("pembinaan").delete().eq("id", p.id!);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pembinaan"] });
    setForm(null);
  }

  async function pilihFoto(file?: File) {
    if (!file || !form?.siswa_id) return;
    setUnggah(true);
    try {
      const path = await unggahDrive(await perkecilGambar(file, 1400), "dokumen", form.siswa_id, "pembinaan");
      setForm((f) => (f ? { ...f, foto_path: path } : f));
      kabar("Foto tersimpan di Drive sekolah");
    } catch (e) {
      kabar(e instanceof Error ? e.message : "Gagal mengunggah", "salah");
    } finally {
      setUnggah(false);
    }
  }

  function bagikan(p: DataPembinaan, keOrtu: boolean) {
    const teks = encodeURIComponent(teksWa(p, murid.find((m) => m.id === p.siswa_id), namaGuru(p.guru_id), sekolah.data?.nama ?? ""));
    const no = keOrtu ? nomorWa(mBuka?.telp_ortu || mBuka?.telp_wali || mBuka?.hp) : null;
    window.open(no ? `https://wa.me/${no}?text=${teks}` : `https://wa.me/?text=${teks}`, "_blank");
  }

  if (memuat) return <><KepalaHalaman judul="Pembinaan murid" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Pembinaan murid" sub={tahunAjaran ? `Tahun pelajaran ${tahunAjaran.nama}` : undefined} />
      <main className="isi">
        {isPimpinan && (
          <div className="pilih-chip">
            <button className={"chip" + (tab === "murid" ? " terpilih" : "")} onClick={() => setTab("murid")}>Catatan pembinaan</button>
            <button className={"chip" + (tab === "atur" ? " terpilih" : "")} onClick={() => setTab("atur")}>Atur guru asuh</button>
          </div>
        )}
        {tab === "atur" && isPimpinan ? <AturGuruAsuh murid={murid} asuh={asuh.data ?? []} /> : (
          <>
            <Pesan>
              Catat pertemuan, kunjungan rumah, dan komunikasi dengan orang tua. Hanya Anda, wali kelas murid, guru asuhnya, dan kepala sekolah yang dapat membaca.
            </Pesan>
            <div className="pilih-chip">
              {asuhSaya.size > 0 && <button className={"chip" + (saring === "asuh" ? " terpilih" : "")} onClick={() => setSaring("asuh")}>Asuhan saya ({asuhSaya.size})</button>}
              {waliIds.length > 0 && <button className={"chip" + (saring === "kelas" ? " terpilih" : "")} onClick={() => setSaring("kelas")}>Kelas saya</button>}
              {(isPimpinan || (asuhSaya.size > 0 && waliIds.length > 0)) && <button className={"chip" + (saring === "semua" ? " terpilih" : "")} onClick={() => setSaring("semua")}>Semua</button>}
            </div>
            <Cari nilai={cari} ubah={setCari} />
            {pembinaan.isLoading || asuh.isLoading ? <Memuat /> : daftar.length === 0 ? (
              <Kosong ikon={HeartHandshake} judul="Belum ada murid binaan" ket="Kepala sekolah atau operator menetapkan guru asuh di menu ini. Wali kelas dapat mencatat pembinaan murid kelasnya." />
            ) : (
              <div className="daftar-menu">
                {daftar.map((m) => {
                  const r = perMurid.get(m.id) ?? [];
                  return (
                    <button key={m.id} className="kartu" style={{ gap: 4, textAlign: "left", border: 0, cursor: "pointer", color: "var(--teks)" }} onClick={() => setBuka(m.id)}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 17 }}>{m.nama}</strong>
                        {m.rombel && <span className="lencana abu">Kelas {m.rombel.nama}</span>}
                        {asuhSaya.has(m.id) && <span className="lencana biru">Asuhan saya</span>}
                      </div>
                      <div className="kecil-teks redup">
                        {guruAsuh.has(m.id) ? `Guru asuh: ${namaGuru(guruAsuh.get(m.id))} · ` : ""}
                        {r.length ? `${r.length} catatan · terakhir ${tanggalPanjang(r[0].tanggal)}` : "Belum ada catatan"}
                        {r.some((x) => x.jenis === "kunjungan_rumah") ? " · sudah dikunjungi" : ""}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {mBuka && !form && (
        <Lembar judul={mBuka.nama} tutup={() => setBuka(null)} lebar
          kaki={bolehTambah(mBuka) ? <button className="tombol utama penuh" onClick={() => setForm({ siswa_id: mBuka.id, jenis: "pertemuan", tanggal: hariIni() })}><Plus size={20} /> Tambah catatan pembinaan</button> : undefined}>
          <div className="kartu" style={{ background: "var(--latar)", gap: 4 }}>
            <div className="kecil-teks">{mBuka.rombel ? `Kelas ${mBuka.rombel.nama}` : "Belum masuk kelas"}{guruAsuh.has(mBuka.id) ? ` · Guru asuh: ${namaGuru(guruAsuh.get(mBuka.id))}` : ""}</div>
            <div className="kecil-teks">Ayah: {mBuka.nama_ayah || "-"} · Ibu: {mBuka.nama_ibu || "-"}{mBuka.nama_wali ? ` · Wali: ${mBuka.nama_wali}` : ""}</div>
            <div className="kecil-teks">Telepon orang tua: {mBuka.telp_ortu || mBuka.telp_wali || "-"}</div>
            <div className="kecil-teks">Alamat: {[mBuka.alamat, mBuka.dusun, mBuka.desa].filter(Boolean).join(", ") || "-"}</div>
          </div>
          {(perMurid.get(mBuka.id) ?? []).length === 0 ? <p className="redup">Belum ada catatan pembinaan.</p> : (perMurid.get(mBuka.id) ?? []).map((p) => (
            <div key={p.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <span className={"lencana " + (p.jenis === "kunjungan_rumah" ? "oranye" : p.jenis === "komunikasi_ortu" ? "hijau" : "biru")}>{LABEL_PEMBINAAN[p.jenis]}</span>
                <span className="kecil-teks redup">{tanggalPanjang(p.tanggal, true)} · {namaGuru(p.guru_id)}</span>
              </div>
              <strong>{p.topik}</strong>
              {p.bertemu_dengan && <div className="kecil-teks">Bertemu dengan: {p.bertemu_dengan}</div>}
              {p.uraian && <p style={{ whiteSpace: "pre-wrap" }}>{p.uraian}</p>}
              {p.tindak_lanjut && <div className="kecil-teks"><strong>Tindak lanjut:</strong> {p.tindak_lanjut}</div>}
              {p.foto_path && <Foto path={p.foto_path} />}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="tombol kedua kecil" onClick={() => bagikan(p, true)}><MessageCircle size={16} /> Kirim ke orang tua</button>
                <button className="tombol kedua kecil" onClick={() => bagikan(p, false)}><MessageCircle size={16} /> Bagikan WA</button>
                {(p.guru_id === profil?.id || isPimpinan) && <button className="tombol kedua kecil" onClick={() => setForm(p)}>Ubah</button>}
              </div>
            </div>
          ))}
        </Lembar>
      )}

      {form && (
        <Lembar judul={form.id ? "Ubah catatan pembinaan" : "Catatan pembinaan"} tutup={() => setForm(null)}
          kaki={<>
            {form.id && form.guru_id === profil?.id && <button className="tombol bahaya" onClick={() => hapus(form)}>Hapus</button>}
            <button className="tombol kedua" onClick={() => setForm(null)}>Batal</button>
            <button className="tombol utama" onClick={simpan} disabled={unggah}>Simpan</button>
          </>}>
          <p><strong>{murid.find((m) => m.id === form.siswa_id)?.nama}</strong></p>
          <div className="isian"><span>Jenis kegiatan</span>
            <div className="pilih-chip">
              {(Object.keys(LABEL_PEMBINAAN) as JenisPembinaan[]).map((k) => (
                <button key={k} type="button" className={"chip" + (form.jenis === k ? " terpilih" : "")} onClick={() => setForm({ ...form, jenis: k })}>{LABEL_PEMBINAAN[k]}</button>
              ))}
            </div>
          </div>
          <Isian label="Tanggal" type="date" value={form.tanggal ?? ""} max={hariIni()} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
          <Isian label="Topik" value={form.topik ?? ""} onChange={(e) => setForm({ ...form, topik: e.target.value })}
            placeholder={form.jenis === "kunjungan_rumah" ? "mis. Silaturahmi awal semester, murid sering tidak hadir" : "mis. Motivasi belajar membaca"} />
          {(form.jenis === "kunjungan_rumah" || form.jenis === "komunikasi_ortu") && (
            <Isian label="Bertemu / berbicara dengan" value={form.bertemu_dengan ?? ""} onChange={(e) => setForm({ ...form, bertemu_dengan: e.target.value })} placeholder="mis. Ibu kandung, nenek" />
          )}
          <label className="isian"><span>Hasil / uraian</span>
            <textarea rows={4} value={form.uraian ?? ""} onChange={(e) => setForm({ ...form, uraian: e.target.value })} placeholder="Apa yang dibicarakan dan diketahui." /></label>
          <label className="isian"><span>Tindak lanjut</span>
            <textarea rows={2} value={form.tindak_lanjut ?? ""} onChange={(e) => setForm({ ...form, tindak_lanjut: e.target.value })} /></label>
          <div className="isian">
            <span>Foto kegiatan (boleh kosong)</span>
            {form.foto_path && <Foto path={form.foto_path} />}
            <label className="tombol kedua" style={{ cursor: "pointer" }}>
              <Camera size={20} /> {unggah ? "Mengunggah…" : form.foto_path ? "Ganti foto" : "Ambil / pilih foto"}
              <input type="file" accept="image/*" hidden disabled={unggah} onChange={(e) => pilihFoto(e.target.files?.[0])} />
            </label>
          </div>
        </Lembar>
      )}
    </>
  );
}

/** Pimpinan menetapkan guru asuh: pilih guru, centang muridnya. */
function AturGuruAsuh({ murid, asuh }: { murid: MuridTerlihat[]; asuh: SiswaAsuh[] }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const guru = usePengguna();
  const { tahunAjaran } = usePeriodeAktif();
  const [gid, setGid] = useState("");
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [proses, setProses] = useState(false);
  const pemilik = new Map(asuh.map((a) => [a.siswa_id, a.guru_id]));
  const daftarGuru = (guru.data ?? []).filter((g) => g.aktif)
    .sort((a, b) => Number(b.izin.includes("guru_asuh")) - Number(a.izin.includes("guru_asuh")) || a.nama.localeCompare(b.nama));
  useEffect(() => { setPilih(new Set(asuh.filter((a) => a.guru_id === gid).map((a) => a.siswa_id))); }, [gid, asuh]);

  const kelompok = useMemo(() => {
    const k = new Map<string, MuridTerlihat[]>();
    for (const m of murid) {
      const n = m.rombel ? `Kelas ${m.rombel.nama}` : "Belum masuk kelas";
      k.set(n, [...(k.get(n) ?? []), m]);
    }
    return [...k.entries()];
  }, [murid]);
  const jumlah = (id: string) => asuh.filter((a) => a.guru_id === id).length;

  async function simpan() {
    if (!gid || !tahunAjaran) return;
    setProses(true);
    const lama = new Set(asuh.filter((a) => a.guru_id === gid).map((a) => a.siswa_id));
    const tambah = [...pilih].filter((id) => !lama.has(id));
    const lepas = [...lama].filter((id) => !pilih.has(id));
    let galat = null;
    if (tambah.length) {
      const { error } = await supabase.from("siswa_asuh").upsert(
        tambah.map((siswa_id) => ({ siswa_id, guru_id: gid, tahun_ajaran_id: tahunAjaran.id })), { onConflict: "siswa_id,tahun_ajaran_id" });
      galat = error;
    }
    if (!galat && lepas.length) {
      const { error } = await supabase.from("siswa_asuh").delete().eq("guru_id", gid).eq("tahun_ajaran_id", tahunAjaran.id).in("siswa_id", lepas);
      galat = error;
    }
    setProses(false);
    if (galat) return kabar(pesanGalat(galat), "salah");
    qc.invalidateQueries({ queryKey: ["siswa_asuh"] });
    kabar(`Murid asuhan ${daftarGuru.find((g) => g.id === gid)?.nama ?? ""} tersimpan (${pilih.size} murid)`);
  }

  return (
    <>
      <Pesan>Pilih guru, lalu centang murid asuhannya untuk tahun pelajaran {tahunAjaran?.nama}. Satu murid hanya memiliki satu guru asuh; mencentang murid milik guru lain akan memindahkannya.</Pesan>
      <Pilihan label="Guru asuh" nilai={gid} ubah={setGid} kosong="— Pilih guru —"
        pilihan={daftarGuru.map((g) => ({ nilai: g.id, label: `${g.nama}${g.izin.includes("guru_asuh") ? " ★" : ""} (${jumlah(g.id)} murid)` }))} />
      {gid && (
        <>
          {kelompok.map(([nama, ms]) => (
            <div key={nama} className="kartu" style={{ gap: 2 }}>
              <h2 style={{ fontSize: 17 }}>{nama}</h2>
              {ms.map((m) => {
                const lain = pemilik.has(m.id) && pemilik.get(m.id) !== gid;
                return (
                  <label key={m.id} className="saklar" style={{ minHeight: 44 }}>
                    <input type="checkbox" checked={pilih.has(m.id)}
                      onChange={(e) => setPilih((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })} />
                    <span>{m.nama}{lain && <span className="kecil-teks redup"> · kini: {guru.data?.find((g) => g.id === pemilik.get(m.id))?.nama}</span>}</span>
                  </label>
                );
              })}
            </div>
          ))}
          <button className="tombol utama penuh" onClick={simpan} disabled={proses}><Save size={20} /> {proses ? "Menyimpan…" : `Simpan (${pilih.size} murid)`}</button>
        </>
      )}
      {!gid && asuh.length > 0 && (
        <div className="kartu" style={{ gap: 4 }}>
          <h2 style={{ fontSize: 17, display: "flex", gap: 8, alignItems: "center" }}><UserCheck size={20} /> Ringkasan</h2>
          {daftarGuru.filter((g) => jumlah(g.id) > 0).map((g) => (
            <div key={g.id} style={{ display: "flex", justifyContent: "space-between" }}><span>{g.nama}</span><strong>{jumlah(g.id)} murid</strong></div>
          ))}
          <div className="kecil-teks redup">{murid.length - asuh.length} murid belum memiliki guru asuh.</div>
        </div>
      )}
    </>
  );
}
