import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { inisial, urutNama } from "../lib/format";
import type { AnggotaRombel, Rombel, Siswa } from "../lib/types";
import { Cari, Kosong } from "./ui";

export type BarisMurid = Siswa & { rombel?: string; rombel_id?: string; no_absen?: number | null };

/** Gabungkan siswa dengan rombel tahun berjalan. */
export function gabungMurid(siswa: Siswa[], anggota: AnggotaRombel[], rombel: Rombel[]): BarisMurid[] {
  const r = new Map(rombel.map((x) => [x.id, x]));
  const a = new Map<string, AnggotaRombel>();
  anggota.forEach((x) => r.has(x.rombel_id) && a.set(x.siswa_id, x));
  return siswa.map((s) => {
    const ag = a.get(s.id);
    return { ...s, rombel: ag ? r.get(ag.rombel_id)?.nama : undefined, rombel_id: ag?.rombel_id, no_absen: ag?.no_absen ?? null };
  });
}

export function DaftarMurid({ data, pilih, tampilRombel = true }: { data: BarisMurid[]; pilih: (s: BarisMurid) => void; tampilRombel?: boolean }) {
  const [cari, setCari] = useState("");
  const daftar = useMemo(() => {
    const c = cari.toLowerCase();
    return data
      .filter((s) => !c || s.nama.toLowerCase().includes(c) || (s.nisn ?? "").includes(c) || (s.nis ?? "").includes(c))
      .sort((a, b) => (a.no_absen ?? 999) - (b.no_absen ?? 999) || urutNama(a, b));
  }, [data, cari]);

  return (
    <>
      <Cari nilai={cari} ubah={setCari} placeholder="Cari nama, NISN, atau NIS…" />
      {daftar.length === 0 ? (
        <Kosong ikon={Users} judul={cari ? "Tidak ditemukan" : "Belum ada murid"} />
      ) : (
        <div className="daftar-menu">
          {daftar.slice(0, 500).map((s) => (
            <button key={s.id} className="baris-orang" onClick={() => pilih(s)}>
              <span className={"inisial" + (s.jk === "P" ? " p" : "")}>{s.no_absen ?? inisial(s.nama)}</span>
              <span className="teks">
                <div className="nama">{s.nama}</div>
                <div className="ket">
                  NISN {s.nisn ?? "–"}
                  {tampilRombel && ` · ${s.rombel ? "Kelas " + s.rombel : "Belum ada rombel"}`}
                </div>
              </span>
              {s.status !== "aktif" && <span className="lencana abu">{s.status}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
