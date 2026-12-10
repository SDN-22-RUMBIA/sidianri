// Kepala sekolah/operator: permintaan buka kunci semester dari guru, izinkan beberapa hari, tolak, atau cabut. Tercatat di log.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Unlock, X } from "lucide-react";
import { supabase, pesanGalat } from "../lib/supabase";
import { usePengguna, useRombel } from "../lib/data";
import { hariIni } from "../lib/tanggal";
import { useSekolah } from "../lib/data";
import { tanggalPanjang } from "../lib/format";
import type { Semester } from "../lib/types";
import { pilihanHari, type PermintaanBukaKunci } from "./BukaKunci";
import { Lembar, Pesan, useToast } from "./ui";

export function PermintaanKunciPimpinan({ semester }: { semester: Semester | null }) {
  const sekolah = useSekolah();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const guru = usePengguna();
  const rombel = useRombel();
  const [putus, setPutus] = useState<{ p: PermintaanBukaKunci; aksi: "izinkan" | "tolak"; hari: number; catatan: string } | null>(null);
  const daftar = useQuery({
    enabled: Boolean(semester),
    queryKey: ["permintaan_buka_kunci", "pimpinan", semester?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("permintaan_buka_kunci").select("*").eq("semester_id", semester!.id).order("dibuat_pada", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as PermintaanBukaKunci[];
    },
  });
  const hari = hariIni();
  const menunggu = (daftar.data ?? []).filter((x) => x.status === "menunggu");
  const berlaku = (daftar.data ?? []).filter((x) => x.status === "diizinkan" && x.sampai && x.sampai >= hari);
  if (!menunggu.length && !berlaku.length) return null;
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "Guru";
  const kelas = (id: string) => rombel.data?.find((r) => r.id === id)?.nama ?? "";

  async function jalankan(p: PermintaanBukaKunci, aksi: "izinkan" | "tolak" | "cabut", hariIzin?: number, catatan?: string) {
    const { error } = await supabase.rpc("putuskan_buka_kunci", { p_id: p.id, aksi, hari: hariIzin ?? null, catatan: catatan ?? null });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["permintaan_buka_kunci"] });
    setPutus(null);
    kabar(aksi === "izinkan" ? `Kunci kelas ${kelas(p.rombel_id)} dibuka ${hariIzin} hari` : aksi === "tolak" ? "Permintaan ditolak" : "Izin dicabut");
  }

  return (
    <div className="kartu menonjol" style={{ gap: 10 }}>
      <div className="kartu-judul"><h2><Unlock size={20} style={{ verticalAlign: "-3px" }} /> Permintaan buka kunci</h2>
        {menunggu.length > 0 && <span className="lencana merah">{menunggu.length} menunggu</span>}</div>
      {menunggu.map((p) => (
        <div key={p.id} style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid var(--garis)", paddingTop: 10 }}>
          <div><strong>Kelas {kelas(p.rombel_id)}</strong> · {nama(p.pemohon)} · minta {p.hari_diminta} hari</div>
          <div className="kecil-teks">“{p.alasan}”</div>
          <div className="baris-tombol">
            <button className="tombol utama kecil" onClick={() => setPutus({ p, aksi: "izinkan", hari: p.hari_diminta, catatan: "" })}><Check size={18} /> Izinkan</button>
            <button className="tombol kedua kecil" onClick={() => setPutus({ p, aksi: "tolak", hari: 0, catatan: "" })}><X size={18} /> Tolak</button>
          </div>
        </div>
      ))}
      {berlaku.map((p) => (
        <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid var(--garis)", paddingTop: 10 }}>
          <span style={{ flex: 1 }}>Kelas {kelas(p.rombel_id)} terbuka sampai <strong>{tanggalPanjang(p.sampai)}</strong> <span className="kecil-teks redup">({nama(p.pemohon)})</span></span>
          <button className="tombol tipis" onClick={() => jalankan(p, "cabut")}>Cabut</button>
        </div>
      ))}
      {putus && (
        <Lembar judul={putus.aksi === "izinkan" ? `Izinkan buka kunci kelas ${kelas(putus.p.rombel_id)}` : "Tolak permintaan"} tutup={() => setPutus(null)}
          kaki={<><button className="tombol kedua" onClick={() => setPutus(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={() => jalankan(putus.p, putus.aksi, putus.hari || undefined, putus.catatan)}><X size={18} /> {putus.aksi === "izinkan" ? "Izinkan" : "Tolak"}</button></>}>
          <Pesan>Alasan guru: “{putus.p.alasan}”</Pesan>
          {putus.aksi === "izinkan" && (
            <div className="isian"><span>Lama izin (mulai hari ini)</span>
              <div className="pilih-chip">
                {pilihanHari(sekolah.data?.izin_buka_maks).map((h) => <button key={h} type="button" className={"chip" + (putus.hari === h ? " terpilih" : "")} onClick={() => setPutus({ ...putus, hari: h })}>{h} hari</button>)}
              </div>
            </div>
          )}
          <label className="isian"><span>Catatan untuk guru (boleh kosong)</span>
            <textarea rows={2} value={putus.catatan} onChange={(e) => setPutus({ ...putus, catatan: e.target.value })} /></label>
        </Lembar>
      )}
    </div>
  );
}
