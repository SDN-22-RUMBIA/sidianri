import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Wand2 } from "lucide-react";
import { useMapel, usePengampu, usePengguna, usePeriodeAktif, useRombel } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";

export default function PengampuHal() {
  const { tahunAjaran, semester, memuat } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const mapel = useMapel();
  const guru = usePengguna();
  const pengampu = usePengampu(semester?.id);
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [rid, setRid] = useState("");

  useEffect(() => { if (!rid && rombel.data?.length) setRid(rombel.data[0].id); }, [rombel.data, rid]);

  if (memuat || rombel.isLoading) return <><KepalaHalaman judul="Guru pengampu" /><Memuat /></>;
  if (!semester) return <><KepalaHalaman judul="Guru pengampu" /><main className="isi"><Pesan jenis="peringatan">Belum ada semester aktif. Atur di menu Tahun ajaran.</Pesan></main></>;

  const r = rombel.data?.find((x) => x.id === rid);
  const mapelKelas = (mapel.data ?? []).filter((m) => m.aktif && r && m.tingkat.includes(r.tingkat));
  const milik = (pengampu.data ?? []).filter((p) => p.rombel_id === rid);
  const guruAktif = (guru.data ?? []).filter((g) => g.aktif);
  const segarkan = () => qc.invalidateQueries({ queryKey: ["pengampu"] });

  async function pastikanPeran(guruId: string) {
    const g = guru.data?.find((x) => x.id === guruId);
    if (g && r && g.id !== r.wali_kelas_id && !g.peran.includes("guru_mapel")) {
      await supabase.from("profil").update({ peran: [...g.peran, "guru_mapel"] }).eq("id", g.id);
      qc.invalidateQueries({ queryKey: ["profil"] });
    }
  }

  async function atur(mapelId: string, ubah: { guru_id?: string | null; kktp?: number | null }) {
    const ada = milik.find((p) => p.mapel_id === mapelId);
    if (ubah.guru_id === null && ada) {
      const { error } = await supabase.from("pengampu").delete().eq("id", ada.id);
      if (error) return kabar(pesanGalat(error), "salah");
    } else {
      const { error } = await supabase.from("pengampu").upsert(
        { rombel_id: rid, mapel_id: mapelId, semester_id: semester!.id, guru_id: ada?.guru_id ?? null, kktp: ada?.kktp ?? null, ...ubah },
        { onConflict: "rombel_id,mapel_id,semester_id" },
      );
      if (error) return kabar(pesanGalat(error), "salah");
      if (ubah.guru_id) await pastikanPeran(ubah.guru_id);
    }
    segarkan();
    kabar("Tersimpan");
  }

  async function isiWali() {
    if (!r?.wali_kelas_id) return kabar("Tentukan wali kelas dulu di menu Rombel", "salah");
    const kosong = mapelKelas.filter((m) => !milik.find((p) => p.mapel_id === m.id));
    if (!kosong.length) return kabar("Semua mapel sudah punya pengampu", "info");
    const { error } = await supabase.from("pengampu").insert(kosong.map((m) => ({ rombel_id: rid, mapel_id: m.id, semester_id: semester!.id, guru_id: r.wali_kelas_id })));
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar(`${kosong.length} mapel diampu wali kelas`);
  }

  return (
    <>
      <KepalaHalaman judul="Guru pengampu" sub={`${tahunAjaran?.nama} · Semester ${semester.nomor}`} />
      <main className="isi">
        {(rombel.data ?? []).length === 0 ? (
          <div className="kartu"><Kosong ikon={GraduationCap} judul="Belum ada rombel" ket="Buat rombel dulu di menu Rombel dan wali kelas." /></div>
        ) : (
          <>
            <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={(rombel.data ?? []).map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />
            <Pesan>Di SD, wali kelas biasanya mengampu sebagian besar mapel. Tekan tombol di bawah, lalu ganti guru untuk mapel seperti PAI, PJOK, atau Bahasa Inggris.</Pesan>
            <button className="tombol kedua" onClick={isiWali}><Wand2 size={20} /> Isi mapel kosong dengan wali kelas</button>
            <div className="bungkus-tabel">
              <table className="tabel">
                <thead><tr><th>Mata pelajaran</th><th style={{ minWidth: 220 }}>Guru pengampu</th><th style={{ width: 110 }}>KKTP</th></tr></thead>
                <tbody>
                  {mapelKelas.map((m) => {
                    const p = milik.find((x) => x.mapel_id === m.id);
                    return (
                      <tr key={m.id}>
                        <td><strong>{m.nama}</strong></td>
                        <td>
                          <select value={p?.guru_id ?? (p ? "" : "__tidak")} onChange={(e) => atur(m.id, { guru_id: e.target.value === "__tidak" ? null : e.target.value || null })}
                            aria-label={`Guru ${m.nama}`}>
                            <option value="__tidak">— Tidak diajarkan —</option>
                            <option value="">Diajarkan, guru belum ditentukan</option>
                            {guruAktif.map((g) => <option key={g.id} value={g.id}>{g.nama}{g.id === r?.wali_kelas_id ? " (wali kelas)" : ""}</option>)}
                          </select>
                        </td>
                        <td>
                          <input type="number" min={0} max={100} placeholder={String(m.kktp)} defaultValue={p?.kktp ?? ""} disabled={!p} aria-label={`KKTP ${m.nama}`}
                            key={p?.id ?? m.id}
                            onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (p && v !== p.kktp) atur(m.id, { kktp: v }); }} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="redup kecil-teks">KKTP kosong mengikuti nilai bawaan mapel. Mapel yang belum muncul: tambahkan atau aktifkan di menu Mata pelajaran.</p>
          </>
        )}
      </main>
    </>
  );
}
