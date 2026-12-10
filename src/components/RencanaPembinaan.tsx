// Rencana pembinaan per murid per tahun ajaran: jenis masalah, tujuan, rencana tindakan, status Aktif/Selesai. Rahasia; tidak dikirim lewat WA.
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus, Save } from "lucide-react";
import { usePeriodeAktif } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { LABEL_MASALAH, type RencanaPembinaan } from "../lib/types";
import { useToast } from "./ui";

export function useRencanaPembinaan(siswaId?: string) {
  const { tahunAjaran } = usePeriodeAktif();
  return useQuery({
    enabled: Boolean(siswaId && tahunAjaran),
    queryKey: ["rencana_pembinaan", siswaId, tahunAjaran?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("rencana_pembinaan").select("*").eq("siswa_id", siswaId!).eq("tahun_ajaran_id", tahunAjaran!.id).maybeSingle();
      if (error) throw error;
      return data as RencanaPembinaan | null;
    },
  });
}

export function RencanaMurid({ siswaId, boleh }: { siswaId: string; boleh: boolean }) {
  const { tahunAjaran } = usePeriodeAktif();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const q = useRencanaPembinaan(siswaId);
  const [d, setD] = useState<Partial<RencanaPembinaan>>({ masalah: [], status: "aktif" });
  const [ubah, setUbah] = useState(false);
  useEffect(() => { setD(q.data ?? { masalah: [], status: "aktif" }); setUbah(false); }, [q.data]);

  async function simpan() {
    if (!tahunAjaran) return;
    const { error } = await supabase.from("rencana_pembinaan").upsert({
      siswa_id: siswaId, tahun_ajaran_id: tahunAjaran.id, masalah: d.masalah ?? [], tujuan: d.tujuan?.trim() || null, rencana: d.rencana?.trim() || null, status: d.status ?? "aktif",
    }, { onConflict: "siswa_id,tahun_ajaran_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rencana_pembinaan"] });
    setUbah(false);
    kabar("Rencana pembinaan tersimpan");
  }
  const tgl = (k: string) => setD({ ...d, masalah: d.masalah?.includes(k) ? d.masalah.filter((x) => x !== k) : [...(d.masalah ?? []), k] });

  if (!ubah) {
    return (
      <div className="kartu" style={{ gap: 6, border: "1.5px solid var(--garis)" }}>
        <div className="kartu-judul">
          <h2 style={{ fontSize: 16, display: "flex", gap: 6, alignItems: "center" }}><ClipboardList size={18} /> Rencana pembinaan {tahunAjaran?.nama}</h2>
          {q.data && <span className={"lencana " + (q.data.status === "aktif" ? "oranye" : "hijau")}>{q.data.status === "aktif" ? "Aktif" : "Selesai"}</span>}
        </div>
        {!q.data ? <p className="kecil-teks redup">Belum ada rencana. Isi jenis masalah, tujuan, dan rencana tindakan bila murid ini perlu dibina.</p> : (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{q.data.masalah.map((k) => <span key={k} className="lencana biru">{LABEL_MASALAH[k]}</span>)}</div>
            {q.data.tujuan && <div className="kecil-teks"><strong>Tujuan:</strong> {q.data.tujuan}</div>}
            {q.data.rencana && <div className="kecil-teks" style={{ whiteSpace: "pre-wrap" }}><strong>Rencana:</strong> {q.data.rencana}</div>}
          </>
        )}
        {boleh && <button className="tombol kedua kecil" style={{ alignSelf: "flex-start" }} onClick={() => setUbah(true)}><Plus size={18} /> {q.data ? "Ubah rencana" : "Buat rencana"}</button>}
      </div>
    );
  }
  return (
    <div className="kartu" style={{ gap: 8, border: "1.5px solid var(--biru)" }}>
      <h2 style={{ fontSize: 16 }}>Rencana pembinaan {tahunAjaran?.nama}</h2>
      <div className="isian"><span>Jenis masalah</span>
        <div className="pilih-chip">
          {Object.entries(LABEL_MASALAH).map(([k, l]) => <button key={k} type="button" className={"chip" + (d.masalah?.includes(k) ? " terpilih" : "")} onClick={() => tgl(k)}>{l}</button>)}
        </div>
      </div>
      <label className="isian"><span>Tujuan pembinaan</span><textarea rows={2} value={d.tujuan ?? ""} onChange={(e) => setD({ ...d, tujuan: e.target.value })} placeholder="contoh: Kehadiran murid kembali teratur" /></label>
      <label className="isian"><span>Rencana tindakan</span><textarea rows={3} value={d.rencana ?? ""} onChange={(e) => setD({ ...d, rencana: e.target.value })} placeholder="contoh: Konseling mingguan, kunjungan rumah, komunikasi dengan orang tua" /></label>
      <div className="pilih-chip">
        {(["aktif", "selesai"] as const).map((k) => <button key={k} type="button" className={"chip" + (d.status === k ? " terpilih" : "")} onClick={() => setD({ ...d, status: k })}>{k === "aktif" ? "Aktif" : "Selesai"}</button>)}
      </div>
      <div className="baris-tombol">
        <button className="tombol kedua kecil" onClick={() => { setD(q.data ?? { masalah: [], status: "aktif" }); setUbah(false); }}>Batal</button>
        <button className="tombol utama kecil" onClick={simpan}><Save size={18} /> Simpan rencana</button>
      </div>
    </div>
  );
}
