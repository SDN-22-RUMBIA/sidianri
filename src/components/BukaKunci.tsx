// Kartu status kunci semester per kelas: guru meminta buka kunci + alasan; kepala sekolah mengizinkan beberapa hari (menu Pantauan).
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Lock, Send, Unlock, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase, pesanGalat } from "../lib/supabase";
import { hariIni } from "../lib/tanggal";
import { useSekolah } from "../lib/data";
import { tanggalPanjang } from "../lib/format";
import type { Rombel, Semester } from "../lib/types";
import { Lembar, Pesan, useToast } from "./ui";

export type PermintaanBukaKunci = {
  id: string; rombel_id: string; semester_id: string; pemohon: string; alasan: string; hari_diminta: number;
  status: "menunggu" | "diizinkan" | "ditolak" | "dicabut"; sampai: string | null; catatan_kepsek: string | null; dibuat_pada: string;
};

export function usePermintaanBukaKunci(rid?: string, sid?: string) {
  return useQuery({
    enabled: Boolean(rid && sid),
    queryKey: ["permintaan_buka_kunci", rid, sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("permintaan_buka_kunci").select("*").eq("rombel_id", rid!).eq("semester_id", sid!)
        .order("dibuat_pada", { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as PermintaanBukaKunci[];
    },
  });
}

/** Pilihan lama izin (hari), dibatasi setelan sekolah. */
export const pilihanHari = (maks = 7) => [...new Set([1, 2, 3, 5, 7, 10, 14].filter((h) => h <= maks).concat(maks))].sort((a, b) => a - b);

/** true bila semester sudah lewat tanggal kunci otomatis. */
export const semesterTerkunci = (s?: Semester | null) => Boolean(s?.kunci_otomatis && hariIni() > s.kunci_otomatis);

export function KartuBukaKunci({ r, semester, bisaIsi }: { r?: Rombel | null; semester?: Semester | null; bisaIsi: boolean }) {
  const { isAdmin, profil } = useAuth();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const daftar = usePermintaanBukaKunci(r?.id, semester?.id);
  const sekolah = useSekolah();
  const [form, setForm] = useState<{ alasan: string; hari: number } | null>(null);
  if (!r || !semester || isAdmin || !semesterTerkunci(semester)) return null;

  const hari = hariIni();
  const izin = (daftar.data ?? []).find((x) => x.status === "diizinkan" && x.sampai && x.sampai >= hari);
  const menunggu = (daftar.data ?? []).find((x) => x.status === "menunggu");
  const ditolak = (daftar.data ?? []).find((x) => x.status === "ditolak");
  const segarkan = () => qc.invalidateQueries({ queryKey: ["permintaan_buka_kunci"] });

  async function kirim() {
    if (!form || form.alasan.trim().length < 5) return kabar("Tulis alasan yang jelas", "salah");
    const { error } = await supabase.from("permintaan_buka_kunci").insert({ rombel_id: r!.id, semester_id: semester!.id, alasan: form.alasan.trim(), hari_diminta: form.hari });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setForm(null);
    kabar("Permintaan terkirim ke kepala sekolah");
  }
  async function batal(id: string) {
    const { error } = await supabase.from("permintaan_buka_kunci").delete().eq("id", id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }

  if (izin) return (
    <Pesan jenis="berhasil">
      <Unlock size={16} style={{ verticalAlign: "-3px" }} /> Kunci semester kelas {r.nama} dibuka kepala sekolah sampai <strong>{tanggalPanjang(izin.sampai)}</strong>. Selesaikan perubahan sebelum tanggal itu.
    </Pesan>
  );
  return (
    <>
      <div className="pesan peringatan" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
        <span><Lock size={16} style={{ verticalAlign: "-3px" }} /> Data semester terkunci sejak {tanggalPanjang(semester.kunci_otomatis)}. Nilai dan rapor hanya bisa dilihat dan dicetak.</span>
        {menunggu ? (
          <span>
            Permintaan buka kunci {menunggu.hari_diminta} hari sedang menunggu kepala sekolah.{" "}
            {menunggu.pemohon === profil?.id && <button className="tombol tipis" onClick={() => batal(menunggu.id)}><Ban size={18} /> Batalkan</button>}
          </span>
        ) : (
          <>
            {ditolak && <span className="kecil-teks">Permintaan terakhir ditolak{ditolak.catatan_kepsek ? `: ${ditolak.catatan_kepsek}` : ""}.</span>}
            {bisaIsi && <button className="tombol kedua kecil" style={{ alignSelf: "flex-start" }} onClick={() => setForm({ alasan: "", hari: 3 })}><Unlock size={18} /> Minta buka kunci</button>}
          </>
        )}
      </div>
      {form && (
        <Lembar judul={`Minta buka kunci kelas ${r.nama}`} tutup={() => setForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={kirim}><Send size={18} /> Kirim permintaan</button></>}>
          <Pesan>Kepala sekolah menerima permintaan ini di menu Pantauan. Semua permintaan dan keputusan tercatat di log.</Pesan>
          <label className="isian"><span>Alasan</span>
            <textarea rows={3} value={form.alasan} onChange={(e) => setForm({ ...form, alasan: e.target.value })} placeholder="contoh: Nilai susulan 2 murid yang sakit saat SAS" /></label>
          <div className="isian"><span>Lama izin</span>
            <div className="pilih-chip">
              {pilihanHari(sekolah.data?.izin_buka_maks).map((h) => <button key={h} type="button" className={"chip" + (form.hari === h ? " terpilih" : "")} onClick={() => setForm({ ...form, hari: h })}>{h} hari</button>)}
            </div>
          </div>
        </Lembar>
      )}
    </>
  );
}

/** true bila kelas ini sedang terkunci untuk pengguna (semester lewat kunci otomatis, tanpa izin buka kunci yang berlaku; operator tidak terkunci). */
export function useKunciKelas(r?: Rombel | null, semester?: Semester | null) {
  const { isAdmin } = useAuth();
  const daftar = usePermintaanBukaKunci(r?.id, semester?.id);
  if (isAdmin || !semesterTerkunci(semester)) return false;
  const hari = hariIni();
  return !(daftar.data ?? []).some((x) => x.status === "diizinkan" && x.sampai && x.sampai >= hari);
}
