// Periode kerja (semester/tahun ajaran) untuk seluruh aplikasi, dan penanda bila sedang melihat arsip.
import { Link, useLocation } from "react-router-dom";
import { Archive, Check, RotateCcw } from "lucide-react";
import { useAuth } from "../lib/auth";
import { pilihPeriode, useDaftarPeriode, usePeriodeLihat } from "../lib/periode";

/** Daftar semester untuk dipilih (halaman Ganti periode). */
export function PilihPeriode() {
  const p = usePeriodeLihat();
  const daftar = useDaftarPeriode();
  const aktifId = p.aktif.semester?.id;
  if (!p.semester) return null;
  return (
    <div className="daftar-menu">
      {daftar.map(({ s, ta }) => {
        const dipilih = s.id === p.semester!.id;
        return (
          <button key={s.id} className="kartu" onClick={() => pilihPeriode(s.id === aktifId ? null : s.id)} aria-pressed={dipilih}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, textAlign: "left", cursor: "pointer",
              border: dipilih ? "2px solid var(--biru)" : "1px solid var(--garis)", background: dipilih ? "var(--biru-muda)" : "#fff" }}>
            <span style={{ flex: 1 }}>
              <strong style={{ fontSize: 17 }}>{ta?.nama ?? "?"} · Semester {s.nomor}</strong><br />
              <span className="kecil-teks redup">{s.id === aktifId ? "Semester aktif (tahun berjalan)" : "Arsip"}</span>
            </span>
            {dipilih && <Check size={24} color="var(--biru)" />}
          </button>
        );
      })}
    </div>
  );
}

/** Pita kuning di atas setiap layar selama melihat arsip. */
export function PitaArsip() {
  const p = usePeriodeLihat();
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();
  if (!p.arsip || pathname === "/periode") return null;
  return (
    <div className="pita-arsip" role="status">
      <Archive size={18} style={{ flex: "none" }} />
      <span style={{ flex: 1 }}>
        <strong>Arsip {p.tahunAjaran?.nama} · Semester {p.semester?.nomor}</strong>
        <span className="sembunyi-hp"> · {isAdmin ? "admin masih bisa mengubah" : "hanya untuk dilihat dan dicetak"}</span>
      </span>
      <Link to="/periode" className="tautan-pita">Ganti</Link>
      <button className="tautan-pita" onClick={() => pilihPeriode(null)}><RotateCcw size={14} /> Semester aktif</button>
    </div>
  );
}
