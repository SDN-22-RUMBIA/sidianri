import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Download, School, UserPlus } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useAnggota, usePeriodeAktif, useRombel, useSiswa } from "../lib/data";
import { eksporSiswa } from "../lib/eksporSiswa";
import { DaftarMurid, gabungMurid, type BarisMurid } from "../components/DaftarMurid";
import { MuridForm } from "../components/MuridForm";
import { KabarOrtu } from "../components/KabarOrtu";
import { KepalaHalaman, Kosong, Memuat, Pilihan } from "../components/ui";

/** Daftar murid untuk guru: wali kelas dan guru mapel melihat kelasnya, pimpinan melihat semua kelas. */
export default function Kelas() {
  const { akses, isAdmin, isPimpinan } = useAuth();
  const { tahunAjaran, semester } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const siswa = useSiswa();
  const terlihat = useMemo(
    () => (rombel.data ?? []).filter((r) => isPimpinan || akses?.rombel_terkait.includes(r.id)),
    [rombel.data, akses, isPimpinan],
  );
  const anggota = useAnggota(terlihat.map((r) => r.id));
  const [pilih, setPilih] = useState<string>("");
  const [buka, setBuka] = useState<BarisMurid | "baru" | null>(null);

  useEffect(() => {
    if (!pilih && terlihat.length) setPilih(terlihat.find((r) => akses?.rombel_wali.includes(r.id))?.id ?? terlihat[0].id);
  }, [terlihat, pilih, akses]);

  const r = terlihat.find((x) => x.id === pilih);
  const wali = Boolean(r && (isAdmin || akses?.rombel_wali.includes(r.id)));
  const data = useMemo(
    () => gabungMurid(siswa.data ?? [], anggota.data ?? [], terlihat).filter((s) => s.rombel_id === pilih),
    [siswa.data, anggota.data, terlihat, pilih],
  );

  if (rombel.isLoading) return <><KepalaHalaman judul="Kelas" kembali={false} /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul={r ? `Kelas ${r.nama}` : "Kelas"} sub={semester ? `${tahunAjaran?.nama} · Semester ${semester.nomor}` : undefined} kembali={false} />
      <main className="isi">
        {terlihat.length === 0 ? (
          <div className="kartu"><Kosong ikon={School} judul="Belum ada kelas" ket="Anda belum ditugaskan sebagai wali kelas atau guru mapel. Hubungi operator sekolah." /></div>
        ) : (
          <>
            {terlihat.length > 1 && (
              <Pilihan label="Pilih kelas" nilai={pilih} ubah={setPilih} pilihan={terlihat.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />
            )}
            <div className="baris-tombol">
              {wali && <button className="tombol utama" onClick={() => setBuka("baru")}><UserPlus size={20} /> Tambah murid</button>}
              <button className="tombol kedua" disabled={!data.length} onClick={() => eksporSiswa(`Data murid kelas ${r?.nama ?? ""}`, data)}><Download size={20} /> Unduh Excel</button>
              {wali && data.length > 0 && <KabarOrtu murid={data} kelas={r?.nama} />}
            </div>
            {r && (wali || isPimpinan) && (
              <Link to="/absensi?tab=pengganti" className="kecil-teks" style={{ alignSelf: "flex-start" }}>Guru pengganti sekarang ada di menu Absensi → Guru pengganti</Link>
            )}
            <p className="redup">{data.length} murid · {data.filter((s) => s.jk === "L").length} laki-laki, {data.filter((s) => s.jk === "P").length} perempuan</p>
            {siswa.isLoading || anggota.isLoading ? <Memuat /> : <DaftarMurid data={data} pilih={setBuka} tampilRombel={false} />}
          </>
        )}
      </main>
      {buka && <MuridForm siswa={buka === "baru" ? undefined : buka} rombelId={pilih} bolehUbah={wali} tutup={() => setBuka(null)} />}
    </>
  );
}
