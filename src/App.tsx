import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { konfigurasiAda, supabase } from "./lib/supabase";
import { Kerangka } from "./components/Kerangka";
import { Memuat, Pesan } from "./components/ui";
import Masuk from "./pages/Masuk";
import Beranda from "./pages/Beranda";
import Akun from "./pages/Akun";
import Segera from "./pages/Segera";
import Nonaktif from "./pages/Nonaktif";

const Kelas = lazy(() => import("./pages/Kelas"));
const Nilai = lazy(() => import("./pages/Nilai"));
const Rapor = lazy(() => import("./pages/Rapor"));
const Sikap = lazy(() => import("./pages/Sikap"));
const Surat = lazy(() => import("./pages/Surat"));
const CetakPembinaan = lazy(() => import("./pages/CetakPembinaan"));
const Grafik = lazy(() => import("./pages/Grafik"));
const Cetak = lazy(() => import("./pages/Cetak"));
const Absensi = lazy(() => import("./pages/Absensi"));
const Jurnal = lazy(() => import("./pages/Jurnal"));
const PengumumanHal = lazy(() => import("./pages/Pengumuman"));
const Panduan = lazy(() => import("./pages/Panduan"));
const Catatan = lazy(() => import("./pages/Catatan"));
const Pantauan = lazy(() => import("./pages/Pantauan"));
const Prestasi = lazy(() => import("./pages/Prestasi"));
const CetakSertifikat = lazy(() => import("./pages/CetakSertifikat"));
const Pembinaan = lazy(() => import("./pages/Pembinaan"));
const Verifikasi = lazy(() => import("./pages/Verifikasi"));
const BukuInduk = lazy(() => import("./pages/BukuInduk"));
const CetakBukuInduk = lazy(() => import("./pages/CetakBukuInduk"));
const Kenaikan = lazy(() => import("./pages/pengaturan/Kenaikan"));
const Kokurikuler = lazy(() => import("./pages/Kokurikuler"));
const P5 = lazy(() => import("./pages/P5"));
const RaporPendidikan = lazy(() => import("./pages/RaporPendidikan"));
const CetakP5 = lazy(() => import("./pages/CetakP5"));
const DriveHal = lazy(() => import("./pages/pengaturan/Drive"));
const LogAktivitas = lazy(() => import("./pages/pengaturan/Log"));
const Saran = lazy(() => import("./pages/Saran"));
const SandiBaru = lazy(() => import("./pages/SandiBaru"));
const Periode = lazy(() => import("./pages/Periode"));
const Statistik = lazy(() => import("./pages/Statistik"));
const Kalender = lazy(() => import("./pages/Kalender"));
const KehadiranGuru = lazy(() => import("./pages/KehadiranGuru"));
const Bantuan = lazy(() => import("./pages/Bantuan"));
const Rapat = lazy(() => import("./pages/Rapat"));
const RaporPublik = lazy(() => import("./pages/RaporPublik"));
const ImporPtk = lazy(() => import("./pages/pengaturan/ImporPtk"));
const AnalisisMurid = lazy(() => import("./pages/AnalisisMurid"));
const Pengaturan = lazy(() => import("./pages/pengaturan/Pengaturan"));
const Sekolah = lazy(() => import("./pages/pengaturan/Sekolah"));
const TahunAjaran = lazy(() => import("./pages/pengaturan/TahunAjaran"));
const RombelHal = lazy(() => import("./pages/pengaturan/Rombel"));
const Murid = lazy(() => import("./pages/pengaturan/Murid"));
const ImporDapodik = lazy(() => import("./pages/pengaturan/ImporDapodik"));
const MapelHal = lazy(() => import("./pages/pengaturan/Mapel"));
const PengampuHal = lazy(() => import("./pages/pengaturan/Pengampu"));
const Pengguna = lazy(() => import("./pages/pengaturan/Pengguna"));

function KhususAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  return isAdmin ? <>{children}</> : <Navigate to="/" replace />;
}

function KhususPimpinan({ children }: { children: ReactNode }) {
  const { isPimpinan } = useAuth();
  return isPimpinan ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  const { memuat, sesi, profil } = useAuth();
  const lokasi = useLocation();
  const nav = useNavigate();

  // tautan pemulihan sandi cadangan (email Supabase) bisa mendarat di halaman mana pun
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") nav("/sandi-baru", { replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [nav]);

  if (!konfigurasiAda) {
    return (
      <div className="isi">
        <Pesan jenis="salah">
          Alamat database belum diatur. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di pengaturan hosting.
        </Pesan>
      </div>
    );
  }
  // halaman publik: cek keaslian sertifikat dari QR (tanpa login)
  if (lokasi.pathname.startsWith("/v/")) {
    return (
      <Suspense fallback={<Memuat />}>
        <Routes><Route path="/v/:kode" element={<Verifikasi />} /></Routes>
      </Suspense>
    );
  }
  // halaman publik: rapor untuk orang tua dari tautan/QR (tanpa login)
  if (lokasi.pathname.startsWith("/r/")) {
    return (
      <Suspense fallback={<Memuat />}>
        <Routes><Route path="/r/:token" element={<RaporPublik />} /></Routes>
      </Suspense>
    );
  }
  if (lokasi.pathname === "/sandi-baru") {
    return <Suspense fallback={<Memuat />}><SandiBaru /></Suspense>;
  }
  if (memuat) return <Memuat teks="Membuka SIDIANRI…" />;
  if (!sesi) return <Masuk />;
  if (!profil) return <Memuat teks="Menyiapkan akun…" />;
  if (!profil.aktif) return <Nonaktif />;

  return (
    <Suspense fallback={<Memuat />}>
      <Routes>
        <Route element={<Kerangka />}>
          <Route index element={<Beranda />} />
          <Route path="kelas" element={<Kelas />} />
          <Route path="akun" element={<Akun />} />
          <Route path="segera/:fitur" element={<Segera />} />
          <Route path="nilai" element={<Nilai />} />
          <Route path="absensi" element={<Absensi />} />
          <Route path="jurnal" element={<Jurnal />} />
          <Route path="pengumuman" element={<KhususPimpinan><PengumumanHal /></KhususPimpinan>} />
          <Route path="panduan" element={<Panduan />} />
          <Route path="catatan" element={<Catatan />} />
          <Route path="pantauan" element={<KhususPimpinan><Pantauan /></KhususPimpinan>} />
          <Route path="statistik" element={<KhususPimpinan><Statistik /></KhususPimpinan>} />
          <Route path="kalender" element={<Kalender />} />
          <Route path="kehadiran-guru" element={<KehadiranGuru />} />
          <Route path="bantuan" element={<Bantuan />} />
          <Route path="rapat" element={<Rapat />} />
          <Route path="pengaturan/impor-ptk" element={<KhususAdmin><ImporPtk /></KhususAdmin>} />
          <Route path="rapor" element={<Rapor />} />
          <Route path="sikap" element={<Sikap />} />
          <Route path="surat" element={<Surat />} />
          <Route path="grafik" element={<Grafik />} />
          <Route path="prestasi" element={<Prestasi />} />
          <Route path="sertifikat/cetak" element={<CetakSertifikat />} />
          <Route path="pembinaan" element={<Pembinaan />} />
          <Route path="pembinaan/cetak" element={<CetakPembinaan />} />
          <Route path="kokurikuler" element={<Kokurikuler />} />
          <Route path="p5" element={<P5 />} />
          <Route path="rapor-pendidikan" element={<RaporPendidikan />} />
          <Route path="p5/cetak" element={<CetakP5 />} />
          <Route path="buku-induk/:id" element={<BukuInduk />} />
          <Route path="buku-induk/:id/cetak" element={<CetakBukuInduk />} />
          <Route path="pengaturan/kenaikan" element={<KhususAdmin><Kenaikan /></KhususAdmin>} />
          <Route path="cetak" element={<Cetak />} />
          <Route path="pengaturan/drive" element={<KhususAdmin><DriveHal /></KhususAdmin>} />
          <Route path="pengaturan/log" element={<LogAktivitas />} />
          <Route path="saran" element={<Saran />} />
          <Route path="periode" element={<Periode />} />
          <Route path="murid/:id/analisis" element={<AnalisisMurid />} />
          <Route path="pengaturan" element={<KhususAdmin><Pengaturan /></KhususAdmin>} />
          <Route path="pengaturan/sekolah" element={<KhususAdmin><Sekolah /></KhususAdmin>} />
          <Route path="pengaturan/tahun-ajaran" element={<KhususAdmin><TahunAjaran /></KhususAdmin>} />
          <Route path="pengaturan/rombel" element={<KhususAdmin><RombelHal /></KhususAdmin>} />
          <Route path="pengaturan/murid" element={<KhususAdmin><Murid /></KhususAdmin>} />
          <Route path="pengaturan/impor-dapodik" element={<KhususAdmin><ImporDapodik /></KhususAdmin>} />
          <Route path="pengaturan/mapel" element={<KhususAdmin><MapelHal /></KhususAdmin>} />
          <Route path="pengaturan/pengampu" element={<KhususAdmin><PengampuHal /></KhususAdmin>} />
          <Route path="pengaturan/pengguna" element={<KhususAdmin><Pengguna /></KhususAdmin>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
