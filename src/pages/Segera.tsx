import { useParams } from "react-router-dom";
import { Hammer } from "lucide-react";
import { KepalaHalaman, Kosong } from "../components/ui";

const FITUR: Record<string, { judul: string; fase: string }> = {
  absensi: { judul: "Absensi", fase: "Fase 2 · Harian kelas" },
  jurnal: { judul: "Jurnal mengajar", fase: "Fase 2 · Harian kelas" },
  nilai: { judul: "Nilai", fase: "Fase 3 · Nilai dan rapor" },
  rapor: { judul: "Rapor", fase: "Fase 3 · Nilai dan rapor" },
  surat: { judul: "Surat", fase: "Fase 4 · Pembinaan dan WA" },
};

export default function Segera({ judul }: { judul?: string }) {
  const { fitur = "" } = useParams();
  const f = FITUR[fitur] ?? { judul: judul ?? "Fitur", fase: "Fase 3 · Nilai dan rapor" };
  return (
    <>
      <KepalaHalaman judul={f.judul} />
      <main className="isi">
        <div className="kartu">
          <Kosong ikon={Hammer} judul="Sedang dibangun" ket={`Bagian ini hadir pada ${f.fase}. Saat ini aplikasi sedang menyiapkan data sekolah, guru, kelas, dan murid.`} />
        </div>
      </main>
    </>
  );
}
