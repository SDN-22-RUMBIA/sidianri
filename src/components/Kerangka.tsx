import { Suspense } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, ClipboardCheck, Home, PencilLine, UserCircle } from "lucide-react";
import { Memuat, PengirimAntrean } from "./ui";
import { PenjagaGalat } from "./PenjagaGalat";
import { PengumumanPopup } from "./PengumumanPopup";
import { PenyediaTur } from "./Tur";
import { PitaArsip } from "./PilihPeriode";
import { Sidebar } from "./Sidebar";

const MENU = [
  { ke: "/", label: "Beranda", ikon: Home, akhir: true },
  { ke: "/jurnal", label: "Jurnal", ikon: BookOpen },
  { ke: "/absensi", label: "Absensi", ikon: ClipboardCheck, tengah: true },
  { ke: "/nilai", label: "Nilai", ikon: PencilLine },
  { ke: "/akun", label: "Akun", ikon: UserCircle },
];

/** Kerangka setelah masuk: isi halaman + navigasi bawah (HP) / samping (laptop). */
export function Kerangka() {
  const lokasi = useLocation();
  return (
    <PenyediaTur>
    <div className="app">
      <PengirimAntrean />
      <PengumumanPopup />
      <PitaArsip />
      <Sidebar />
      <PenjagaGalat key={lokasi.pathname}>
        <Suspense fallback={<Memuat />}><Outlet /></Suspense>
      </PenjagaGalat>
      <nav className="nav-bawah" aria-label="Menu utama">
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
