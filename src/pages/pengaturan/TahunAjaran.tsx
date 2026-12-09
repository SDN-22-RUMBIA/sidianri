import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { useHariLibur, useSemester, useTahunAjaran } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { tanggalPanjang } from "../../lib/format";
import type { Semester, TahunAjaran } from "../../lib/types";
import { Isian, KepalaHalaman, Lembar, Memuat, Pesan, useToast } from "../../components/ui";

function FormSemester({ smt, ta, tutup }: { smt: Semester; ta: TahunAjaran; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [d, setD] = useState(smt);
  const [proses, setProses] = useState(false);
  const tgl = (k: keyof Semester) => ({
    type: "date",
    value: (d[k] as string) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value || null }),
  });
  async function simpan() {
    setProses(true);
    const { error } = await supabase.from("semester").update({
      tanggal_mulai: d.tanggal_mulai, tanggal_selesai: d.tanggal_selesai, tanggal_rapor: d.tanggal_rapor,
      batas_input: d.batas_input, kunci_otomatis: d.kunci_otomatis,
    }).eq("id", d.id);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["semester"] });
    kabar("Tanggal semester tersimpan");
    tutup();
  }
  return (
    <Lembar judul={`Semester ${smt.nomor} · ${ta.nama}`} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol utama" onClick={simpan} disabled={proses}>Simpan</button></>}>
      <div className="kisi-isian dua">
        <Isian label="Tanggal mulai" {...tgl("tanggal_mulai")} />
        <Isian label="Tanggal selesai" {...tgl("tanggal_selesai")} />
        <Isian label="Tanggal rapor" {...tgl("tanggal_rapor")} bantuan="Tercetak di bawah tanda tangan rapor" />
        <Isian label="Batas input nilai" {...tgl("batas_input")} />
        <Isian label="Kunci otomatis" {...tgl("kunci_otomatis")} bantuan="Setelah tanggal ini data semester terkunci" />
      </div>
    </Lembar>
  );
}

function HariLibur() {
  const libur = useHariLibur();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [tgl, setTgl] = useState("");
  const [sampai, setSampai] = useState("");
  const [ket, setKet] = useState("");
  async function tambah() {
    if (!tgl || !ket.trim()) return kabar("Isi tanggal dan keterangan", "salah");
    const baris: { tanggal: string; keterangan: string }[] = [];
    const akhir = sampai && sampai >= tgl ? sampai : tgl;
    for (let d = new Date(tgl + "T00:00:00"); ; d.setDate(d.getDate() + 1)) {
      const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (t > akhir || baris.length > 60) break;
      baris.push({ tanggal: t, keterangan: ket.trim() });
    }
    const { error } = await supabase.from("hari_libur").upsert(baris, { onConflict: "tanggal" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["hari_libur"] });
    setTgl(""); setSampai(""); setKet("");
    kabar(`${baris.length} hari libur ditambahkan`);
  }
  async function hapus(id: string) {
    const { error } = await supabase.from("hari_libur").delete().eq("id", id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["hari_libur"] });
  }
  const mendatang = (libur.data ?? []).filter((l) => l.tanggal >= new Date().toISOString().slice(0, 7) + "-01");
  return (
    <div className="kartu">
      <h2>Hari libur dan hari tidak efektif</h2>
      <p className="redup kecil-teks">Hari Minggu otomatis libur. Tanggal di sini tidak dihitung sebagai hari absensi.</p>
      <div className="kisi-isian tiga">
        <Isian label="Dari tanggal" type="date" value={tgl} onChange={(e) => setTgl(e.target.value)} />
        <Isian label="Sampai (opsional)" type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} />
        <Isian label="Keterangan" value={ket} onChange={(e) => setKet(e.target.value)} placeholder="mis. Libur semester" />
      </div>
      <button className="tombol kedua" onClick={tambah}><CalendarPlus size={20} /> Tambah hari libur</button>
      {mendatang.length > 0 && (
        <div className="daftar-menu">
          {mendatang.map((l) => (
            <div key={l.id} className="baris-orang" style={{ cursor: "default", minHeight: 52 }}>
              <span className="teks"><div className="tebal">{tanggalPanjang(l.tanggal, true)}</div><div className="ket">{l.keterangan}</div></span>
              <button className="tombol-ikon" style={{ background: "#fdecec", color: "var(--merah)" }} aria-label={`Hapus libur ${l.tanggal}`} onClick={() => hapus(l.id)}><Trash2 size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TahunAjaranHal() {
  const ta = useTahunAjaran();
  const smt = useSemester();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const [ubah, setUbah] = useState<{ s: Semester; t: TahunAjaran } | null>(null);
  const [baru, setBaru] = useState(false);
  const [namaBaru, setNamaBaru] = useState("");

  if (ta.isLoading || smt.isLoading) return <><KepalaHalaman judul="Tahun ajaran" /><Memuat /></>;

  async function aktifkan(s: Semester, t: TahunAjaran) {
    const ok = await tanya({
      judul: "Jadikan semester aktif?",
      isi: `Semester ${s.nomor} tahun ajaran ${t.nama} akan menjadi semester untuk semua input guru. Semester lain menjadi arsip.`,
      ya: "Jadikan aktif",
    });
    if (!ok) return;
    try {
      let r = await supabase.from("semester").update({ aktif: false }).eq("aktif", true);
      if (r.error) throw r.error;
      r = await supabase.from("tahun_ajaran").update({ aktif: false }).eq("aktif", true);
      if (r.error) throw r.error;
      r = await supabase.from("tahun_ajaran").update({ aktif: true }).eq("id", t.id);
      if (r.error) throw r.error;
      r = await supabase.from("semester").update({ aktif: true }).eq("id", s.id);
      if (r.error) throw r.error;
      kabar(`Semester ${s.nomor} ${t.nama} aktif`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    }
    qc.invalidateQueries({ queryKey: ["semester"] });
    qc.invalidateQueries({ queryKey: ["tahun_ajaran"] });
  }

  async function tambah() {
    const n = namaBaru.trim();
    const m = n.match(/^(\d{4})\/(\d{4})$/);
    if (!m || Number(m[2]) !== Number(m[1]) + 1) return kabar("Tulis seperti 2027/2028", "salah");
    const { data, error } = await supabase.from("tahun_ajaran").insert({ nama: n }).select().single();
    if (error) return kabar(pesanGalat(error), "salah");
    const r = await supabase.from("semester").insert([{ tahun_ajaran_id: data.id, nomor: 1 }, { tahun_ajaran_id: data.id, nomor: 2 }]);
    if (r.error) return kabar(pesanGalat(r.error), "salah");
    qc.invalidateQueries({ queryKey: ["semester"] });
    qc.invalidateQueries({ queryKey: ["tahun_ajaran"] });
    setBaru(false);
    setNamaBaru("");
    kabar(`Tahun ajaran ${n} ditambahkan`);
  }

  return (
    <>
      <KepalaHalaman judul="Tahun ajaran" sub="Hanya satu semester aktif untuk input" />
      <main className="isi">
        <button className="tombol kedua" onClick={() => setBaru(true)}><CalendarPlus size={20} /> Tambah tahun ajaran</button>
        {(ta.data ?? []).map((t) => (
          <div key={t.id} className="kartu">
            <div className="kartu-judul">
              <h2>{t.nama}</h2>
              {t.aktif && <span className="lencana hijau">Tahun berjalan</span>}
            </div>
            {(smt.data ?? []).filter((s) => s.tahun_ajaran_id === t.id).map((s) => (
              <div key={s.id} style={{ border: "2px solid " + (s.aktif ? "var(--hijau)" : "var(--garis)"), borderRadius: 16, padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="kartu-judul">
                  <strong style={{ fontSize: 17 }}>Semester {s.nomor} ({s.nomor === 1 ? "Ganjil" : "Genap"})</strong>
                  {s.aktif ? <span className="lencana hijau"><CheckCircle2 size={14} /> Aktif</span> : <span className="lencana abu">Arsip</span>}
                </div>
                <div className="kecil-teks redup">
                  {tanggalPanjang(s.tanggal_mulai)} – {tanggalPanjang(s.tanggal_selesai)} · Rapor: {tanggalPanjang(s.tanggal_rapor)}
                </div>
                {!s.tanggal_mulai && <Pesan jenis="peringatan">Tanggal belum diisi. Lihat kalender pendidikan.</Pesan>}
                <div className="baris-tombol">
                  <button className="tombol kedua kecil" onClick={() => setUbah({ s, t })}><Pencil size={18} /> Atur tanggal</button>
                  {!s.aktif && <button className="tombol utama kecil" onClick={() => aktifkan(s, t)}>Jadikan aktif</button>}
                </div>
              </div>
            ))}
          </div>
        ))}
        <HariLibur />
      </main>
      {ubah && <FormSemester smt={ubah.s} ta={ubah.t} tutup={() => setUbah(null)} />}
      {baru && (
        <Lembar judul="Tahun ajaran baru" tutup={() => setBaru(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBaru(false)}>Batal</button><button className="tombol utama" onClick={tambah}>Tambah</button></>}>
          <Isian label="Nama tahun ajaran" placeholder="2027/2028" value={namaBaru} onChange={(e) => setNamaBaru(e.target.value)} bantuan="Semester 1 dan 2 dibuat otomatis" />
        </Lembar>
      )}
    </>
  );
}
