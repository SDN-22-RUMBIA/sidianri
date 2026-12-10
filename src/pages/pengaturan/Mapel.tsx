import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookMarked, Plus, Save, Trash2, X } from "lucide-react";
import { useMapel } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import type { Mapel } from "../../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pilihan, useToast } from "../../components/ui";

const LABEL_KELOMPOK = { umum: "Umum", muatan_lokal: "Muatan lokal", pilihan: "Pilihan" };

function FormMapel({ m, urutanBaru, tutup }: { m?: Mapel; urutanBaru: number; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const [d, setD] = useState<Partial<Mapel>>(m ?? { nama: "", kode: "", singkatan: "", kelompok: "umum", kktp: 70, tingkat: [1, 2, 3, 4, 5, 6], aktif: true, urutan: urutanBaru });

  async function simpan() {
    if (!d.nama?.trim()) return kabar("Nama mapel wajib diisi", "salah");
    if (!d.tingkat?.length) return kabar("Pilih minimal satu tingkat kelas", "salah");
    const isi = { nama: d.nama.trim(), kode: d.kode?.trim() || null, singkatan: d.singkatan?.trim() || null, kelompok: d.kelompok, kktp: d.kktp, tingkat: [...d.tingkat].sort(), aktif: d.aktif, urutan: d.urutan };
    const { error } = m ? await supabase.from("mapel").update(isi).eq("id", m.id) : await supabase.from("mapel").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["mapel"] });
    kabar("Mapel tersimpan");
    tutup();
  }

  async function hapus() {
    if (!m || !(await tanya({ judul: `Hapus ${m.nama}?`, isi: "Mapel yang sudah dipakai di kelas tidak bisa dihapus; matikan saja (tidak aktif).", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("mapel").delete().eq("id", m.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["mapel"] });
    tutup();
  }

  return (
    <Lembar judul={m ? m.nama : "Mapel baru"} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
      <Isian label="Nama mata pelajaran" value={d.nama ?? ""} onChange={(e) => setD({ ...d, nama: e.target.value })} />
      <div className="kisi-isian tiga">
        <Isian label="Kode" value={d.kode ?? ""} onChange={(e) => setD({ ...d, kode: e.target.value.toUpperCase() })} />
        <Isian label="Singkatan" value={d.singkatan ?? ""} onChange={(e) => setD({ ...d, singkatan: e.target.value })} />
        <Isian label="KKTP bawaan" type="number" min={0} max={100} value={d.kktp ?? 70} onChange={(e) => setD({ ...d, kktp: Number(e.target.value) })} />
      </div>
      <Pilihan label="Kelompok" nilai={d.kelompok} ubah={(v) => setD({ ...d, kelompok: v as Mapel["kelompok"] })}
        pilihan={Object.entries(LABEL_KELOMPOK).map(([nilai, label]) => ({ nilai, label }))} />
      <div className="isian">
        <span>Diajarkan di kelas</span>
        <div className="pilih-chip">
          {[1, 2, 3, 4, 5, 6].map((t) => (
            <button key={t} type="button" className={"chip" + (d.tingkat?.includes(t) ? " terpilih" : "")}
              onClick={() => setD({ ...d, tingkat: d.tingkat?.includes(t) ? d.tingkat.filter((x) => x !== t) : [...(d.tingkat ?? []), t] })}>
              Kelas {t}
            </button>
          ))}
        </div>
      </div>
      <label className="saklar"><input type="checkbox" checked={d.aktif} onChange={(e) => setD({ ...d, aktif: e.target.checked })} />Mapel aktif</label>
      {m && <button className="tombol bahaya" onClick={hapus}><Trash2 size={18} /> Hapus mapel</button>}
    </Lembar>
  );
}

export default function MapelHal() {
  const q = useMapel();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [form, setForm] = useState<null | "baru" | Mapel>(null);
  const daftar = q.data ?? [];

  async function geser(i: number, arah: -1 | 1) {
    const a = daftar[i];
    const b = daftar[i + arah];
    if (!a || !b) return;
    const r = await Promise.all([
      supabase.from("mapel").update({ urutan: i + arah + 1 }).eq("id", a.id),
      supabase.from("mapel").update({ urutan: i + 1 }).eq("id", b.id),
    ]);
    const e = r.find((x) => x.error)?.error;
    if (e) kabar(pesanGalat(e), "salah");
    // rapikan nomor urut lainnya
    await Promise.all(daftar.map((m, j) => (j !== i && j !== i + arah && m.urutan !== j + 1 ? supabase.from("mapel").update({ urutan: j + 1 }).eq("id", m.id) : null)));
    qc.invalidateQueries({ queryKey: ["mapel"] });
  }

  return (
    <>
      <KepalaHalaman judul="Mata pelajaran" sub="Urutan di sini = urutan di rapor" />
      <main className="isi">
        <button className="tombol utama" onClick={() => setForm("baru")}><Plus size={20} /> Tambah mapel</button>
        {q.isLoading ? <Memuat /> : daftar.length === 0 ? <Kosong ikon={BookMarked} judul="Belum ada mapel" /> : (
          <div className="daftar-menu">
            {daftar.map((m, i) => (
              <div key={m.id} className="baris-orang" style={{ cursor: "default", opacity: m.aktif ? 1 : 0.55 }}>
                <span className="inisial">{i + 1}</span>
                <button className="teks" style={{ background: "none", border: 0, textAlign: "left", cursor: "pointer", padding: 0 }} onClick={() => setForm(m)}>
                  <div className="nama">{m.nama}</div>
                  <div className="ket">{LABEL_KELOMPOK[m.kelompok]} · KKTP {m.kktp} · Kelas {m.tingkat.join(", ")}{!m.aktif && " · tidak aktif"}</div>
                </button>
                <button className="tombol-ikon" aria-label={`Naikkan ${m.nama}`} disabled={i === 0} onClick={() => geser(i, -1)}><ArrowUp size={20} /></button>
                <button className="tombol-ikon" aria-label={`Turunkan ${m.nama}`} disabled={i === daftar.length - 1} onClick={() => geser(i, 1)}><ArrowDown size={20} /></button>
              </div>
            ))}
          </div>
        )}
      </main>
      {form && <FormMapel m={form === "baru" ? undefined : form} urutanBaru={daftar.length + 1} tutup={() => setForm(null)} />}
    </>
  );
}
