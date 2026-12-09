import { NavLink, Outlet } from "react-router-dom";
import { Home, Printer, Settings, UserCircle, Users } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Logo } from "./Logo";
import { PengirimAntrean } from "./ui";
import { PengumumanPopup } from "./PengumumanPopup";

/** Kerangka setelah masuk: isi halaman + navigasi bawah (HP) / samping (laptop). */
export function Kerangka() {
  const { isAdmin, isPimpinan } = useAuth();
  const menu = [
    { ke: "/", label: "Beranda", ikon: Home, akhir: true },
    { ke: "/kelas", label: isPimpinan ? "Murid" : "Kelas", ikon: Users },
    { ke: "/cetak", label: "Cetak", ikon: Printer },
    ...(isAdmin ? [{ ke: "/pengaturan", label: "Pengaturan", ikon: Settings }] : []),
    { ke: "/akun", label: "Akun", ikon: UserCircle },
  ];
  return (
    <div className="app">
      <PengirimAntrean />
      <PengumumanPopup />
      <Outlet />
      <nav className="nav-bawah" style={{ ["--kolom" as string]: menu.length }} aria-label="Menu utama">
        <div className="nav-logo"><Logo ukuran={44} /></div>
        {menu.map(({ ke, label, ikon: Ikon, akhir }) => (
          <NavLink key={ke} to={ke} end={akhir} className={({ isActive }) => (isActive ? "aktif" : "")}>
            <Ikon size={24} strokeWidth={2.2} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
