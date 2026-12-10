import { JENIS_SURAT } from "../../lib/surat";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Bold, CalendarCheck2, CalendarX2, Check, Download, ImagePlus, Link2, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { Link } from "react-router-dom";
import { hariAktif, NAMA_HARI_PEKAN } from "../../lib/tanggal";
import { useSekolah } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { perkecilGambar, unggahDrive, useGambar } from "../../lib/gambar";
import { Kop } from "../../components/Kop";
import { rapikan } from "../../lib/format";
import type { BarisKop, Sekolah } from "../../lib/types";
import { Isian, KepalaHalaman, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";

function PilihLogo({ label, nilai, ubah }: { label: string; nilai: string | null; ubah: (p: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const { kabar } = useToast();
  const [proses, setProses] = useState(false);
  const [tautan, setTautan] = useState(nilai && /^https?:/.test(nilai) ? nilai : "");
  const url = useGambar(nilai);

  async function pilih(f?: File) {
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) return kabar("Ukuran gambar maksimal 3 MB", "salah");
    setProses(true);
    try {
      ubah(await unggahDrive(await perkecilGambar(f, 600), "logo"));
      kabar("Logo tersimpan di Google Drive sekolah");
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div className="isian">
      <span>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ width: 88, height: 88, borderRadius: 16, border: "2px dashed var(--garis)", background: "var(--kartu)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flex: "none" }}>
          {url ? <img src={url} alt={label} style={{ maxWidth: "100%", maxHeight: "100%" }} /> : <ImagePlus color="var(--teks-2)" />}
        </div>
        <div className="baris-tombol">
          <button type="button" className="tombol kedua kecil" onClick={() => ref.current?.click()} disabled={proses}>
            <ImagePlus size={18} /> {proses ? "Mengunggah…" : "Unggah"}
          </button>
          {nilai && <button type="button" className="tombol bahaya kecil" onClick={() => { ubah(null); setTautan(""); }}><Trash2 size={18} /> Hapus</button>}
        </div>
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => pilih(e.target.files?.[0])} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input placeholder="atau tempel tautan gambar (https://…)" value={tautan} onChange={(e) => setTautan(e.target.value)} style={{ flex: 1 }} />
        <button type="button" className="tombol kedua kecil" disabled={!/^https?:\/\//.test(tautan)} onClick={() => ubah(tautan.trim())}><Link2 size={18} /> Pakai</button>
      </div>
      <small>Tautan Google Drive boleh, asalkan berkasnya dibagikan "siapa saja yang memiliki link".</small>
    </div>
  );
}

function EditorKop({ kop, ubah }: { kop: BarisKop[]; ubah: (k: BarisKop[]) => void }) {
  const set = (i: number, b: Partial<BarisKop>) => ubah(kop.map((x, j) => (j === i ? { ...x, ...b } : x)));
  const geser = (i: number, arah: -1 | 1) => {
    const k = [...kop];
    [k[i], k[i + arah]] = [k[i + arah], k[i]];
    ubah(k);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {kop.map((b, i) => (
        <div key={i} style={{ border: "2px solid var(--garis)", borderRadius: 14, padding: 10, display: "flex", flexDirection: "column", gap: 8, background: "var(--kartu)" }}>
          <input value={b.teks} onChange={(e) => set(i, { teks: e.target.value })} aria-label={`Teks baris ${i + 1}`}
            style={{ minHeight: 48, padding: "8px 12px", borderRadius: 10, border: "2px solid var(--garis)", fontSize: 17, width: "100%" }} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label className="kecil-teks tebal" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              Ukuran
              <select value={b.ukuran} onChange={(e) => set(i, { ukuran: Number(e.target.value) })}
                style={{ minHeight: 44, borderRadius: 10, border: "2px solid var(--garis)", padding: "0 8px", fontSize: 16 }}>
                {[9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24].map((n) => <option key={n} value={n}>{n} pt</option>)}
              </select>
            </label>
            <button type="button" className={"chip" + (b.tebal ? " terpilih" : "")} onClick={() => set(i, { tebal: !b.tebal })}><Bold size={16} /> Tebal</button>
            <span style={{ flex: 1 }} />
            <button type="button" className="tombol-ikon" style={{ width: 44, height: 44 }} disabled={i === 0} onClick={() => geser(i, -1)} aria-label="Naikkan baris"><ArrowUp size={18} /></button>
            <button type="button" className="tombol-ikon" style={{ width: 44, height: 44 }} disabled={i === kop.length - 1} onClick={() => geser(i, 1)} aria-label="Turunkan baris"><ArrowDown size={18} /></button>
            <button type="button" className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} onClick={() => ubah(kop.filter((_, j) => j !== i))} aria-label="Hapus baris"><Trash2 size={18} /></button>
          </div>
        </div>
      ))}
      <button type="button" className="tombol kedua" onClick={() => ubah([...kop, { teks: "", ukuran: 12, tebal: false }])}><Plus size={20} /> Tambah baris kop</button>
    </div>
  );
}

export default function SekolahHal() {
  const q = useSekolah();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [d, setD] = useState<Sekolah | null>(null);
  const [proses, setProses] = useState(false);
  const fileSetelan = useRef<HTMLInputElement>(null);
  useEffect(() => { if (q.data) setD(q.data); }, [q.data]);
  useEffect(() => { if (q.data && window.location.hash) window.setTimeout(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start", behavior: "smooth" }), 150); }, [q.data]);

  if (!d) return <><KepalaHalaman judul="Profil sekolah" /><Memuat /></>;
  const set = <K extends keyof Sekolah>(k: K, v: Sekolah[K]) => setD({ ...d, [k]: v });
  const teks = (k: keyof Sekolah) => ({ value: (d[k] as string) ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value as never) });

  async function sesuaikanRombel() {
    const g = q.data?.gaya_kelas ?? "romawi";
    const { data: ta } = await supabase.from("tahun_ajaran").select("id").eq("aktif", true).maybeSingle();
    if (!ta) return kabar("Tahun ajaran aktif belum ada", "salah");
    const { data: rb, error } = await supabase.from("rombel").select("id, nama, tingkat").eq("tahun_ajaran_id", ta.id);
    if (error) return kabar(pesanGalat(error), "salah");
    const ROM = ["", "I", "II", "III", "IV", "V", "VI"];
    let n = 0;
    for (const r of rb ?? []) {
      const sisa = r.nama.replace(/^([IVX]+|\d+)\s*/, "");
      const baru = `${g === "angka" ? r.tingkat : ROM[r.tingkat] ?? r.tingkat}${sisa ? " " + sisa : ""}`;
      if (baru === r.nama) continue;
      const u = await supabase.from("rombel").update({ nama: baru }).eq("id", r.id);
      if (u.error) return kabar(pesanGalat(u.error), "salah");
      n++;
    }
    qc.invalidateQueries({ queryKey: ["rombel"] });
    kabar(n ? `${n} nama rombel disesuaikan` : "Nama rombel sudah sesuai (simpan setelan dulu bila baru diganti)");
  }

  function unduhSetelan() {
    const lokal: Record<string, string> = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith("sidianri-watermark")) lokal[k] = localStorage.getItem(k) ?? ""; } } catch { /* abaikan */ }
    const { id: _id, ...isi } = d as Sekolah;
    const blob = new Blob([JSON.stringify({ jenis: "setelan-sidianri", versi: 1, dibuat: new Date().toISOString(), sekolah: isi, perangkat: lokal }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Setelan SIDIANRI ${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function pakaiSetelan(f?: File) {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j?.jenis !== "setelan-sidianri" || typeof j.sekolah !== "object") throw new Error("Bukan file setelan SIDIANRI");
      const izin = new Set(Object.keys(d as Sekolah));
      const ambilan = Object.fromEntries(Object.entries(j.sekolah).filter(([k]) => izin.has(k) && k !== "id"));
      setD({ ...(d as Sekolah), ...ambilan });
      for (const [k, v] of Object.entries(j.perangkat ?? {})) if (k.startsWith("sidianri-watermark") && typeof v === "string") try { localStorage.setItem(k, v); } catch { /* abaikan */ }
      kabar("Setelan dimuat. Periksa, lalu tekan Simpan data sekolah.");
    } catch (e) {
      kabar(e instanceof Error ? e.message : "File tidak terbaca", "salah");
    }
  }

  async function simpan() {
    setProses(true);
    const { id: _id, ...isi } = rapikan(d as unknown as Record<string, unknown>);
    const { error } = await supabase.from("sekolah").update(isi).eq("id", 1);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["sekolah"] });
    kabar("Data sekolah tersimpan");
  }

  return (
    <>
      <KepalaHalaman judul="Profil sekolah" sub="Dipakai di kop surat dan rapor" />
      <main className="isi">
        <div className="kartu">
          <h2>Identitas sekolah</h2>
          <div className="kisi-isian dua">
            <Isian label="Nama sekolah" {...teks("nama")} />
            <Isian label="NPSN" inputMode="numeric" {...teks("npsn")} />
            <Isian label="NSS" {...teks("nss")} />
            <Isian label="Akreditasi" {...teks("akreditasi")} />
            <Isian label="Alamat (jalan)" {...teks("alamat")} />
            <Isian label="Desa/kelurahan" {...teks("desa")} />
            <Isian label="Kecamatan" {...teks("kecamatan")} />
            <Isian label="Kabupaten" {...teks("kabupaten")} />
            <Isian label="Provinsi" {...teks("provinsi")} />
            <Isian label="Kode pos" inputMode="numeric" {...teks("kode_pos")} />
            <Isian label="Telepon" inputMode="tel" {...teks("telepon")} />
            <Isian label="Email" type="email" {...teks("email")} />
            <Isian label="Situs web" {...teks("website")} />
          </div>
        </div>

        <div className="kartu">
          <h2>Kepala sekolah</h2>
          <Pesan>Nama dan NIP ini disalin ke setiap rapor saat rapor disetujui. Mengganti kepala sekolah nanti tidak mengubah rapor lama.</Pesan>
          <div className="kisi-isian dua">
            <Isian label="Nama lengkap dan gelar" {...teks("kepala_nama")} />
            <Isian label="NIP" inputMode="numeric" {...teks("kepala_nip")} />
          </div>
        </div>

        <div className="kartu">
          <h2>Kop dan logo</h2>
          <div className="kisi-isian dua">
            <PilihLogo label="Logo kiri (Pemkab Jeneponto)" nilai={d.logo_pemda_path} ubah={(p) => set("logo_pemda_path", p)} />
            <PilihLogo label="Logo kanan (sekolah)" nilai={d.logo_path} ubah={(p) => set("logo_path", p)} />
          </div>
          <div className="isian"><span>Tanda tangan dan stempel kepala sekolah (opsional)</span>
            <small>Unggah gambar PNG berlatar transparan (pindai lalu hapus latar). Gambar hanya ikut tercetak bila kepala sekolah menyalakan "Tanda tangan digital" di menu Pantauan; saat ini: <strong>{d.ttd_digital ? "menyala" : "mati"}</strong>.</small>
          </div>
          <div className="kisi-isian dua">
            <PilihLogo label="Gambar tanda tangan kepala sekolah" nilai={d.ttd_kepsek_path ?? null} ubah={(p) => set("ttd_kepsek_path", p)} />
            <PilihLogo label="Gambar stempel sekolah" nilai={d.stempel_path ?? null} ubah={(p) => set("stempel_path", p)} />
          </div>
          <div className="isian"><span>Baris teks kop</span></div>
          <EditorKop kop={d.kop ?? []} ubah={(k) => set("kop", k)} />
          <Pilihan label="Garis di bawah kop" nilai={d.kop_garis} ubah={(v) => set("kop_garis", v as Sekolah["kop_garis"])}
            pilihan={[{ nilai: "ganda", label: "Garis ganda (tebal + tipis)" }, { nilai: "tunggal", label: "Garis tunggal" }, { nilai: "tanpa", label: "Tanpa garis" }]} />
          <div className="isian"><span>Pratinjau</span></div>
          <div style={{ background: "var(--kartu)", border: "1px solid var(--garis)", borderRadius: 12, padding: 16, overflowX: "auto" }}>
            <div style={{ minWidth: 560 }}><Kop sekolah={d} /></div>
          </div>
        </div>

        <div className="kartu" id="hari-efektif">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}><CalendarCheck2 size={22} /> Hari efektif</h2>
          <div className="isian">
            <span>Hari aktif belajar setiap pekan</span>
            <div className="pilih-chip">
              {NAMA_HARI_PEKAN.map((nama, i) => {
                const n = i + 1;
                const aktif = hariAktif(d).includes(n);
                return (
                  <button key={n} type="button" className={"chip" + (aktif ? " terpilih" : "")} onClick={() => {
                    const baru = aktif ? hariAktif(d).filter((x) => x !== n) : [...hariAktif(d), n].sort();
                    if (!baru.length) return;
                    setD({ ...d, hari_aktif: baru, hari_sekolah: baru.includes(6) ? 6 : 5 });
                  }}>{aktif ? <Check size={16} /> : <X size={16} />} {nama}</button>
                );
              })}
            </div>
          </div>
          <Link to="/kalender" className="tombol kedua" style={{ alignSelf: "flex-start" }}><CalendarX2 size={20} /> Atur hari libur & tidak efektif di Kalender</Link>
        </div>

        <div className="kartu">
          <h2>Kertas cetak</h2>
          <div className="kisi-isian dua">
            <Pilihan label="Ukuran kertas" nilai={d.kertas} ubah={(v) => set("kertas", v as "A4" | "F4")}
              pilihan={[{ nilai: "F4", label: "F4 (21,5 × 33 cm)" }, { nilai: "A4", label: "A4 (21 × 29,7 cm)" }]} />
            <Pilihan label="Tulisan tingkat kelas" nilai={d.gaya_kelas ?? "romawi"} ubah={(v) => set("gaya_kelas", v as "romawi" | "angka")}
              pilihan={[{ nilai: "romawi", label: "Romawi (Kelas V)" }, { nilai: "angka", label: "Angka (Kelas 5)" }]} />
          </div>
          {(d.gaya_kelas ?? "romawi") !== (q.data?.gaya_kelas ?? "romawi") && (
            <Pesan>Setelah disimpan, nama rombel tahun ini bisa disesuaikan sekalian (mis. “V A” menjadi “5 A”) dengan tombol di bawah.</Pesan>
          )}
          <button className="tombol tipis" style={{ alignSelf: "flex-start", whiteSpace: "normal", textAlign: "left" }} onClick={sesuaikanRombel}>Sesuaikan nama rombel tahun ini dengan tulisan tingkat</button>
          <div className="isian">
            <span>Margin kertas (mm)</span>
            <label className="saklar"><input type="checkbox" checked={!d.margin} onChange={(e) => set("margin", e.target.checked ? null : { atas: d.margin_mm, bawah: d.margin_mm, kiri: d.margin_mm, kanan: d.margin_mm })} />Sama untuk semua sisi</label>
          </div>
          {!d.margin ? (
            <Isian label="Margin semua sisi (mm)" type="number" min={5} max={50} value={d.margin_mm}
              onChange={(e) => set("margin_mm", Number(e.target.value))} />
          ) : (
            <div className="kisi-isian dua">
              {(["atas", "bawah", "kiri", "kanan"] as const).map((k) => (
                <Isian key={k} label={`Margin ${k} (mm)`} type="number" min={5} max={50} value={d.margin![k]}
                  onChange={(e) => set("margin", { ...d.margin!, [k]: Math.max(5, Math.min(50, Number(e.target.value) || 5)) })} />
              ))}
            </div>
          )}
        </div>

        <div className="kartu">
          <h2>Persetujuan rapor dan kunci semester</h2>
          <label className="saklar"><input type="checkbox" checked={d.persetujuan_lisan !== false} onChange={(e) => set("persetujuan_lisan", e.target.checked)} />
            Wali kelas boleh memakai “sudah disetujui secara lisan” (pakta integritas)</label>
          <Isian label="Lama izin buka kunci paling lama (hari)" type="number" min={1} max={14} value={d.izin_buka_maks ?? 7}
            onChange={(e) => set("izin_buka_maks", Math.max(1, Math.min(14, Number(e.target.value) || 1)))} />
        </div>

        <div className="kartu">
          <h2>File setelan</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="tombol kedua" onClick={unduhSetelan}><Download size={20} /> Unduh file setelan</button>
            <button className="tombol kedua" onClick={() => fileSetelan.current?.click()}><Upload size={20} /> Pakai file setelan</button>
            <input ref={fileSetelan} type="file" accept=".json,application/json" hidden onChange={(e) => { pakaiSetelan(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>

        <div className="kartu">
          <h2>Modul</h2>
          {([["p5", "Rapor P5 (projek profil pelajar Pancasila)"], ["sertifikat", "Prestasi dan sertifikat"], ["rapor_pendidikan", "Rapor Pendidikan sekolah"], ["surat", "Persuratan"]] as const).map(([k, l]) => (
            <label key={k} className="saklar">
              <input type="checkbox" checked={d.modul?.[k] !== false} onChange={(e) => set("modul", { ...(d.modul ?? {}), [k]: e.target.checked })} />{l}
            </label>
          ))}
        </div>

        <div className="kartu">
          <h2>Nomor sertifikat / piagam</h2>
          <Isian label="Format nomor" {...teks("format_nomor_sertifikat")}
            bantuan="{no} = nomor urut per tahun (001, 002, …), {bln} = bulan romawi, {thn} = tahun. Contoh: {no}/421.2/SDN.22/{bln}/{thn}" />
          <p className="kecil-teks redup">
            Contoh hasil: <strong>{(d.format_nomor_sertifikat || "{no}").replace("{no}", "001").replace("{bln}", "XII").replace("{thn}", "2026")}</strong>.
            Sertifikat yang sudah terbit tidak ikut berubah.
          </p>
        </div>

        <div className="kartu">
          <h2>Nomor surat</h2>
          <Isian label="Format nomor surat" {...teks("format_nomor_surat")}
            bantuan="{kode} = kode klasifikasi per jenis surat, {no} = nomor urut per tahun (001, 002, …), {bln} = bulan romawi, {thn} = tahun." />
          <div className="kisi-isian tiga">
            {JENIS_SURAT.map((j) => (
              <Isian key={j.k} label={`Kode · ${j.label}`} value={d.kode_surat?.[j.k] ?? "421.2"}
                onChange={(e) => set("kode_surat", { ...(d.kode_surat ?? {}), [j.k]: e.target.value })} />
            ))}
          </div>
          <p className="kecil-teks redup">
            Contoh hasil: <strong>{(d.format_nomor_surat || "{no}").replace("{kode}", d.kode_surat?.aktif ?? "421.2").replace("{no}", "001").replace("{bln}", "XII").replace("{thn}", "2026")}</strong>.
            Kode 421.2 = klasifikasi arsip urusan Sekolah Dasar; sesuaikan dengan pedoman tata naskah dinas dari Dinas Pendidikan bila berbeda. Surat yang sudah terbit tidak ikut berubah.
          </p>
        </div>

        <button className="tombol utama penuh" onClick={simpan} disabled={proses}><Save size={20} /> {proses ? "Menyimpan…" : "Simpan data sekolah"}</button>
      </main>
    </>
  );
}
