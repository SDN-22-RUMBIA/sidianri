import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileUp, UserPlus } from "lucide-react";
import { useAnggota, usePeriodeAktif, useRombel, useSiswa } from "../../lib/data";
import { eksporSiswa } from "../../lib/eksporSiswa";
import { DaftarMurid, gabungMurid, type BarisMurid } from "../../components/DaftarMurid";
import { MuridForm } from "../../components/MuridForm";
import { KepalaHalaman, Memuat, Pilihan, useToast } from "../../components/ui";

export default function Murid() {
  const { tahunAjaran } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const siswa = useSiswa();
  const anggota = useAnggota((rombel.data ?? []).map((r) => r.id));
  const { kabar } = useToast();
  const [saring, setSaring] = useState("semua");
  const [status, setStatus] = useState("aktif");
  const [buka, setBuka] = useState<BarisMurid | "baru" | null>(null);

  const semua = useMemo(
    () => gabungMurid(siswa.data ?? [], anggota.data ?? [], rombel.data ?? []),
    [siswa.data, anggota.data, rombel.data],
  );
  const data = semua.filter(
    (s) => (status === "semua" || s.status === status) && (saring === "semua" || (saring === "tanpa" ? !s.rombel_id : s.rombel_id === saring)),
  );

  async function ekspor() {
    try {
      await eksporSiswa(`Data murid ${tahunAjaran?.nama.replace("/", "-") ?? ""}`, data);
    } catch (e) {
      kabar(String(e), "salah");
    }
  }

  return (
    <>
      <KepalaHalaman judul="Data murid" sub={`${semua.filter((s) => s.status === "aktif").length} murid aktif`} />
      <main className="isi">
        <div className="baris-tombol">
          <button className="tombol utama" onClick={() => setBuka("baru")}><UserPlus size={20} /> Tambah murid</button>
          <Link className="tombol kedua" to="/pengaturan/impor-dapodik"><FileUp size={20} /> Impor Excel</Link>
          <button className="tombol kedua" onClick={ekspor} disabled={!data.length}><Download size={20} /> Ekspor Excel</button>
        </div>
        <div className="kisi-isian dua">
          <Pilihan label="Rombel" nilai={saring} ubah={setSaring}
            pilihan={[{ nilai: "semua", label: "Semua rombel" }, { nilai: "tanpa", label: "Belum punya rombel" }, ...(rombel.data ?? []).map((r) => ({ nilai: r.id, label: "Kelas " + r.nama }))]} />
          <Pilihan label="Status" nilai={status} ubah={setStatus}
            pilihan={[{ nilai: "aktif", label: "Aktif" }, { nilai: "lulus", label: "Lulus" }, { nilai: "pindah", label: "Pindah" }, { nilai: "keluar", label: "Keluar" }, { nilai: "semua", label: "Semua status" }]} />
        </div>
        {siswa.isLoading ? <Memuat /> : <DaftarMurid data={data} pilih={setBuka} />}
      </main>
      {buka && <MuridForm siswa={buka === "baru" ? undefined : buka} rombelId={buka === "baru" ? (saring !== "semua" && saring !== "tanpa" ? saring : undefined) : buka.rombel_id} bolehUbah tutup={() => setBuka(null)} />}
    </>
  );
}
