import { NavLink, Outlet } from "react-router-dom";
import { BookOpen, ClipboardCheck, Home, PencilLine, UserCircle } from "lucide-react";
import { Logo } from "./Logo";
import { PengirimAntrean } from "./ui";
import { PengumumanPopup } from "./PengumumanPopup";
import { PenyediaTur } from "./Tur";
import { PitaArsip } from "./PilihPeriode";

const MENU = [
  { ke: "/", label: "Beranda", ikon: Home, akhir: true },
  { ke: "/jurnal", label: "Jurnal", ikon: BookOpen },
  { ke: "/absensi", label: "Absensi", ikon: ClipboardCheck, tengah: true },
  { ke: "/nilai", label: "Nilai", ikon: PencilLine },
  { ke: "/akun", label: "Akun", ikon: UserCircle },
];

/** Kerangka setelah masuk: isi halaman + navigasi bawah (HP) / samping (laptop). */
export function Kerangka() {
  return (
    <PenyediaTur>
    <div className="app">
      <PengirimAntrean />
      <PengumumanPopup />
      <PitaArsip />
      <Outlet />
      <nav className="nav-bawah" aria-label="Menu utama">
        <div className="nav-logo"><Logo ukuran={44} /></div>
        {MENU.map(({ ke, label, ikon: Ikon, akhir, tengah }) => (
          <NavLink key={ke} to={ke} end={akhir} data-tur={`nav-${label.toLowerCase()}`} className={({ isActive }) => (tengah ? "nav-tengah " : "") + (isActive ? "aktif" : "")}>
            {tengah ? <span className="bulat"><Ikon size={30} strokeWidth={2.2} /></span> : <Ikon size={25} strokeWidth={2.1} />}
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
    </PenyediaTur>
  );
}
