import { ArrowUpCircle, BookMarked, Building2, CalendarRange, FileSpreadsheet, GraduationCap, HardDrive, History, School, UserCog, Users, CalendarCheck2 } from "lucide-react";
import { BarisMenu, KepalaHalaman } from "../../components/ui";

export default function Pengaturan() {
  return (
    <>
      <KepalaHalaman judul="Pengaturan" sub="Khusus operator sekolah" kembali={false} />
      <main className="isi">
        <h2 style={{ fontSize: 16, color: "var(--teks-2)" }}>Sekolah</h2>
        <div className="daftar-menu">
          <BarisMenu ke="/pengaturan/sekolah" ikon={Building2} warna="#1E5AA8" latar="#E4EDFA" judul="Profil sekolah dan kop" ket="NPSN, kepala sekolah, logo, kertas cetak" />
          <BarisMenu ke="/pengaturan/sekolah#hari-efektif" ikon={CalendarCheck2} warna="#C62828" latar="#FDECEC" judul="Hari efektif" ket="Hari aktif belajar per pekan, libur, tidak efektif" />
          <BarisMenu ke="/pengaturan/tahun-ajaran" ikon={CalendarRange} warna="#A85F00" latar="#FFF1D6" judul="Tahun ajaran dan semester" ket="Semester aktif, tanggal rapor, batas input" />
          <BarisMenu ke="/pengaturan/pengguna" ikon={UserCog} warna="#6D3FD6" latar="#EDE9FE" judul="Akun guru dan peran" ket="Tambah guru, username, reset sandi, impor Excel" />
          <BarisMenu ke="/pengaturan/impor-ptk" ikon={FileSpreadsheet} warna="#0E7484" latar="#DDF3F6" judul="Impor data guru (PTK Dapodik)" ket="Isi NIP, NUPTK, status, pendidikan, golongan dari Excel Dapodik" />
          <BarisMenu ke="/pengaturan/drive" ikon={HardDrive} warna="#14804A" latar="#E3F4EA" judul="Google Drive dan cadangan" ket="Cadangan harian, unduh semua data, pulihkan dari berkas" />
          <BarisMenu ke="/pengaturan/log" ikon={History} warna="#4A5D80" latar="#EEF2F8" judul="Log aktivitas" ket="Siapa mengubah apa dan kapan" />
        </div>
        <h2 style={{ fontSize: 16, color: "var(--teks-2)" }}>Kelas dan murid</h2>
        <div className="daftar-menu">
          <BarisMenu ke="/pengaturan/rombel" ikon={School} warna="#14804A" latar="#E3F4EA" judul="Rombel dan wali kelas" ket="Kelas per tahun ajaran dan anggotanya" />
          <BarisMenu ke="/pengaturan/murid" ikon={Users} warna="#B3265E" latar="#FCE7EF" judul="Data murid" ket="Data induk, ekspor dan impor Excel" />
          <BarisMenu ke="/pengaturan/kenaikan" ikon={ArrowUpCircle} warna="#6D3FD6" latar="#EDE9FE" judul="Kenaikan kelas" ket="Akhir tahun: naik, tinggal kelas, lulus" />
          <BarisMenu ke="/pengaturan/impor-dapodik" ikon={FileSpreadsheet} warna="#0E7484" latar="#DDF3F6" judul="Impor dari Dapodik" ket="Unggah file Excel daftar peserta didik" />
        </div>
        <h2 style={{ fontSize: 16, color: "var(--teks-2)" }}>Pembelajaran</h2>
        <div className="daftar-menu">
          <BarisMenu ke="/pengaturan/mapel" ikon={BookMarked} warna="#1E5AA8" latar="#E4EDFA" judul="Mata pelajaran" ket="Daftar mapel, urutan di rapor, KKTP" />
          <BarisMenu ke="/pengaturan/pengampu" ikon={GraduationCap} warna="#A85F00" latar="#FFF1D6" judul="Guru pengampu" ket="Siapa mengajar mapel apa di kelas mana" />
        </div>
      </main>
    </>
  );
}
