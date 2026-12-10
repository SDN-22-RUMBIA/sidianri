// Ganti periode kerja: semua menu terkait ikut menampilkan semester/tahun yang dipilih.
import { RotateCcw } from "lucide-react";
import { KepalaHalaman, Pesan } from "../components/ui";
import { PilihPeriode } from "../components/PilihPeriode";
import { pilihPeriode, usePeriodeLihat } from "../lib/periode";

export default function Periode() {
  const p = usePeriodeLihat();
  return (
    <>
      <KepalaHalaman judul="Ganti periode" sub={p.semester ? `Sekarang: ${p.tahunAjaran?.nama} · Semester ${p.semester.nomor}${p.arsip ? " (arsip)" : ""}` : undefined} />
      <main className="isi">
        <Pesan>
          Pilih semester yang ingin dibuka. Menu <strong>Nilai, Rapor, Cetak, Absensi (rekap), Sikap, Grafik capaian, Murid,</strong> dan <strong>Pantauan</strong> ikut berpindah ke periode itu, termasuk kelas dan murid lamanya.
        </Pesan>
        <PilihPeriode />
        {p.arsip && (
          <>
            <Pesan jenis="peringatan">
              Anda sedang membuka <strong>arsip</strong>. Data periode lama biasanya sudah terkunci: bisa dilihat dan dicetak, perubahan hanya oleh admin atau dengan izin buka kunci. Selama arsip dibuka, pita kuning tampil di atas setiap layar.
            </Pesan>
            <button className="tombol utama penuh" onClick={() => pilihPeriode(null)}><RotateCcw size={20} /> Kembali ke semester aktif</button>
          </>
        )}
        <p className="kecil-teks redup">Saat aplikasi ditutup lalu dibuka lagi, periode otomatis kembali ke semester aktif. Absensi harian, jurnal, dan pengisian sehari-hari selalu memakai semester aktif.</p>
      </main>
    </>
  );
}
