import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NotebookPen, Plus, Save, Star, Trash2, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePengguna } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { LABEL_KATEGORI, type CatatanMurid, type KategoriCatatan } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const STATUS = { baru: "Baru", ditindaklanjuti: "Ditindaklanjuti", selesai: "Selesai" } as const;
const WARNA_STATUS = { baru: "oranye", ditindaklanjuti: "biru", selesai: "hijau" } as const;

type Form = Partial<CatatanMurid>;

export default function Catatan() {
  const { profil, isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const guru = usePengguna();
  const { daftar, isWali, memuat } = useKelasSaya();
  const [rid, setRid] = useState("");
  const [saring, setSaring] = useState<"semua" | "baru" | "laporan" | "penting">("semua");
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => { if (!rid && daftar.length) setRid((daftar.find((r) => isWali(r)) ?? daftar[0]).id); }, [daftar, rid]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = daftar.find((x) => x.id === rid);
  const wali = Boolean(r && (isWali(r) || isPimpinan));
  const isi = useIsiKelas(r);

  const q = useQuery({
    enabled: Boolean(rid),
    queryKey: ["catatan_murid", rid],
    queryFn: async () => {
      const { data, error } = await supabase.from("catatan_murid").select("*").eq("rombel_id", rid).order("tanggal", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as CatatanMurid[];
    },
  });
  const nama = (id: string) => isi.murid.find((m) => m.id === id)?.nama ?? "–";
  const namaGuru = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "–";

  const daftarCatatan = useMemo(() => (q.data ?? []).filter((c) =>
    saring === "semua" ? true : saring === "baru" ? c.status === "baru" : saring === "laporan" ? c.jenis === "laporan" : c.penting,
  ), [q.data, saring]);

  async function simpan() {
    if (!form?.siswa_id || !form.kejadian?.trim() || !form.kategori) return kabar("Pilih murid, kategori, dan tulis kejadiannya", "salah");
    const isiBaru = {
      siswa_id: form.siswa_id, rombel_id: rid, kategori: form.kategori, tanggal: form.tanggal || hariIni(), kejadian: form.kejadian.trim(),
      penting: Boolean(form.penting), tindak_lanjut: form.tindak_lanjut?.trim() || null, ortu_dilibatkan: Boolean(form.ortu_dilibatkan),
      status: form.status ?? "baru", jenis: form.jenis ?? (wali ? "anekdot" : "laporan"),
    };
    const { error } = form.id
      ? await supabase.from("catatan_murid").update(isiBaru).eq("id", form.id)
      : await supabase.from("catatan_murid").insert(isiBaru);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["catatan_murid", rid] });
    qc.invalidateQueries({ queryKey: ["catatan-baru"] });
    setForm(null);
    kabar(form.id ? "Catatan tersimpan" : wali ? "Catatan ditambahkan" : "Laporan terkirim ke wali kelas");
  }

  async function hapus(c: CatatanMurid) {
    if (!(await tanya({ judul: "Hapus catatan?", isi: "Catatan ini dihapus permanen.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("catatan_murid").delete().eq("id", c.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["catatan_murid", rid] });
    setForm(null);
  }

  if (memuat) return <><KepalaHalaman judul="Catatan murid" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Catatan murid" sub={r ? `Kelas ${r.nama}` : undefined} />
      <main className="isi">
        {daftar.length === 0 ? (
          <div className="kartu"><Kosong ikon={NotebookPen} judul="Belum ada kelas" /></div>
        ) : (
          <>
            {daftar.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <Pesan>
              {wali
                ? "Catatan perkembangan bersifat rahasia: hanya wali kelas, kepala sekolah, dan operator yang dapat membaca. Tidak tercetak di rapor."
                : "Laporkan kejadian atau perkembangan murid kepada wali kelasnya. Hanya Anda, wali kelas, dan kepala sekolah yang dapat membaca."}
            </Pesan>
            <button className="tombol utama" onClick={() => setForm({ kategori: "perkembangan_positif", tanggal: hariIni() })}>
              <Plus size={20} /> {wali ? "Tambah catatan" : "Lapor ke wali kelas"}
            </button>
            {wali && (
              <div className="pilih-chip">
                {([["semua", "Semua"], ["baru", "Belum ditindaklanjuti"], ["laporan", "Laporan guru"], ["penting", "Penting"]] as const).map(([k, l]) => (
                  <button key={k} className={"chip" + (saring === k ? " terpilih" : "")} onClick={() => setSaring(k)}>{l}</button>
                ))}
              </div>
            )}
            {q.isLoading ? <Memuat /> : daftarCatatan.length === 0 ? <Kosong ikon={NotebookPen} judul="Belum ada catatan" /> : (
              <div className="daftar-menu">
                {daftarCatatan.map((c) => (
                  <button key={c.id} className="kartu" style={{ gap: 6, textAlign: "left", border: 0, cursor: "pointer", color: "var(--teks)" }} onClick={() => setForm(c)}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      {c.penting && <Star size={18} color="#E08A00" fill="#E08A00" />}
                      <strong style={{ fontSize: 17 }}>{nama(c.siswa_id)}</strong>
                      <span className="lencana abu">{LABEL_KATEGORI[c.kategori]}</span>
                      <span className={"lencana " + WARNA_STATUS[c.status]}>{STATUS[c.status]}</span>
                    </div>
                    <div className="kecil-teks redup">
                      {tanggalPanjang(c.tanggal, true)} · {c.jenis === "laporan" ? `Laporan dari ${namaGuru(c.dibuat_oleh)}` : `Dicatat ${namaGuru(c.dibuat_oleh)}`}
                    </div>
                    <p>{c.kejadian}</p>
                    {c.tindak_lanjut && <div className="kecil-teks"><strong>Tindak lanjut:</strong> {c.tindak_lanjut}{c.ortu_dilibatkan ? " · orang tua dilibatkan" : ""}</div>}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
      {form && (
        <Lembar judul={form.id ? "Catatan murid" : wali ? "Catatan baru" : "Lapor ke wali kelas"} tutup={() => setForm(null)}
          kaki={<>
            {form.id && (form.dibuat_oleh === profil?.id) && <button className="tombol bahaya" onClick={() => hapus(form as CatatanMurid)}><Trash2 size={18} /> Hapus</button>}
            <button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button>
          </>}>
          <Pilihan label="Murid" nilai={form.siswa_id ?? ""} ubah={(v) => setForm({ ...form, siswa_id: v })} kosong="— Pilih murid —"
            pilihan={isi.murid.map((m) => ({ nilai: m.id, label: `${m.no_absen ?? ""} ${m.nama}`.trim() }))} />
          <div className="isian">
            <span>Kategori</span>
            <div className="pilih-chip">
              {(Object.keys(LABEL_KATEGORI) as KategoriCatatan[]).map((k) => (
                <button key={k} type="button" className={"chip" + (form.kategori === k ? " terpilih" : "")} onClick={() => setForm({ ...form, kategori: k })}>{LABEL_KATEGORI[k]}</button>
              ))}
            </div>
          </div>
          <Isian label="Tanggal" type="date" value={form.tanggal ?? ""} max={hariIni()} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
          <label className="isian"><span>Kejadian / pengamatan</span>
            <textarea rows={4} value={form.kejadian ?? ""} onChange={(e) => setForm({ ...form, kejadian: e.target.value })}
              placeholder="Tulis apa yang terjadi atau yang diamati, apa adanya." /></label>
          <label className="saklar"><input type="checkbox" checked={Boolean(form.penting)} onChange={(e) => setForm({ ...form, penting: e.target.checked })} />Penting, perlu segera diperhatikan</label>
          {wali && (
            <>
              <label className="isian"><span>Tindak lanjut</span>
                <textarea rows={3} value={form.tindak_lanjut ?? ""} onChange={(e) => setForm({ ...form, tindak_lanjut: e.target.value })}
                  placeholder="contoh: bimbingan pribadi, menghubungi orang tua, kunjungan rumah" /></label>
              <label className="saklar"><input type="checkbox" checked={Boolean(form.ortu_dilibatkan)} onChange={(e) => setForm({ ...form, ortu_dilibatkan: e.target.checked })} />Orang tua dilibatkan</label>
              <div className="isian">
                <span>Status</span>
                <div className="pilih-chip">
                  {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => (
                    <button key={k} type="button" className={"chip" + ((form.status ?? "baru") === k ? " terpilih" : "")} onClick={() => setForm({ ...form, status: k })}>{STATUS[k]}</button>
                  ))}
                </div>
              </div>
            </>
          )}
        </Lembar>
      )}
    </>
  );
}
