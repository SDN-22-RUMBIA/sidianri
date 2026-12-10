// Pilihan rentang rekap yang sama untuk semua layar: bulanan, pekanan, triwulan, semester, atau rentang tanggal bebas.
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { akhirBulan, awalBulan, geser, hariIni, keDate } from "../lib/tanggal";
import type { Semester } from "../lib/types";

export type JenisRentang = "bulan" | "pekan" | "triwulan" | "semester" | "rentang";
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const tanggalPendek = (t: string) => { const [y, m, d] = t.split("-").map(Number); return `${d} ${["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][m - 1]} ${y}`; };

export function useRentang(semester?: Semester | null, awal?: { bulan?: string }) {
  const [jenis, setJenis] = useState<JenisRentang>("bulan");
  const [bulan, setBulan] = useState(awal?.bulan ?? hariIni().slice(0, 7));
  const [tglPekan, setTglPekan] = useState(hariIni());
  const [rentang, setRentang] = useState({ dari: awalBulan(hariIni()), sampai: hariIni() });
  const batas = useMemo(() => {
    if (jenis === "pekan") {
      const d = keDate(tglPekan); const senin = geser(tglPekan, -((d.getDay() + 6) % 7));
      return { dari: senin, sampai: geser(senin, 6), label: `pekan ${tanggalPendek(senin)} – ${tanggalPendek(geser(senin, 5))}` };
    }
    if (jenis === "triwulan") {
      const [y, m] = bulan.split("-").map(Number);
      const akhirM = new Date(y, m + 1, 0);
      const sampai = `${akhirM.getFullYear()}-${String(akhirM.getMonth() + 1).padStart(2, "0")}-${String(akhirM.getDate()).padStart(2, "0")}`;
      return { dari: `${bulan}-01`, sampai, label: `triwulan ${BULAN[m - 1]} – ${BULAN[(m + 1) % 12]} ${akhirM.getFullYear()}` };
    }
    if (jenis === "semester" && semester) return { dari: semester.tanggal_mulai ?? `${bulan}-01`, sampai: semester.tanggal_selesai ?? hariIni(), label: `semester ${semester.nomor}` };
    if (jenis === "rentang") return { dari: rentang.dari, sampai: rentang.sampai, label: `${tanggalPendek(rentang.dari)} – ${tanggalPendek(rentang.sampai)}` };
    const [y, m] = bulan.split("-").map(Number);
    return { dari: `${bulan}-01`, sampai: akhirBulan(`${bulan}-01`), label: `${BULAN[m - 1]} ${y}` };
  }, [jenis, tglPekan, bulan, semester, rentang]);
  return { jenis, setJenis, bulan, setBulan, tglPekan, setTglPekan, rentang, setRentang, batas };
}

export function PilihRentang({ r, tombol, tanpaSemester }: { r: ReturnType<typeof useRentang>; tombol?: ReactNode; tanpaSemester?: boolean }) {
  const hari = hariIni();
  const jenisAda = ([["bulan", "Bulanan"], ["pekan", "Pekanan"], ["triwulan", "Triwulan"], ["semester", "Semester"], ["rentang", "Rentang tanggal"]] as const)
    .filter(([k]) => !(tanpaSemester && k === "semester"));
  return (
    <>
      <div className="pilih-chip">
        {jenisAda.map(([k, l]) => (
          <button key={k} className={"chip" + (r.jenis === k ? " terpilih" : "")} onClick={() => r.setJenis(k)}>{l}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
        {(r.jenis === "bulan" || r.jenis === "triwulan") && (
          <label className="isian" style={{ flex: "1 1 200px", minWidth: 0 }}>
            <span>{r.jenis === "bulan" ? "Bulan" : "Mulai bulan"}</span>
            <input type="month" value={r.bulan} onChange={(e) => e.target.value && r.setBulan(e.target.value)} />
          </label>
        )}
        {r.jenis === "pekan" && (
          <label className="isian" style={{ flex: "1 1 200px", minWidth: 0 }}>
            <span>Tanggal di pekan itu</span>
            <input type="date" value={r.tglPekan} max={hari} onChange={(e) => e.target.value && r.setTglPekan(e.target.value)} />
          </label>
        )}
        {r.jenis === "rentang" && (<>
          <label className="isian" style={{ flex: "1 1 140px", minWidth: 0 }}><span>Dari</span>
            <input type="date" value={r.rentang.dari} max={r.rentang.sampai} onChange={(e) => e.target.value && r.setRentang({ ...r.rentang, dari: e.target.value })} /></label>
          <label className="isian" style={{ flex: "1 1 140px", minWidth: 0 }}><span>Sampai</span>
            <input type="date" value={r.rentang.sampai} min={r.rentang.dari} onChange={(e) => e.target.value && r.setRentang({ ...r.rentang, sampai: e.target.value })} /></label>
        </>)}
        {tombol && <div style={{ display: "flex", gap: 8, flex: "1 1 220px" }}>{tombol}</div>}
      </div>
    </>
  );
}
