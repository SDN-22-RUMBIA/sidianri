// Pantauan: keterisian jurnal per guru pekan ini, dan catatan kepala sekolah pada jurnal.
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { useMapel, usePengguna, useRombel } from "../lib/data";
import { geser, hariIni, keDate } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import type { Jurnal } from "../lib/types";
import { Lembar, useToast } from "./ui";

export function JurnalGuruPekan({ tahunAjaranId, hariPekan }: { tahunAjaranId?: string; hariPekan: string[] }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const guru = usePengguna();
  const rombel = useRombel(tahunAjaranId);
  const mapel = useMapel();
  const hari = hariIni();
  const senin = geser(hari, -((keDate(hari).getDay() + 6) % 7));
  const q = useQuery({
    queryKey: ["jurnal-pekan-guru", senin, hari],
    queryFn: async () => {
      const { data, error } = await supabase.from("jurnal_mengajar").select("*").gte("tanggal", senin).lte("tanggal", hari).order("tanggal", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as Jurnal[];
    },
  });
  const [buka, setBuka] = useState<string | null>(null);
  const [catatan, setCatatan] = useState<{ j: Jurnal; teks: string } | null>(null);

  const perGuru = useMemo(() => {
    const aktif = (guru.data ?? []).filter((g) => g.aktif && g.peran.some((p) => p === "wali_kelas" || p === "guru_mapel"));
    return aktif.map((g) => {
      const milik = (q.data ?? []).filter((j) => j.guru_id === g.id);
      const hariIsi = new Set(milik.map((j) => j.tanggal).filter((t) => hariPekan.includes(t)));
      return { g, milik, hariIsi: hariIsi.size };
    }).sort((a, b) => a.hariIsi - b.hariIsi || a.g.nama.localeCompare(b.g.nama));
  }, [guru.data, q.data, hariPekan]);

  const namaRombel = (id: string) => rombel.data?.find((r) => r.id === id)?.nama ?? "";
  const namaMapel = (id: string | null) => (id ? mapel.data?.find((m) => m.id === id)?.nama ?? "" : "");

  async function simpanCatatan() {
    if (!catatan) return;
    const { error } = await supabase.rpc("catat_jurnal_kepsek", { p_id: catatan.j.id, p_catatan: catatan.teks });
    if (error) return kabar(pesanGalat(error), "salah");
    kabar("Catatan tersimpan; guru melihatnya di Jurnal", "berhasil");
    setCatatan(null);
    qc.invalidateQueries({ queryKey: ["jurnal-pekan-guru"] });
  }

  return (
    <div className="kartu">
      <h2>Jurnal mengajar per guru · pekan ini</h2>
      <p className="kecil-teks redup" style={{ margin: 0 }}>Hari terisi dari {hariPekan.length} hari sekolah sejak Senin. Ketuk nama guru untuk membaca jurnalnya dan memberi catatan.</p>
      <div className="daftar-menu">
        {perGuru.map(({ g, milik, hariIsi }) => {
          const p = hariPekan.length ? Math.round((hariIsi / hariPekan.length) * 100) : 0;
          return (
            <div key={g.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
              <button className="tombol tipis penuh" style={{ justifyContent: "space-between", minHeight: 44 }} onClick={() => setBuka(buka === g.id ? null : g.id)} aria-expanded={buka === g.id}>
                <span style={{ textAlign: "left" }}>{g.nama}</span>
                <span className={"lencana " + (p >= 80 ? "hijau" : p >= 40 ? "oranye" : "merah")}>{hariIsi}/{hariPekan.length} hari · {milik.length} entri</span>
              </button>
              {buka === g.id && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "6px 4px" }}>
                  {!milik.length && <span className="kecil-teks redup">Belum ada jurnal pekan ini.</span>}
                  {milik.map((j) => (
                    <div key={j.id} className="kartu" style={{ padding: 10, gap: 4, boxShadow: "none", border: "1px solid var(--garis)" }}>
                      <strong style={{ fontSize: 14 }}>{tanggalPanjang(j.tanggal, true)} · {namaRombel(j.rombel_id)}{j.jam_ke ? ` · jam ${j.jam_ke}` : ""}{namaMapel(j.mapel_id) ? ` · ${namaMapel(j.mapel_id)}` : ""}</strong>
                      {j.tp && <span className="kecil-teks">Materi/TP: {j.tp}</span>}
                      {j.kegiatan && <span className="kecil-teks">Kegiatan: {j.kegiatan}</span>}
                      {j.refleksi && <span className="kecil-teks">Refleksi: {j.refleksi}</span>}
                      {j.kendala && <span className="kecil-teks">Kendala: {j.kendala}</span>}
                      {j.catatan_kepsek && <span className="kecil-teks" style={{ color: "var(--biru)" }}>Catatan Anda: {j.catatan_kepsek}</span>}
                      <button className="tombol kedua kecil" style={{ alignSelf: "flex-start" }} onClick={() => setCatatan({ j, teks: j.catatan_kepsek ?? "" })}>
                        <MessageSquareText size={16} /> {j.catatan_kepsek ? "Ubah catatan" : "Beri catatan"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {catatan && (
        <Lembar judul="Catatan kepala sekolah" tutup={() => setCatatan(null)}
          kaki={<><button className="tombol kedua" onClick={() => setCatatan(null)}>Batal</button><button className="tombol utama" onClick={simpanCatatan}>Simpan</button></>}>
          <p className="kecil-teks redup" style={{ margin: 0 }}>Catatan tampil di jurnal guru dan ikut tercetak di rekap jurnal. Kosongkan untuk menghapus.</p>
          <label className="isian"><span>Catatan</span>
            <textarea value={catatan.teks} maxLength={500} onChange={(e) => setCatatan({ ...catatan, teks: e.target.value })} placeholder="Contoh: Refleksi sudah baik. Tambahkan tindak lanjut untuk murid yang belum tuntas." /></label>
        </Lembar>
      )}
    </div>
  );
}
