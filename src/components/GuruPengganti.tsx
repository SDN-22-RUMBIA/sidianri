import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserCheck, X } from "lucide-react";
import { usePengguna } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import type { AksesPengganti, Rombel } from "../lib/types";
import { Isian, Lembar, Pilihan, useToast } from "./ui";

/** Kartu guru pengganti untuk satu kelas: tunjuk, lihat, batalkan. */
export function GuruPengganti({ r }: { r: Rombel }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const guru = usePengguna();
  const q = useQuery({
    queryKey: ["pengganti", r.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("akses_pengganti").select("*").eq("rombel_id", r.id).eq("dibatalkan", false)
        .gte("selesai", hariIni()).order("mulai");
      if (error) throw error;
      return (data ?? []) as AksesPengganti[];
    },
  });
  const [buka, setBuka] = useState(false);
  const [d, setD] = useState({ guru_id: "", mulai: hariIni(), selesai: hariIni(), alasan: "" });
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "–";

  async function simpan() {
    if (!d.guru_id) return kabar("Pilih guru pengganti", "salah");
    if (d.selesai < d.mulai) return kabar("Tanggal selesai harus sesudah tanggal mulai", "salah");
    const { error } = await supabase.from("akses_pengganti").insert({ rombel_id: r.id, ...d, alasan: d.alasan.trim() || null });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengganti", r.id] });
    setBuka(false);
    kabar(`${nama(d.guru_id)} menjadi guru pengganti kelas ${r.nama}`);
  }

  async function batal(a: AksesPengganti) {
    if (!(await tanya({ judul: "Batalkan guru pengganti?", isi: `${nama(a.guru_id)} tidak lagi bisa mengisi absensi dan jurnal kelas ${r.nama}.`, ya: "Batalkan", bahaya: true }))) return;
    const { error } = await supabase.from("akses_pengganti").update({ dibatalkan: true }).eq("id", a.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengganti", r.id] });
  }

  return (
    <div className="kartu" style={{ gap: 8 }}>
      <div className="kartu-judul">
        <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><UserCheck size={20} color="var(--biru)" /> Guru pengganti</h2>
        <button className="tombol kedua kecil" onClick={() => setBuka(true)}>Tunjuk</button>
      </div>
      {(q.data ?? []).length === 0 ? (
        <p className="redup kecil-teks">Bila berhalangan, tunjuk guru lain untuk mengisi absensi dan jurnal kelas ini sementara. Nilai dan rapor tetap hanya oleh wali kelas.</p>
      ) : (q.data ?? []).map((a) => (
        <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
          <div style={{ flex: 1 }}>
            <div className="tebal">{nama(a.guru_id)}</div>
            <div className="kecil-teks redup">{tanggalPanjang(a.mulai)}{a.selesai !== a.mulai ? ` – ${tanggalPanjang(a.selesai)}` : ""}{a.alasan ? ` · ${a.alasan}` : ""}</div>
          </div>
          <button className="tombol-ikon" style={{ width: 44, height: 44, background: "#fdecec", color: "var(--merah)" }} aria-label="Batalkan pengganti" onClick={() => batal(a)}><X size={18} /></button>
        </div>
      ))}
      {buka && (
        <Lembar judul={`Guru pengganti kelas ${r.nama}`} tutup={() => setBuka(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBuka(false)}>Batal</button><button className="tombol utama" onClick={simpan}>Simpan</button></>}>
          <Pilihan label="Guru pengganti" nilai={d.guru_id} ubah={(v) => setD({ ...d, guru_id: v })} kosong="— Pilih guru —"
            pilihan={(guru.data ?? []).filter((g) => g.aktif && g.id !== r.wali_kelas_id).map((g) => ({ nilai: g.id, label: g.nama }))} />
          <div className="kisi-isian dua">
            <Isian label="Mulai" type="date" value={d.mulai} onChange={(e) => setD({ ...d, mulai: e.target.value })} />
            <Isian label="Sampai" type="date" value={d.selesai} onChange={(e) => setD({ ...d, selesai: e.target.value })} />
          </div>
          <Isian label="Alasan (opsional)" value={d.alasan} onChange={(e) => setD({ ...d, alasan: e.target.value })} placeholder="mis. diklat, sakit" />
        </Lembar>
      )}
    </div>
  );
}
