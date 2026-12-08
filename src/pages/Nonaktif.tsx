import { LogOut, UserX } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Kosong } from "../components/ui";

export default function Nonaktif() {
  const { keluar, profil } = useAuth();
  return (
    <div className="isi" style={{ justifyContent: "center", minHeight: "100dvh" }}>
      <div className="kartu">
        <Kosong
          ikon={UserX}
          judul="Akun belum aktif"
          ket={`Akun ${profil?.email ?? ""} belum diberi peran oleh operator sekolah. Hubungi operator, lalu buka aplikasi ini lagi.`}
          aksi={<button className="tombol kedua" onClick={keluar}><LogOut size={20} /> Keluar</button>}
        />
      </div>
    </div>
  );
}
