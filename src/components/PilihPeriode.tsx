// Pilih semester/tahun ajaran yang ingin dilihat. Semester lama = arsip: tetap bisa dibuka dan dicetak,
// tetapi hanya admin yang bisa mengubah (aturan kunci semester di basis data).
import { Archive, History, RotateCcw } from "lucide-react";
import { useAuth } from "../lib/auth";
import { pilihPeriode, useDaftarPeriode, usePeriodeLihat } from "../lib/periode";

export function PilihPeriode() {
  const { isAdmin } = useAuth();
  const p = usePeriodeLihat();
  const daftar = useDaftarPeriode();
  if (daftar.length < 2 || !p.semester) return null;
  const aktifId = p.aktif.semester?.id;
  return (
    <div className="kartu" style={{ gap: 8, padding: 12, borderLeft: p.arsip ? "5px solid var(--pelita)" : undefined, background: p.arsip ? "#FFF8E8" : undefined }}>
      <label className="isian" style={{ margin: 0 }}>
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}><History size={18} /> Periode yang dilihat</span>
        <select value={p.semester.id} onChange={(e) => pilihPeriode(e.target.value === aktifId ? null : e.target.value)}>
          {daftar.map(({ s, ta }) => (
            <option key={s.id} value={s.id}>{ta?.nama ?? "?"} · Semester {s.nomor}{s.id === aktifId ? " (aktif)" : ""}</option>
          ))}
        </select>
      </label>
      {p.arsip && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Archive size={18} color="#C2620C" />
          <span className="kecil-teks" style={{ flex: 1, minWidth: 200 }}>
            Anda melihat <strong>arsip</strong>. Kelas, murid, nilai, dan rapor periode ini tetap bisa dibuka dan dicetak{isAdmin ? "; sebagai admin Anda masih bisa mengubahnya" : ", biasanya sudah terkunci, jadi perubahan hanya oleh admin atau dengan izin buka kunci"}.
          </span>
          <button className="tombol kedua kecil" onClick={() => pilihPeriode(null)}><RotateCcw size={16} /> Kembali ke semester aktif</button>
        </div>
      )}
    </div>
  );
}
