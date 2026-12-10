import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWatermark } from "../lib/watermark";
import { PengaturWatermark } from "../components/PengaturWatermark";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useSekolah } from "../lib/data";
import { Piagam, type DataPiagam } from "../cetak/Piagam";
import type { Sertifikat } from "../lib/types";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan } from "../components/ui";
import "../cetak/cetak.css";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;

export default function CetakSertifikat() {
  const [cari] = useSearchParams();
  const ids = (cari.get("id") ?? "").split(",").filter(Boolean);
  const sekolah = useSekolah();
  const [kertas, setKertas] = useState<"A4" | "F4">("A4");
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const wm = useWatermark("sertifikat");

  const q = useQuery({
    enabled: ids.length > 0,
    queryKey: ["sertifikat-cetak", ...ids],
    queryFn: async () => {
      const { data, error } = await supabase.from("sertifikat").select("*, siswa:siswa_id(nama, nisn)").in("id", ids).order("urut");
      if (error) throw error;
      return (data ?? []).map((x) => {
        const { siswa, ...s } = x as Sertifikat & { siswa: { nama: string; nisn: string | null } | null };
        return { ...s, nama: siswa?.nama ?? "-", nisn: siswa?.nisn ?? null } as DataPiagam;
      });
    },
  });

  const [h, w] = UKURAN[kertas]; // lanskap: lebar = sisi panjang
  useLayoutEffect(() => {
    const hitung = () => setZoom(Math.min(1, ((wadah.current?.clientWidth ?? 800) - 32) / ((w / 25.4) * 96)));
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [w]);
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: 0; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [w, h]);

  return (
    <>
      <KepalaHalaman judul="Cetak sertifikat" kembali="/prestasi" />
      <main className="isi lebar">
        <div className="kartu tanpa-cetak">
          <Pilihan label="Kertas (lanskap)" nilai={kertas} ubah={(v) => setKertas(v as "A4" | "F4")}
            pilihan={[{ nilai: "A4", label: "A4 (29,7 × 21 cm)" }, { nilai: "F4", label: "F4 (33 × 21,5 cm)" }]} />
          <PengaturWatermark wm={wm} nama="sertifikat" />
          <button className="tombol utama" onClick={() => window.print()} disabled={!q.data?.length}><Printer size={20} /> Cetak / simpan PDF</button>
          <p className="kecil-teks redup">Di jendela cetak pilih orientasi lanskap, skala 100%, dan aktifkan "Grafik latar" agar bingkai berwarna ikut tercetak.</p>
        </div>
        {q.data?.some((s) => s.dibatalkan) && <Pesan jenis="peringatan">Ada sertifikat yang sudah dibatalkan; tercetak dengan tanda DIBATALKAN.</Pesan>}
        <div ref={wadah}>
          {q.isLoading || sekolah.isLoading ? <Memuat /> : !q.data?.length ? <Kosong ikon={Printer} judul="Sertifikat tidak ditemukan" /> : (
            <div className="pratinjau">
              <div className={"area-cetak" + wm.kelas} style={{ zoom, ...wm.gaya }}>
                {q.data.map((s) => <Piagam key={s.id} s={s} sekolah={sekolah.data!} lebar={w} tinggi={h} />)}
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
