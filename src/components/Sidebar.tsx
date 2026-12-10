// Sidebar laptop/desktop: menu berkelompok (accordion, satu kelompok terbuka), bisa diciutkan (muncul saat disentuh kursor).
import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  BookOpenCheck, CalendarCheck2, ChevronDown, Crown, Home, LifeBuoy, LogOut, PanelLeftClose, PanelLeftOpen, Settings, UserCircle, Users,
  type LucideIcon,
} from "lucide-react";
import { GRUP, useMenuSaya, type Grup } from "../lib/menu";
import { useAuth } from "../lib/auth";
import { jumlahMenunggu } from "../lib/antrean";
import { Logo } from "./Logo";
import { IkonWarna } from "./IkonWarna";
import { useToast } from "./ui";

const IKON_GRUP: Record<Grup, LucideIcon> = {
  harian: CalendarCheck2, rapor: BookOpenCheck, murid: Users, pimpinan: Crown, pengaturan: Settings, bantuan: LifeBuoy,
};
const SIMPAN = "sidianri-sidebar-ciut";

/** Apakah tautan menu cocok dengan alamat sekarang (termasuk ?tab=). */
function cocok(ke: string, path: string, search: string) {
  const [p, q] = ke.split("?");
  if (q) return path === p && search.includes(q);
  if (p === "/pengaturan") return path === "/pengaturan" || (path.startsWith("/pengaturan/") && !["/pengaturan/log", "/pengaturan/kenaikan"].some((x) => path.startsWith(x)));
  return path === p || path.startsWith(p + "/");
}

export function Sidebar() {
  const menu = useMenuSaya();
  const { profil, keluar } = useAuth();
  const { tanya } = useToast();
  const { pathname, search } = useLocation();
  const [ciut, setCiut] = useState(() => { try { return localStorage.getItem(SIMPAN) === "1"; } catch { return false; } });
  const grupAktif = useMemo(() => menu.find((m) => cocok(m.ke, pathname, search) && !(m.ke === "/absensi" && search.includes("tab=pengganti")))?.grup ?? null, [menu, pathname, search]);
  const [buka, setBuka] = useState<Grup | null>(grupAktif);
  useEffect(() => { if (grupAktif) setBuka(grupAktif); }, [grupAktif]);
  useEffect(() => {
    try { localStorage.setItem(SIMPAN, ciut ? "1" : "0"); } catch { /* abaikan */ }
    document.documentElement.classList.toggle("sidebar-ciut", ciut);
  }, [ciut]);

  const kelompok = GRUP.map((g) => ({ ...g, isi: menu.filter((m) => m.grup === g.id) })).filter((g) => g.isi.length);
  const nama = (profil?.nama ?? "").split(",")[0].trim();

  return (
    <aside className={"sidebar" + (ciut ? " ciut" : "")} aria-label="Menu samping">
      <div className="sb-atas">
        <Link to="/" className="sb-merek" aria-label="Beranda SIDIANRI">
          <Logo ukuran={38} />
          <span className="sb-teks">si<span className="dian">dian</span>ri</span>
        </Link>
        <button className="sb-ciut" onClick={() => setCiut((c) => !c)} aria-label={ciut ? "Lebarkan menu" : "Ciutkan menu"} title={ciut ? "Lebarkan menu" : "Ciutkan menu"}>
          {ciut ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
      </div>

      <nav className="sb-gulir">
        <NavLink to="/" end className={({ isActive }) => "sb-utama" + (isActive ? " aktif" : "")} title="Beranda">
          <Home size={21} /><span className="sb-teks">Beranda</span>
        </NavLink>
        {kelompok.map((g) => {
          const Ikon = IKON_GRUP[g.id];
          const terbuka = buka === g.id;
          return (
            <div key={g.id} className={"sb-grup" + (terbuka ? " buka" : "") + (grupAktif === g.id ? " berisi-aktif" : "")}>
              <button className="sb-kepala" data-tur={g.id === "harian" ? "nav-absensi" : undefined} onClick={() => setBuka(terbuka ? null : g.id)} aria-expanded={terbuka} title={g.label}>
                <Ikon size={21} />
                <span className="sb-teks">{g.label}</span>
                <ChevronDown size={18} className="sb-panah" />
              </button>
              <div className="sb-isi">
                <div className="sb-isi-dalam">
                  {g.isi.map((m) => (
                    <Link key={m.ke} to={m.ke} className={"sb-item" + (cocok(m.ke, pathname, search) && !(m.ke === "/absensi" && search.includes("tab=pengganti")) ? " aktif" : "")} title={m.label}>
                      <IkonWarna nama={m.ikon} ukuran={26} bayangan={false} />
                      <span className="sb-teks">{m.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="sb-kaki">
        <NavLink to="/akun" data-tur="nav-akun" className={({ isActive }) => "sb-utama" + (isActive ? " aktif" : "")} title="Akun saya">
          <UserCircle size={21} /><span className="sb-teks sb-akun">{nama || "Akun saya"}</span>
        </NavLink>
        <button className="sb-utama" title="Keluar"
          onClick={async () => { if (await tanya({ judul: "Keluar dari akun?", isi: jumlahMenunggu(profil?.id) ? `Masih ada ${jumlahMenunggu(profil?.id)} data yang belum terkirim. Data itu tetap tersimpan di HP ini dan terkirim setelah Anda masuk lagi.` : "Anda perlu memasukkan email dan kata sandi lagi untuk masuk.", ya: "Keluar", bahaya: true })) keluar(); }}>
          <LogOut size={21} /><span className="sb-teks">Keluar</span>
        </button>
      </div>
    </aside>
  );
}
