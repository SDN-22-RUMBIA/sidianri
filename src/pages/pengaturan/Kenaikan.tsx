// Proses kenaikan kelas akhir tahun: naik ke tingkat berikutnya, tinggal di kelas, atau lulus (kelas 6).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Copy, GraduationCap, PlayCircle, Plus } from "lucide-react";
import { useRombel, useSiswa, useTahunAjaran } from "../../lib/data";
import { normalRombel } from "../../lib/kolomSiswa";
import { urutNama } from "../../lib/format";
import { supabase, pesanGalat } from "../../lib/supabase";
import type { AnggotaRombel, Rombel } from "../../lib/types";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";

type Keputusan = "naik" | "tinggal" | "lulus";
type Rencana = { siswa_id: string; keputusan: Keputusan; rombel_baru: string };

/** "IV A" → "a": bagian nama rombel setelah angka tingkat. */
const akhiran = (nama: string) => normalRombel(nama).slice(1);

export default function Kenaikan() {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const ta = useTahunAjaran();
  const rombel = useRombel();
  const siswa = useSiswa();
  const [lamaId, setLamaId] = useState("");
  const [baruId, setBaruId] = useState("");
  const [ubah, setUbah] = useState<Record<string, Partial<Rencana>>>({});
  const [proses, setProses] = useState(false);
  const [hasil, setHasil] = useState<{ naik: number; tinggal: number; lulus: number } | null>(null);

  useEffect(() => {
    if (!ta.data?.length) return;
    const aktif = ta.data.find((t) => t.aktif) ?? ta.data[ta.data.length - 1];
    if (!lamaId) setLamaId(aktif.id);
    if (!baruId) setBaruId(ta.data.find((t) => t.nama > aktif.nama)?.id ?? "");
  }, [ta.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const lama = ta.data?.find((t) => t.id === lamaId);
  const baru = ta.data?.find((t) => t.id === baruId);
  const rLama = (rombel.data ?? []).filter((r) => r.tahun_ajaran_id === lamaId);
  const rBaru = (rombel.data ?? []).filter((r) => r.tahun_ajaran_id === baruId);
  const anggota = useQuery({
    enabled: rLama.length > 0,
    queryKey: ["anggota_rombel", "kenaikan", lamaId],
    queryFn: async () => {
      const { data, error } = await supabase.from("anggota_rombel").select("*").in("rombel_id", rLama.map((r) => r.id));
      if (error) throw error;
      return (data ?? []) as AnggotaRombel[];
    },
  });

  // keputusan pada rapor semester 2 yang sudah disetujui kepala sekolah menjadi usulan awal
  const keputusanRapor = useQuery({
    enabled: rLama.length > 0,
    queryKey: ["rapor", "keputusan", lamaId],
    queryFn: async () => {
      const { data: sm } = await supabase.from("semester").select("id").eq("tahun_ajaran_id", lamaId).eq("nomor", 2).maybeSingle();
      if (!sm) return new Map<string, Keputusan>();
      const { data, error } = await supabase.from("rapor").select("siswa_id, keputusan").eq("semester_id", sm.id).eq("status", "final").not("keputusan", "is", null).limit(5000);
      if (error) throw error;
      return new Map((data ?? []).map((x) => [x.siswa_id as string, x.keputusan as Keputusan]));
    },
  });

  const tujuanOtomatis = (r: Rombel, k: Keputusan) => {
    if (k === "lulus") return "";
    const t = k === "naik" ? r.tingkat + 1 : r.tingkat;
    const calon = rBaru.filter((x) => x.tingkat === t);
    return (calon.find((x) => akhiran(x.nama) === akhiran(r.nama)) ?? calon[0])?.id ?? "";
  };

  const daftar = useMemo(() => {
    const peta = new Map((siswa.data ?? []).map((s) => [s.id, s]));
    return rLama.map((r) => ({
      r,
      murid: (anggota.data ?? []).filter((a) => a.rombel_id === r.id)
        .map((a) => ({ a, s: peta.get(a.siswa_id) }))
        .filter((x) => x.s && (x.s.status === "aktif" || x.s.status === "lulus"))
        .sort((x, y) => (x.a.no_absen ?? 999) - (y.a.no_absen ?? 999) || urutNama(x.s!, y.s!))
        .map(({ a, s }) => {
          const k: Keputusan = (ubah[s!.id]?.keputusan as Keputusan) ?? a.keputusan ?? keputusanRapor.data?.get(s!.id) ?? (r.tingkat === 6 ? "lulus" : "naik");
          return { s: s!, keputusan: k, tujuan: ubah[s!.id]?.rombel_baru ?? tujuanOtomatis(r, k) };
        }),
    }));
  }, [rLama, anggota.data, siswa.data, ubah, rBaru, keputusanRapor.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const semua = daftar.flatMap((d) => d.murid);
  const kurang = semua.filter((m) => m.keputusan !== "lulus" && !m.tujuan).length;

  async function buatTahunBaru() {
    if (!lama) return;
    const y = Number(lama.nama.slice(0, 4)) + 1;
    const nama = `${y}/${y + 1}`;
    const ada = ta.data?.find((t) => t.nama === nama);
    if (ada) return setBaruId(ada.id);
    const { data, error } = await supabase.from("tahun_ajaran").insert({ nama }).select().single();
    if (error) return kabar(pesanGalat(error), "salah");
    const r = await supabase.from("semester").insert([{ tahun_ajaran_id: data.id, nomor: 1 }, { tahun_ajaran_id: data.id, nomor: 2 }]);
    if (r.error) return kabar(pesanGalat(r.error), "salah");
    await qc.invalidateQueries({ queryKey: ["tahun_ajaran"] });
    qc.invalidateQueries({ queryKey: ["semester"] });
    setBaruId(data.id);
    kabar(`Tahun pelajaran ${nama} dibuat (belum aktif)`);
  }

  async function salinRombel() {
    if (!baruId) return;
    const baris = rLama.map((r) => ({ tahun_ajaran_id: baruId, tingkat: r.tingkat, nama: r.nama }));
    const { error } = await supabase.from("rombel").upsert(baris, { onConflict: "tahun_ajaran_id,nama", ignoreDuplicates: true });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rombel"] });
    kabar(`${baris.length} rombel disalin ke ${baru?.nama}. Tunjuk wali kelasnya di menu Rombel.`);
  }

  async function jalankan() {
    if (!lama || !baru) return;
    if (kurang) return kabar(`${kurang} murid belum punya kelas tujuan`, "salah");
    const n = { naik: semua.filter((m) => m.keputusan === "naik").length, tinggal: semua.filter((m) => m.keputusan === "tinggal").length, lulus: semua.filter((m) => m.keputusan === "lulus").length };
    if (!(await tanya({
      judul: "Jalankan proses kenaikan?",
      isi: `${n.naik} murid naik kelas, ${n.tinggal} tinggal di kelas, ${n.lulus} lulus, dipindahkan ke tahun pelajaran ${baru.nama}. Data dicadangkan ke Drive lebih dulu. Proses ini boleh diulang bila ada yang salah.`,
      ya: "Jalankan",
    }))) return;
    setProses(true);
    const cad = await supabase.functions.invoke("drive", { body: { aksi: "cadangan" } });
    if (cad.error && !(await tanya({ judul: "Cadangan gagal", isi: "Data belum berhasil dicadangkan ke Google Drive. Tetap lanjutkan proses kenaikan?", ya: "Tetap lanjutkan", bahaya: true }))) {
      return setProses(false);
    }
    const { data, error } = await supabase.rpc("proses_kenaikan", {
      p_ta_lama: lama.id, p_ta_baru: baru.id,
      p_rencana: semua.map((m) => ({ siswa_id: m.s.id, keputusan: m.keputusan, rombel_baru: m.tujuan || null })),
    });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    setHasil(data as { naik: number; tinggal: number; lulus: number });
    qc.invalidateQueries({ queryKey: ["anggota_rombel"] });
    qc.invalidateQueries({ queryKey: ["siswa"] });
    kabar("Proses kenaikan kelas selesai");
  }

  if (ta.isLoading || rombel.isLoading || siswa.isLoading) return <><KepalaHalaman judul="Kenaikan kelas" kembali="/pengaturan" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Kenaikan kelas" sub="Akhir tahun pelajaran" kembali="/pengaturan" />
      <main className="isi">
        <Pesan>
          Jalankan setelah rapor semester 2 final. Murid yang <strong>naik</strong> pindah ke tingkat berikutnya, yang <strong>tinggal</strong> tetap di tingkat yang sama,
          dan murid kelas VI <strong>lulus</strong>. Rombel lama tidak dihapus, jadi riwayat tetap utuh di buku induk.
        </Pesan>
        <div className="kartu">
          <div className="kisi-isian dua">
            <Pilihan label="Dari tahun pelajaran" nilai={lamaId} ubah={(v) => { setLamaId(v); setUbah({}); setHasil(null); }}
              pilihan={(ta.data ?? []).map((t) => ({ nilai: t.id, label: t.nama + (t.aktif ? " (aktif)" : "") }))} />
            <Pilihan label="Ke tahun pelajaran" nilai={baruId} ubah={(v) => { setBaruId(v); setUbah({}); setHasil(null); }} kosong="— Pilih —"
              pilihan={(ta.data ?? []).filter((t) => t.id !== lamaId).map((t) => ({ nilai: t.id, label: t.nama }))} />
          </div>
          {!baru && <button className="tombol kedua" onClick={buatTahunBaru}><Plus size={18} /> Buat tahun pelajaran {lama ? `${Number(lama.nama.slice(0, 4)) + 1}/${Number(lama.nama.slice(0, 4)) + 2}` : "baru"}</button>}
          {baru && rBaru.length === 0 && (
            <button className="tombol kedua" onClick={salinRombel} disabled={!rLama.length}><Copy size={18} /> Salin susunan rombel {lama?.nama} ke {baru.nama}</button>
          )}
          {baru && rBaru.length > 0 && <p className="kecil-teks redup">{rBaru.length} rombel di {baru.nama}: {rBaru.map((r) => r.nama).join(", ")}. <Link to="/pengaturan/rombel">Atur rombel dan wali kelas</Link></p>}
        </div>

        {hasil && (
          <Pesan jenis="berhasil">
            Selesai: {hasil.naik} naik kelas, {hasil.tinggal} tinggal di kelas, {hasil.lulus} lulus. Langkah berikutnya: aktifkan semester 1 tahun pelajaran {baru?.nama} di
            {" "}<Link to="/pengaturan/tahun-ajaran">Tahun ajaran</Link>, lalu periksa wali kelas dan guru pengampu.
          </Pesan>
        )}

        {!rLama.length ? <div className="kartu"><Kosong ikon={GraduationCap} judul="Belum ada rombel" /></div>
          : anggota.isLoading ? <Memuat /> : baru && rBaru.length > 0 ? (
          <>
            {daftar.map(({ r, murid }) => (
              <div key={r.id} className="kartu" style={{ gap: 6 }}>
                <h2 style={{ fontSize: 17 }}>Kelas {r.nama} <span className="redup kecil-teks">({murid.length} murid)</span></h2>
                {murid.length === 0 && <p className="kecil-teks redup">Tidak ada murid aktif.</p>}
                {murid.map((m) => (
                  <div key={m.s.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                    <strong>{m.s.nama}</strong>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      {(r.tingkat === 6 ? (["lulus", "tinggal"] as Keputusan[]) : (["naik", "tinggal"] as Keputusan[])).map((k) => (
                        <button key={k} className={"chip" + (m.keputusan === k ? " terpilih" : "")}
                          onClick={() => setUbah((u) => ({ ...u, [m.s.id]: { keputusan: k, rombel_baru: tujuanOtomatis(r, k) } }))}>
                          {k === "naik" ? "Naik" : k === "tinggal" ? "Tinggal" : "Lulus"}
                        </button>
                      ))}
                      {m.keputusan !== "lulus" && (
                        <>
                          <ArrowRight size={18} color="var(--teks-2)" />
                          <select value={m.tujuan} style={{ minHeight: 44, borderRadius: 10, border: "1.5px solid var(--garis)", padding: "0 10px", fontSize: 15, color: m.tujuan ? "inherit" : "var(--merah)" }}
                            onChange={(e) => setUbah((u) => ({ ...u, [m.s.id]: { keputusan: m.keputusan, rombel_baru: e.target.value } }))}>
                            <option value="">— kelas tujuan —</option>
                            {rBaru.map((x) => <option key={x.id} value={x.id}>Kelas {x.nama}</option>)}
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
            {kurang > 0 && <Pesan jenis="peringatan">{kurang} murid belum punya kelas tujuan. Buat rombel tingkat yang dibutuhkan di {baru.nama} terlebih dahulu.</Pesan>}
            <button className="tombol utama penuh" onClick={jalankan} disabled={proses || !semua.length}>
              <PlayCircle size={20} /> {proses ? "Memproses…" : `Jalankan proses kenaikan (${semua.length} murid)`}
            </button>
          </>
        ) : null}
      </main>
    </>
  );
}
