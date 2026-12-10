import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownAZ, ArrowLeft, Pencil, Plus, Save, School, Trash2, UserMinus, UserPlus, Users, Wand2, X } from "lucide-react";
import { useAnggota, usePengguna, usePeriodeAktif, useRombel, useSiswa, useTahunAjaran } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { romawi, urutNama } from "../../lib/format";
import type { Rombel, Siswa } from "../../lib/types";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";

function FormRombel({ r, taId, tutup }: { r?: Rombel; taId: string; tutup: () => void }) {
  const qc = useQueryClient();
  const guru = usePengguna();
  const { kabar, tanya } = useToast();
  const [tingkat, setTingkat] = useState(r?.tingkat ?? 1);
  const [nama, setNama] = useState(r?.nama ?? "I A");
  const [wali, setWali] = useState(r?.wali_kelas_id ?? "");
  const [proses, setProses] = useState(false);

  async function simpan() {
    setProses(true);
    const isi = { tahun_ajaran_id: taId, tingkat, nama: nama.trim(), wali_kelas_id: wali || null };
    const { error } = r ? await supabase.from("rombel").update(isi).eq("id", r.id) : await supabase.from("rombel").insert(isi);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    if (wali) {
      // pastikan guru ini berperan wali kelas
      const g = guru.data?.find((x) => x.id === wali);
      if (g && !g.peran.includes("wali_kelas")) await supabase.from("profil").update({ peran: [...g.peran, "wali_kelas"] }).eq("id", g.id);
    }
    qc.invalidateQueries({ queryKey: ["rombel"] });
    qc.invalidateQueries({ queryKey: ["profil"] });
    kabar(r ? "Rombel tersimpan" : `Rombel ${nama} dibuat`);
    tutup();
  }

  async function hapus() {
    if (!r) return;
    if (!(await tanya({ judul: `Hapus rombel ${r.nama}?`, isi: "Daftar anggota rombel ini ikut terhapus. Data murid tetap ada.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("rombel").delete().eq("id", r.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rombel"] });
    kabar("Rombel dihapus");
    tutup();
  }

  return (
    <Lembar judul={r ? `Ubah rombel ${r.nama}` : "Tambah rombel"} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan} disabled={proses || !nama.trim()}><Save size={18} /> Simpan</button></>}>
      <div className="isian">
        <span>Tingkat kelas</span>
        <div className="pilih-chip">
          {[1, 2, 3, 4, 5, 6].map((t) => (
            <button key={t} type="button" className={"chip" + (tingkat === t ? " terpilih" : "")}
              onClick={() => { setTingkat(t); if (!r) setNama(`${romawi(t)} ${nama.split(" ")[1] ?? "A"}`); }}>
              Kelas {t}
            </button>
          ))}
        </div>
      </div>
      <Isian label="Nama rombel" value={nama} onChange={(e) => setNama(e.target.value)} />
      <Pilihan label="Wali kelas" nilai={wali} ubah={setWali} kosong="— Belum ditentukan —"
        pilihan={(guru.data ?? []).filter((g) => g.aktif).map((g) => ({ nilai: g.id, label: g.nama }))} />
      {r && <button className="tombol bahaya" onClick={hapus}><Trash2 size={20} /> Hapus rombel</button>}
    </Lembar>
  );
}

function AnggotaRombel({ r, semuaRombel, tutup }: { r: Rombel; semuaRombel: Rombel[]; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const siswa = useSiswa();
  const idTA = semuaRombel.map((x) => x.id);
  const anggotaTA = useAnggota(idTA);
  const [tambah, setTambah] = useState(false);
  const [cari, setCari] = useState("");
  const [pilih, setPilih] = useState<string[]>([]);

  const petaSiswa = useMemo(() => new Map((siswa.data ?? []).map((s) => [s.id, s])), [siswa.data]);
  const anggota = (anggotaTA.data ?? []).filter((a) => a.rombel_id === r.id)
    .map((a) => ({ a, s: petaSiswa.get(a.siswa_id) }))
    .filter((x): x is { a: typeof x.a; s: Siswa } => Boolean(x.s))
    .sort((x, y) => (x.a.no_absen ?? 999) - (y.a.no_absen ?? 999) || urutNama(x.s, y.s));
  const sudahBerkelas = new Set((anggotaTA.data ?? []).map((a) => a.siswa_id));
  const calon = (siswa.data ?? []).filter((s) => s.status === "aktif" && !sudahBerkelas.has(s.id) && s.nama.toLowerCase().includes(cari.toLowerCase()));

  const segarkan = () => qc.invalidateQueries({ queryKey: ["anggota_rombel"] });

  async function masukkan() {
    const { error } = await supabase.from("anggota_rombel").insert(pilih.map((siswa_id) => ({ rombel_id: r.id, siswa_id })));
    if (error) return kabar(pesanGalat(error), "salah");
    kabar(`${pilih.length} murid masuk ${r.nama}`);
    setPilih([]);
    setTambah(false);
    segarkan();
  }

  async function keluarkan(id: string, nama: string) {
    if (!(await tanya({ judul: "Keluarkan dari rombel?", isi: `${nama} dikeluarkan dari ${r.nama}. Data muridnya tetap tersimpan.`, ya: "Keluarkan", bahaya: true }))) return;
    const { error } = await supabase.from("anggota_rombel").delete().eq("id", id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }

  async function urutkan() {
    const urut = [...anggota].sort((x, y) => urutNama(x.s, y.s));
    const hasil = await Promise.all(urut.map((x, i) => supabase.from("anggota_rombel").update({ no_absen: i + 1 }).eq("id", x.a.id)));
    const g = hasil.find((h) => h.error);
    if (g?.error) return kabar(pesanGalat(g.error), "salah");
    kabar("Nomor absen diurutkan menurut abjad");
    segarkan();
  }

  if (tambah) {
    return (
      <Lembar judul={`Tambah murid ke ${r.nama}`} tutup={() => setTambah(false)}
        kaki={<><button className="tombol kedua" onClick={() => setTambah(false)}><ArrowLeft size={18} /> Kembali</button><button className="tombol utama" disabled={!pilih.length} onClick={masukkan}><UserPlus size={18} /> Masukkan {pilih.length || ""} murid</button></>}>
        <Pesan>Hanya murid aktif yang belum punya rombel di tahun ajaran ini yang ditampilkan.</Pesan>
        <Cari nilai={cari} ubah={setCari} />
        {calon.length === 0 ? <Kosong ikon={Users} judul="Tidak ada murid tersisa" ket="Tambah murid baru di menu Data murid atau impor dari Dapodik." /> : (
          <div className="daftar-menu">
            {calon.slice(0, 200).map((s) => (
              <label key={s.id} className="baris-orang">
                <input type="checkbox" style={{ width: 24, height: 24 }} checked={pilih.includes(s.id)}
                  onChange={(e) => setPilih(e.target.checked ? [...pilih, s.id] : pilih.filter((x) => x !== s.id))} />
                <span className="teks"><div className="nama">{s.nama}</div><div className="ket">NISN {s.nisn ?? "–"}</div></span>
              </label>
            ))}
          </div>
        )}
      </Lembar>
    );
  }

  return (
    <Lembar judul={`Anggota ${r.nama} (${anggota.length})`} tutup={tutup}>
      <div className="baris-tombol">
        <button className="tombol utama" onClick={() => setTambah(true)}><UserPlus size={20} /> Tambah murid</button>
        <button className="tombol kedua" onClick={urutkan} disabled={!anggota.length}><ArrowDownAZ size={20} /> Urutkan nomor absen</button>
      </div>
      {anggotaTA.isLoading || siswa.isLoading ? <Memuat /> : anggota.length === 0 ? (
        <Kosong ikon={Users} judul="Rombel masih kosong" />
      ) : (
        <div className="bungkus-tabel">
          <table className="tabel">
            <thead><tr><th className="angka">No</th><th>Nama</th><th>NISN</th><th>L/P</th><th></th></tr></thead>
            <tbody>
              {anggota.map(({ a, s }) => (
                <tr key={a.id}>
                  <td className="angka">{a.no_absen ?? "–"}</td><td>{s.nama}</td><td>{s.nisn ?? "–"}</td><td>{s.jk ?? "–"}</td>
                  <td style={{ width: 56 }}><button className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} aria-label={`Keluarkan ${s.nama}`} onClick={() => keluarkan(a.id, s.nama)}><UserMinus size={20} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Lembar>
  );
}

export default function RombelHal() {
  const ta = useTahunAjaran();
  const { tahunAjaran } = usePeriodeAktif();
  const [taId, setTaId] = useState<string | null>(null);
  const aktifTa = taId ?? tahunAjaran?.id ?? null;
  const rombel = useRombel(aktifTa);
  const guru = usePengguna();
  const anggota = useAnggota((rombel.data ?? []).map((r) => r.id));
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [form, setForm] = useState<null | "baru" | Rombel>(null);
  const [lihat, setLihat] = useState<Rombel | null>(null);

  const namaGuru = (id: string | null) => guru.data?.find((g) => g.id === id)?.nama;
  const jumlah = (id: string) => anggota.data?.filter((a) => a.rombel_id === id).length ?? 0;

  async function buatCepat() {
    const isi = [1, 2, 3, 4, 5, 6].map((t) => ({ tahun_ajaran_id: aktifTa, tingkat: t, nama: `${romawi(t)} A` }));
    const { error } = await supabase.from("rombel").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rombel"] });
    kabar("Enam rombel dibuat. Atur wali kelasnya.");
  }

  return (
    <>
      <KepalaHalaman judul="Rombel dan wali kelas" />
      <main className="isi">
        <Pilihan label="Tahun ajaran" nilai={aktifTa ?? ""} ubah={setTaId}
          pilihan={(ta.data ?? []).map((t) => ({ nilai: t.id, label: t.nama + (t.aktif ? " (berjalan)" : "") }))} />
        <button className="tombol utama" onClick={() => setForm("baru")} disabled={!aktifTa}><Plus size={20} /> Tambah rombel</button>
        {rombel.isLoading ? <Memuat /> : (rombel.data ?? []).length === 0 ? (
          <div className="kartu">
            <Kosong ikon={School} judul="Belum ada rombel" ket="Buat satu rombel untuk setiap kelas, lalu tentukan wali kelasnya."
              aksi={<button className="tombol kedua" onClick={buatCepat}><Wand2 size={20} /> Buat kelas I A sampai VI A</button>} />
          </div>
        ) : (
          <div className="daftar-menu">
            {(rombel.data ?? []).map((r) => (
              <div key={r.id} className="baris-orang" style={{ cursor: "default" }}>
                <span className="inisial">{romawi(r.tingkat)}</span>
                <span className="teks">
                  <div className="nama">Kelas {r.nama} <span className="lencana abu">Fase {r.fase}</span></div>
                  <div className="ket">{namaGuru(r.wali_kelas_id) ? `Wali: ${namaGuru(r.wali_kelas_id)}` : "Wali kelas belum ditentukan"} · {jumlah(r.id)} murid</div>
                </span>
                <button className="tombol kedua kecil" onClick={() => setLihat(r)}><Users size={18} /> Murid</button>
                <button className="tombol tipis" onClick={() => setForm(r)}><Pencil size={18} /> Ubah</button>
              </div>
            ))}
          </div>
        )}
      </main>
      {form && aktifTa && <FormRombel r={form === "baru" ? undefined : form} taId={aktifTa} tutup={() => setForm(null)} />}
      {lihat && <AnggotaRombel r={lihat} semuaRombel={rombel.data ?? []} tutup={() => setLihat(null)} />}
    </>
  );
}
