// Data kepegawaian guru untuk statistik sekolah (dipakai di Akun dan Pengaturan → Akun guru).
import type { Profil } from "../lib/types";
import { Isian, Pilihan } from "./ui";

export type DataGuru = Pick<Profil, "jk" | "tanggal_lahir" | "status_pegawai" | "pendidikan" | "golongan" | "sertifikasi" | "nuptk">;
export const STATUS_PEGAWAI = ["PNS", "PPPK", "Honorer", "GTT", "Lainnya"] as const;
export const PENDIDIKAN = ["SMA", "D1", "D2", "D3", "D4", "S1", "S2", "S3"] as const;

export const ambilDataGuru = (p: Partial<Profil>): DataGuru => ({
  jk: p.jk ?? null, tanggal_lahir: p.tanggal_lahir ?? null, status_pegawai: p.status_pegawai ?? null,
  pendidikan: p.pendidikan ?? null, golongan: p.golongan ?? null, sertifikasi: p.sertifikasi ?? false, nuptk: p.nuptk ?? null,
});
export const rapikanDataGuru = (d: DataGuru): DataGuru => ({
  ...d, jk: d.jk || null, tanggal_lahir: d.tanggal_lahir || null, status_pegawai: d.status_pegawai || null,
  pendidikan: d.pendidikan || null, golongan: d.golongan?.trim() || null, nuptk: /^\d{16}$/.test(d.nuptk ?? "") ? d.nuptk : null,
});

export function IsianDataGuru({ d, ubah }: { d: DataGuru; ubah: (d: DataGuru) => void }) {
  return (
    <div className="kisi-isian dua">
      <Pilihan label="Jenis kelamin" nilai={d.jk ?? ""} ubah={(v) => ubah({ ...d, jk: (v || null) as DataGuru["jk"] })} kosong="Pilih"
        pilihan={[{ nilai: "L", label: "Laki-laki" }, { nilai: "P", label: "Perempuan" }]} />
      <Isian label="Tanggal lahir" type="date" value={d.tanggal_lahir ?? ""} onChange={(e) => ubah({ ...d, tanggal_lahir: e.target.value || null })} />
      <Pilihan label="Status kepegawaian" nilai={d.status_pegawai ?? ""} ubah={(v) => ubah({ ...d, status_pegawai: (v || null) as DataGuru["status_pegawai"] })} kosong="Pilih"
        pilihan={STATUS_PEGAWAI.map((x) => ({ nilai: x, label: x === "GTT" ? "GTT (guru tidak tetap)" : x }))} />
      <Pilihan label="Pendidikan terakhir" nilai={d.pendidikan ?? ""} ubah={(v) => ubah({ ...d, pendidikan: (v || null) as DataGuru["pendidikan"] })} kosong="Pilih"
        pilihan={PENDIDIKAN.map((x) => ({ nilai: x, label: x === "SMA" ? "SMA/sederajat" : x }))} />
      <Isian label="Golongan" value={d.golongan ?? ""} onChange={(e) => ubah({ ...d, golongan: e.target.value })} placeholder="mis. III/b atau IX" bantuan="Kosongkan bila tidak ada" />
      <Isian label="NUPTK" inputMode="numeric" value={d.nuptk ?? ""} onChange={(e) => ubah({ ...d, nuptk: e.target.value.replace(/\D/g, "").slice(0, 16) })} bantuan="16 angka; kosongkan bila belum ada" />
      <label className="saklar" style={{ alignSelf: "end", minHeight: 52 }}>
        <input type="checkbox" checked={d.sertifikasi} onChange={(e) => ubah({ ...d, sertifikasi: e.target.checked })} />Sudah bersertifikat pendidik
      </label>
    </div>
  );
}
