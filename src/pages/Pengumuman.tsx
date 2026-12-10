import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, MessageCircle, Pencil, Plus, Save, Trash2, Users, X } from "lucide-react";
import { bukaWa } from "../lib/wa";
import { usePengguna } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { LABEL_PERAN, SEMUA_PERAN, type Peran, type Pengumuman as DataPengumuman } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, useToast } from "../components/ui";

type Baris = DataPengumuman & { pembaca: string[] };

export default function Pengumuman() {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const guru = usePengguna();
  const q = useQuery({
    queryKey: ["pengumuman-semua"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pengumuman").select("*").order("mulai", { ascending: false }).limit(100);
      if (error) throw error;
      const ids = (data ?? []).map((d) => d.id);
      const { data: baca } = ids.length ? await supabase.from("pengumuman_dibaca").select("pengumuman_id, pengguna_id").in("pengumuman_id", ids) : { data: [] };
      return (data ?? []).map((d) => ({ ...d, pembaca: (baca ?? []).filter((b) => b.pengumuman_id === d.id).map((b) => b.pengguna_id) })) as Baris[];
    },
  });
  const [form, setForm] = useState<null | Partial<DataPengumuman>>(null);
  const [lihat, setLihat] = useState<Baris | null>(null);

  const sasaranOrang = (p: Pick<DataPengumuman, "sasaran">) =>
    (guru.data ?? []).filter((g) => g.aktif && (!p.sasaran.length || g.peran.some((x) => p.sasaran.includes(x))));

  async function simpan() {
    if (!form?.judul?.trim() || !form.isi?.trim()) return kabar("Isi judul dan isi pengumuman", "salah");
    const isi = { judul: form.judul.trim(), isi: form.isi.trim(), sasaran: form.sasaran ?? [], wajib_baca: Boolean(form.wajib_baca), mulai: form.mulai || hariIni(), selesai: form.selesai || null };
    const { error } = form.id ? await supabase.from("pengumuman").update(isi).eq("id", form.id) : await supabase.from("pengumuman").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengumuman-semua"] });
    qc.invalidateQueries({ queryKey: ["pengumuman-aktif"] });
    setForm(null);
    kabar("Pengumuman tersimpan");
  }

  async function hapus(p: Baris) {
    if (!(await tanya({ judul: "Hapus pengumuman?", isi: `"${p.judul}" dihapus beserta catatan pembacanya.`, ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("pengumuman").delete().eq("id", p.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengumuman-semua"] });
  }

  return (
    <>
      <KepalaHalaman judul="Pengumuman" sub="Untuk guru dan staf" />
      <main className="isi">
        <button className="tombol utama" onClick={() => setForm({ sasaran: [], wajib_baca: false, mulai: hariIni() })}><Plus size={20} /> Buat pengumuman</button>
        {q.isLoading ? <Memuat /> : (q.data ?? []).length === 0 ? <Kosong ikon={Megaphone} judul="Belum ada pengumuman" /> : (
          <div className="daftar-menu">
            {(q.data ?? []).map((p) => {
              const target = sasaranOrang(p);
              const tayang = p.mulai <= hariIni() && (!p.selesai || p.selesai >= hariIni());
              return (
                <div key={p.id} className="kartu" style={{ gap: 6 }}>
                  <div className="kartu-judul">
                    <h2>{p.judul}</h2>
                    <span className={"lencana " + (tayang ? "hijau" : "abu")}>{tayang ? "Tayang" : p.mulai > hariIni() ? "Terjadwal" : "Selesai"}</span>
                  </div>
                  <div className="redup kecil-teks">
                    {tanggalPanjang(p.mulai)}{p.selesai ? ` – ${tanggalPanjang(p.selesai)}` : ""} · {p.sasaran.length ? p.sasaran.map((x) => LABEL_PERAN[x]).join(", ") : "Semua pengguna"}{p.wajib_baca ? " · wajib dibaca" : ""}
                  </div>
                  <p style={{ whiteSpace: "pre-wrap" }}>{p.isi.length > 200 ? p.isi.slice(0, 200) + "…" : p.isi}</p>
                  <div className="baris-tombol">
                    <button className="tombol kedua kecil" onClick={() => setLihat(p)}><Users size={18} /> Dibaca {p.pembaca.length} dari {target.length}</button>
                    <button className="tombol wa kecil" onClick={() => bukaWa(`*Pengumuman: ${p.judul}*\n${tanggalPanjang(p.mulai, true)}\n\n${p.isi.length > 600 ? p.isi.slice(0, 600) + "…\n(Selengkapnya di aplikasi SIDIANRI)" : p.isi}`)}><MessageCircle size={16} /> WA</button>
                    <button className="tombol tipis" onClick={() => setForm(p)}><Pencil size={18} /> Ubah</button>
                    <button className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Hapus" onClick={() => hapus(p)}><Trash2 size={18} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      {form && (
        <Lembar judul={form.id ? "Ubah pengumuman" : "Pengumuman baru"} tutup={() => setForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
          <Isian label="Judul" value={form.judul ?? ""} onChange={(e) => setForm({ ...form, judul: e.target.value })} placeholder="contoh: Batas input nilai semester 1" />
          <label className="isian"><span>Isi pengumuman</span><textarea rows={6} value={form.isi ?? ""} onChange={(e) => setForm({ ...form, isi: e.target.value })} /></label>
          <div className="isian">
            <span>Ditujukan kepada</span>
            <div className="pilih-chip">
              <button type="button" className={"chip" + (!form.sasaran?.length ? " terpilih" : "")} onClick={() => setForm({ ...form, sasaran: [] })}>Semua</button>
              {SEMUA_PERAN.map((x) => (
                <button key={x} type="button" className={"chip" + (form.sasaran?.includes(x) ? " terpilih" : "")}
                  onClick={() => setForm({ ...form, sasaran: form.sasaran?.includes(x) ? form.sasaran.filter((y) => y !== x) : [...(form.sasaran ?? []), x as Peran] })}>
                  {LABEL_PERAN[x]}
                </button>
              ))}
            </div>
          </div>
          <div className="kisi-isian dua">
            <Isian label="Mulai tayang" type="date" value={form.mulai ?? ""} onChange={(e) => setForm({ ...form, mulai: e.target.value })} />
            <Isian label="Selesai tayang (opsional)" type="date" value={form.selesai ?? ""} onChange={(e) => setForm({ ...form, selesai: e.target.value || null })} />
          </div>
          <label className="saklar"><input type="checkbox" checked={Boolean(form.wajib_baca)} onChange={(e) => setForm({ ...form, wajib_baca: e.target.checked })} />Wajib dibaca (jendela tidak bisa ditutup sebelum menekan "Saya sudah membaca")</label>
        </Lembar>
      )}
      {lihat && (
        <Lembar judul={`Pembaca: ${lihat.judul}`} tutup={() => setLihat(null)}>
          {sasaranOrang(lihat).map((g) => (
            <div key={g.id} className="baris-orang" style={{ cursor: "default", minHeight: 52 }}>
              <span className="teks"><div className="nama">{g.nama}</div></span>
              {lihat.pembaca.includes(g.id) ? <span className="lencana hijau">Sudah membaca</span> : <span className="lencana oranye">Belum</span>}
            </div>
          ))}
        </Lembar>
      )}
    </>
  );
}
