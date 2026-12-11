// Satu lembar dokumen cetak + kepala/kaki halaman (opsional, diatur di jendela pratinjau).
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";

export type IsiSlot = "" | "sekolah" | "murid" | "kelas" | "kelas_murid" | "nomor" | "halaman" | "dokumen" | "semester" | "tanggal";
export const LABEL_SLOT: Record<IsiSlot, string> = {
  "": "Kosong", sekolah: "Nama sekolah", murid: "Nama murid", kelas: "Kelas", kelas_murid: "Kelas / nama murid",
  nomor: "NISN/NIS", halaman: "Halaman x dari y", dokumen: "Judul dokumen", semester: "Semester & tahun pelajaran", tanggal: "Tanggal cetak",
};
export type Slot3 = [IsiSlot, IsiSlot, IsiSlot];
export type SetelanKK = { aktif: boolean; kepala: Slot3; kaki: Slot3 };
export const KK_BAWAAN: SetelanKK = { aktif: false, kepala: ["", "", ""], kaki: ["kelas_murid", "", "halaman"] };

/** Keterangan dokumen yang dipakai kepala/kaki (dari jendela pratinjau). */
export type InfoKK = SetelanKK & { sekolah?: string; judul?: string; kelas?: string; semester?: string };
export const KonteksKK = createContext<InfoKK | null>(null);

/** Data lembar: murid, nomor induk, kelas; `grup` = penomoran halaman per murid. */
export type MetaHalaman = { murid?: string; nomor?: string; kelas?: string; grup?: string };

/** Teks satu slot (untuk digambar di setiap kertas saat cetak/unduh PDF). */
export function teksSlot(slot: IsiSlot, kk: InfoKK, m: MetaHalaman | undefined, halaman: string): string {
  const kelas = m?.kelas ?? kk.kelas;
  switch (slot) {
    case "sekolah": return kk.sekolah ?? "";
    case "murid": return m?.murid ?? "";
    case "kelas": return kelas ?? "";
    case "kelas_murid": return [kelas, m?.murid].filter(Boolean).join(" / ");
    case "nomor": return m?.nomor ?? "";
    case "halaman": return halaman;
    case "dokumen": return kk.judul ?? "";
    case "semester": return kk.semester ?? "";
    case "tanggal": return tanggalPanjang(hariIni());
    default: return "";
  }
}

function isi(slot: IsiSlot, kk: InfoKK, m?: MetaHalaman): ReactNode {
  const kelas = m?.kelas ?? kk.kelas;
  switch (slot) {
    case "sekolah": return kk.sekolah;
    case "murid": return m?.murid;
    case "kelas": return kelas;
    case "kelas_murid": return [kelas, m?.murid].filter(Boolean).join(" / ");
    case "nomor": return m?.nomor;
    case "halaman": return <span className="kk-hal" />;
    case "dokumen": return kk.judul;
    case "semester": return kk.semester;
    case "tanggal": return tanggalPanjang(hariIni());
    default: return null;
  }
}

function Baris({ posisi, slot, kk, meta }: { posisi: "kepala" | "kaki"; slot: Slot3; kk: InfoKK; meta?: MetaHalaman }) {
  if (!slot.some(Boolean)) return null;
  return (
    <div className={"kk-baris " + posisi} aria-hidden>
      {slot.map((s, i) => <span key={i}>{isi(s, kk, meta)}</span>)}
    </div>
  );
}

export function Halaman({ children, kelas = "", meta, style }: { children: ReactNode; kelas?: string; meta?: MetaHalaman; style?: CSSProperties }) {
  const kk = useContext(KonteksKK);
  return (
    <section className={"halaman-cetak " + kelas} data-grup={meta?.grup} data-murid={meta?.murid} data-kelas={meta?.kelas} data-nomor={meta?.nomor} style={style}>
      {kk?.aktif && <Baris posisi="kepala" slot={kk.kepala} kk={kk} meta={meta} />}
      {children}
      {kk?.aktif && <Baris posisi="kaki" slot={kk.kaki} kk={kk} meta={meta} />}
    </section>
  );
}
