import { CalendarDays, Compass, Flag, HandCoins, HardDrive, History, HeartHandshake, Link2, MessageCircle, MessageSquareWarning, NotebookPen, TrendingUp, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { AlertCircle, BarChart3, BookOpen, ClipboardCheck, FileText, Heart, KeyRound, PencilLine, Printer, Smartphone, Unlock, Wand2, WifiOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useTur } from "../components/Tur";
import { KepalaHalaman } from "../components/ui";

type Bagian = { ikon: LucideIcon; warna: string; latar: string; judul: string; untuk: string; langkah: string[]; tips?: string; gambar?: string };

const BAGIAN: Bagian[] = [
  {
    ikon: Smartphone, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Masuk dan pasang di HP", gambar: "beranda", untuk: "Semua guru",
    langkah: [
      "Buka alamat sidianri.vercel.app di Chrome.",
      "Belum punya akun? Tekan Daftar akun guru, isi data, lalu tunggu kabar dari admin lewat WhatsApp.",
      "Ketik username atau email, lalu kata sandi. Tekan Masuk. Bila memakai sandi sementara dari admin, segera ganti di menu Akun.",
      "Saat pertama dibuka, SIDIANRI menawarkan untuk dipasang. Tekan Pasang sekarang (atau ikuti petunjuk di layar). Setelah itu SIDIANRI dibuka seperti aplikasi biasa.",
      "Anda tetap masuk di HP sendiri; tidak perlu mengetik sandi setiap hari.",
    ],
  },
  {
    ikon: KeyRound, warna: "#6D3FD6", latar: "#EDE9FE", judul: "Ganti kata sandi", gambar: "akun", untuk: "Semua guru",
    langkah: ["Tekan Akun di menu bawah.", "Isi Kata sandi baru dua kali (minimal 8 huruf/angka).", "Tekan Ganti kata sandi."],
    tips: "Lupa sandi? Di halaman masuk tekan Lupa kata sandi, ketik email atau username. Tautan untuk membuat sandi baru dikirim ke email Anda (berlaku 1 jam).",
  },
  {
    ikon: ClipboardCheck, warna: "#14804A", latar: "#E3F4EA", judul: "Absensi harian", gambar: "absensi", untuk: "Wali kelas",
    langkah: [
      "Di Beranda tekan Absensi.",
      "Semua murid otomatis Hadir. Ketuk Sakit, Izin, atau Alpa hanya untuk murid yang tidak masuk.",
      "Tekan Simpan absensi di bagian bawah.",
      "Lupa mengisi kemarin? Ketuk tanggal pada kotak kuning Isi data yang tertunda, lalu isi seperti biasa.",
    ],
    tips: "Tidak ada sinyal? Tetap tekan Simpan. Data tersimpan di HP dan terkirim sendiri saat ada sinyal. Rekap absensi bisa bulanan, pekanan, triwulan, semester, atau rentang tanggal bebas (tab Rekap), lalu diunduh Excel.",
  },
  {
    ikon: BookOpen, warna: "#6D3FD6", latar: "#EDE9FE", judul: "Jurnal mengajar", gambar: "jurnal", untuk: "Wali kelas dan guru mapel",
    langkah: [
      "Di Beranda tekan Jurnal.",
      "Pilih jam ke dan mata pelajaran, lalu ketuk TP yang diajarkan dari Daftar TP (atau tulis materi sendiri) dan isi kegiatan pembelajaran.",
      "TP yang dipilih tercatat sudah diajarkan dan muncul sebagai Siap dinilai di menu Nilai.",
      "Murid yang tidak hadir muncul sendiri dari absensi.",
      "Tekan Simpan jurnal. Pilihan jam berikutnya langsung siap diisi.",
    ],
  },
  {
    ikon: PencilLine, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Mengisi nilai rapor", gambar: "nilai-input", untuk: "Wali kelas dan guru mapel",
    langkah: [
      "Di Beranda tekan Nilai, pilih kelas dan mata pelajaran.",
      "Tab Daftar TP: tambahkan tujuan pembelajaran semester ini (bisa ditempel sekaligus), lengkap dengan rumusan singkat untuk rapor.",
      "Tab Input nilai: tekan + Penilaian (Harian, UH, STS, SAS, atau lainnya), kaitkan ke TP, lalu ketik nilai tiap murid. Bisa juga lewat Unduh templat Excel lalu Unggah Excel.",
      "Tab Centang TP: tekan Isi centang dari nilai, lalu periksa dan ubah centangnya.",
      "Tab Nilai akhir: atur bobot bila perlu, lalu tekan Hitung dari penilaian. Nilai akhir dan deskripsi capaian tersusun otomatis dan tetap bisa disunting.",
      "Tab Remedi: isi nilai perbaikan murid di bawah KKTP, lalu cetak Format remedi dari menu Cetak.",
    ],
    tips: "Kotak nilai berwarna oranye berarti di bawah KKTP. Sudah punya nilai akhir di Excel? Di layar Nilai tekan Unduh leger (semua mapel dalam satu tabel), tempel nilainya, lalu Unggah leger.",
  },
  {
    ikon: FileText, warna: "#A85F00", latar: "#FFF1D6", judul: "Data rapor dan pengajuan", gambar: "rapor-ajukan", untuk: "Wali kelas",
    langkah: [
      "Di Beranda tekan Rapor.",
      "Kehadiran: tekan Ambil dari absensi harian, atau ketik jumlah Sakit, Izin, Alpa.",
      "Ekskul: Pramuka wajib untuk semua murid. Ekskul pilihan (mis. tari, tahfiz): tandai Ikut hanya untuk pesertanya, lalu pilih predikat. Murid yang tidak ikut tidak tercantum di rapor.",
      "Kokurikuler dan Catatan wali: tulis untuk setiap murid. Buat catatan yang berbeda untuk setiap anak.",
      "Ajukan & cetak: periksa kelengkapan, lalu kirim ke kepala sekolah atau setujui dengan pakta integritas bila sudah disetujui lisan.",
    ],
  },
  {
    ikon: Printer, warna: "#0E2A57", latar: "#E4EDFA", judul: "Mencetak rapor", gambar: "cetak", untuk: "Wali kelas",
    langkah: [
      "Di Beranda, tekan menu Cetak, lalu pilih kelas dan murid (atau semua murid).",
      "Pilih kertas F4 atau A4 dan bagian yang dicetak: sampul, identitas, laporan hasil belajar, grafik.",
      "Ingin watermark? Centang Watermark logo, pilih logo kabupaten/Kemendikbud (logo kiri) atau logo sekolah, lalu atur kepekatan dan ukurannya. Pilihan yang sama ada di Persuratan dan Cetak sertifikat.",
      "Tekan Cetak / simpan PDF. Pilih printer, atau Simpan sebagai PDF untuk dicetak di tempat lain.",
      "Cetak satu murid dulu sebagai contoh sebelum mencetak satu kelas.",
    ],
    tips: "Bila hasil cetak terpotong, pastikan ukuran kertas di printer sama (F4/A4) dan skala 100%. Bila watermark tidak ikut tercetak, aktifkan Grafis latar belakang (Background graphics) di jendela cetak.",
  },
  {
    ikon: WifiOff, warna: "#8A4B00", latar: "#FFF1D6", judul: "Sinyal lemah atau hilang", untuk: "Semua guru",
    langkah: [
      "Absensi, jurnal, nilai, dan data rapor tetap bisa diisi tanpa sinyal.",
      "Tulisan di pojok kanan atas Beranda menunjukkan berapa data yang menunggu dikirim.",
      "Saat sinyal kembali, data terkirim sendiri. Bisa juga ketuk tulisan itu untuk mengirim sekarang.",
      "Jangan keluar dari akun atau menghapus data browser sebelum semua data terkirim.",
    ],
  },
  {
    ikon: Heart, warna: "#E0488C", latar: "#FCE7F1", judul: "Sikap dan perilaku", gambar: "sikap", untuk: "Wali kelas",
    langkah: [
      "Di Beranda tekan Sikap.",
      "Pilih sikap, misalnya Peduli dan suka menolong.",
      "Ketuk nama murid sekali bila sikapnya menonjol (hijau), dua kali bila perlu dibina (oranye), ketuk lagi untuk menghapus.",
      "Rekap per murid menunjukkan sikap yang paling sering. Tidak dicetak di rapor.",
    ],
    tips: "Dua sikap menonjol teratas dipakai saat menyusun draf catatan wali kelas.",
  },
  {
    ikon: AlertCircle, warna: "#C62828", latar: "#FDE3E3", judul: "Tanda merah dan syarat mengajukan rapor", gambar: "nilai-centang", untuk: "Wali kelas dan guru mapel",
    langkah: [
      "Di menu Nilai, angka merah pada tab menunjukkan isian yang masih kosong; kotak nilai merah berarti belum diisi.",
      "TP bergaris merah putus-putus berarti belum dicentang. Tekan Isi centang dari nilai, lalu periksa.",
      "Di tab Centang TP, setiap murid menampilkan nilai akhir dan deskripsi rapor yang tersusun dari centangnya. Ketuk TP (hijau = tercapai, merah = belum) dan lihat deskripsinya berubah; deskripsi ikut tersimpan ke Nilai akhir selama belum disunting.",
      "Nilai akhir diisi manual atau lewat leger? Di tab Nilai akhir tekan Deskripsi dari centang TP untuk menyusun deskripsi tanpa mengubah nilai.",
      "Rapor baru bisa diajukan bila semua penilaian, centang TP, nilai akhir, dan catatan wali kelas terisi (semester 2: juga keputusan naik/tinggal/lulus).",
      "Di Rapor → Ajukan & cetak terlihat daftar murid dan mapel yang masih kosong.",
    ],
  },
  {
    ikon: Wand2, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Catatan wali kelas", gambar: "rapor-catatan", untuk: "Wali kelas",
    langkah: [
      "Di Rapor buka tab Catatan wali.",
      "Tekan Susun draf dari data anak. Draf berisi kekuatan anak, buktinya, dan satu harapan.",
      "Baca dan sunting setiap catatan supaya sesuai anaknya.",
      "Tanda oranye muncul bila catatan sangat mirip dengan murid lain atau belum menyebut nama anak.",
    ],
  },
  {
    ikon: Unlock, warna: "#E08A00", latar: "#FFF3E0", judul: "Semester terkunci", gambar: "kunci", untuk: "Semua guru dan kepala sekolah",
    langkah: [
      "Setelah tanggal kunci otomatis, nilai dan rapor hanya bisa dilihat dan dicetak.",
      "Perlu mengubah? Tekan Minta buka kunci di menu Nilai atau Rapor, tulis alasan, pilih lama izin.",
      "Kepala sekolah memutuskan di menu Pantauan: Izinkan (beberapa hari) atau Tolak. Izin bisa dicabut kapan saja.",
      "Semua permintaan dan keputusan tercatat di log.",
    ],
  },
  {
    ikon: BarChart3, warna: "#0E8FA0", latar: "#E0F6F7", judul: "Grafik capaian", gambar: "grafik", untuk: "Semua guru",
    langkah: [
      "Di Beranda tekan Grafik capaian.",
      "Lihat rata-rata nilai per mapel dibanding KKTP, sebaran nilai, dan persentase murid yang mencapai tiap TP.",
      "TP berbatang oranye (di bawah 75% murid) perlu diulang atau diperkuat.",
    ],
  },
  {
    ikon: KeyRound, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Guru pengganti dengan kode", gambar: "pengganti", untuk: "Wali kelas dan semua guru",
    langkah: [
      "Wali kelas yang berhalangan: buka Absensi → tab Guru pengganti (atau menu Guru pengganti di Beranda), tekan Kode, pilih tanggal, lalu Buat kode.",
      "Kirim kode 6 angka lewat tombol WhatsApp atau bacakan langsung. Kode berlaku 24 jam dan hanya untuk satu guru.",
      "Guru pengganti: di Beranda tekan Punya kode guru pengganti?, ketik kodenya. Absensi dan jurnal kelas itu langsung terbuka.",
    ],
    tips: "Salah memasukkan kode 5 kali dalam satu jam akan dikunci sementara.",
  },
  {
    ikon: MessageCircle, warna: "#127341", latar: "#E3F4EA", judul: "Bagikan ke WhatsApp", gambar: "kabar", untuk: "Semua guru",
    langkah: [
      "Absensi: setelah disimpan, ketuk ikon hijau di samping murid yang sakit, izin, atau alpa untuk mengabari orang tuanya.",
      "Jurnal: tekan Bagikan ke WA untuk mengirim laporan harian (pembelajaran dan kehadiran) ke grup guru.",
      "Murid → Kabari orang tua: undangan, kabar prestasi, atau pesan lain. Prestasi dan Pengumuman juga punya tombol WA.",
      "Catatan pembinaan tidak pernah dikirim lewat WhatsApp.",
    ],
  },
  {
    ikon: FileText, warna: "#6D3FD6", latar: "#EDE9FE", judul: "Persuratan", gambar: "surat", untuk: "Kepala sekolah, operator, wali kelas",
    langkah: [
      "Di Beranda tekan Persuratan, pilih jenis surat: aktif belajar, daftar nilai rapor, SKL, rekomendasi, pindah, atau keluar.",
      "Cari murid, isi keperluan atau data tambahan, lalu tekan Buat surat dan beri nomor.",
      "Nomor surat dibuat otomatis berurutan per tahun. Cetak, tanda tangani, dan beri stempel.",
      "Surat lama ada di Riwayat surat untuk dicetak ulang. Kepala sekolah dapat membatalkan surat yang salah; nomornya tetap tercatat.",
      "QR di surat bisa dipindai siapa saja untuk memeriksa keaslian.",
    ],
    tips: "Format nomor dan kode klasifikasi diatur operator di Pengaturan → Profil sekolah.",
  },
  {
    ikon: HeartHandshake, warna: "#E0488C", latar: "#FCE7F1", judul: "Pembinaan murid", gambar: "pembinaan", untuk: "Wali kelas dan guru asuh",
    langkah: [
      "Di Pembinaan buka nama murid, lalu isi Rencana pembinaan: jenis masalah, tujuan, rencana tindakan, status.",
      "Tambah catatan kegiatan: pertemuan, kunjungan rumah, komunikasi orang tua, atau rujukan (isi Dirujuk ke).",
      "Kunjungan rumah bisa dicetak sebagai Berita acara; seluruh kegiatan bisa dicetak sebagai Rekap pembinaan.",
      "Semua dokumen pembinaan bersifat rahasia.",
    ],
  },
  {
    ikon: TrendingUp, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Analisis perkembangan murid", gambar: "analisis", untuk: "Wali kelas dan kepala sekolah",
    langkah: [
      "Buka Buku induk murid, lalu tekan Analisis perkembangan.",
      "Grafik menunjukkan rata-rata nilai dan kehadiran murid tiap semester sejak kelas 1, dibanding rata-rata kelasnya.",
      "Pilih semester untuk melihat nilai per mapel; batang oranye berarti di bawah KKTP.",
      "Di Buku induk, rapor semester lama bisa dicetak ulang dengan tombol Cetak ulang rapor.",
    ],
  },
  {
    ikon: ClipboardCheck, warna: "#14804A", latar: "#E3F4EA", judul: "Pantauan kepala sekolah", gambar: "pantauan", untuk: "Kepala sekolah",
    langkah: [
      "Pantauan menampilkan progres rapor tiap kelas, murid dengan kehadiran di bawah 90%, dan murid dengan nilai di bawah KKTP.",
      "Tabel perbandingan antarkelas memperlihatkan rata-rata tiap mapel per kelas; ketuk nama kelas untuk rincian nilai per murid.",
      "Calon murid teladan diusulkan dari catatan sikap; keputusan tetap bersama wali kelas.",
      "Log aktivitas (menu Beranda) mencatat siapa mengubah apa dan kapan.",
    ],
  },
  {
    ikon: Flag, warna: "#C78300", latar: "#FFF3E0", judul: "TP fokus Rapor Pendidikan", untuk: "Guru",
    langkah: [
      "Di Nilai → Daftar TP, ubah TP lalu pilih fokus Rapor Pendidikan yang didukung TP itu.",
      "TP fokus bertanda bendera di jurnal. Rekap pelaksanaannya tampil di kartu fokus pada menu Rapor Pendidikan.",
    ],
  },
  {
    ikon: HardDrive, warna: "#14804A", latar: "#E3F4EA", judul: "Unduh dan pulihkan data", gambar: "cadangan", untuk: "Operator",
    langkah: [
      "Pengaturan → Google Drive dan cadangan → Unduh cadangan (.json). Simpan di laptop atau flashdisk sekolah.",
      "Bila data perlu dikembalikan: Pilih berkas .json, centang tabel yang dipulihkan, ketik PULIHKAN.",
      "Data sekarang otomatis diunduh dulu sebagai pengaman. Pemulihan tidak menghapus data yang tidak ada di berkas.",
    ],
  },

  {
    ikon: History, warna: "#C2620C", latar: "#FFF1D6", judul: "Melihat semester atau tahun lalu (arsip)", gambar: "periode", untuk: "Wali kelas, kepala sekolah, operator",
    langkah: [
      "Buka menu Ganti periode di Beranda (atau dari Akun), lalu ketuk tahun ajaran dan semester yang lalu.",
      "Menu Nilai, Rapor, Cetak, Absensi (rekap), Sikap, Grafik, Murid, dan Pantauan ikut berpindah: kelas lama, muridnya (termasuk yang sudah lulus/pindah), nilai, dan rapor tampil seperti dulu. Pita kuning di atas layar menandai mode arsip.",
      "Rapor lama bisa dicetak ulang dari Cetak. Data arsip biasanya sudah terkunci; perubahan hanya oleh admin atau dengan izin buka kunci.",
      "Tekan Semester aktif pada pita kuning untuk bekerja seperti biasa. Saat aplikasi dibuka lagi, otomatis kembali ke semester aktif.",
    ],
  },
  {
    ikon: Wand2, warna: "#6D3FD6", latar: "#EDE9FE", judul: "Sebut nama murid atau tidak", gambar: "sebut-nama", untuk: "Wali kelas dan guru mapel",
    langkah: [
      "Di Nilai (tab Nilai akhir dan Centang TP) dan di Rapor (tab Catatan wali) ada pilihan Sebutan murid.",
      "Pilih Dengan nama agar deskripsi dan draf catatan memakai nama panggilan murid (“Ananda Rafa …”), atau Tanpa nama (“Ananda …”).",
      "Pilihan tersimpan di akun Anda, jadi sama di HP dan laptop. Deskripsi yang sudah tersimpan tidak berubah sendiri; susun ulang bila perlu.",
      "Catatan wali kelas tidak boleh menyebut angka nilai, juara lomba, atau penghargaan. Aplikasi memberi peringatan bila menemukannya.",
    ],
  },
  {
    ikon: UserCheck, warna: "#0E8FA0", latar: "#E0F6F7", judul: "Kehadiran guru dan izin", gambar: "kehadiran-guru", untuk: "Semua guru dan kepala sekolah",
    langkah: [
      "Buka Kehadiran guru di Beranda. Tekan Saya hadir hari ini saat tiba di sekolah; jam datang tercatat otomatis.",
      "Berhalangan? Tekan Ajukan izin / sakit / dinas luar / cuti, pilih tanggal (boleh beberapa hari), tulis keterangan, lalu Kirim ajuan.",
      "Kepala sekolah melihat ajuan di bagian atas layar dan menekan Setujui atau Tolak. Ajuan yang ditolak dihitung tanpa keterangan.",
      "Kepala sekolah/operator juga bisa mengisi kehadiran semua guru (H, S, I, DL, C, A) dan menandai hadir semua yang belum tercatat.",
      "Tab Rekap: pilih bulanan, pekanan, triwulan, semester, atau rentang tanggal, lalu Unduh Excel untuk laporan.",
    ],
    tips: "Bila tidak bisa mengajar, minta wali kelas atau kepala sekolah menunjuk guru pengganti di menu Absensi.",
  },
  {
    ikon: CalendarDays, warna: "#14804A", latar: "#E3F4EA", judul: "Kalender akademik", gambar: "kalender", untuk: "Semua guru; diisi kepala sekolah/operator",
    langkah: [
      "Buka Kalender akademik di Beranda. Titik berwarna menandai agenda; tanggal merah adalah hari libur.",
      "Kepala sekolah/operator menekan Tambah, memilih jenis (hari libur, ujian, rapat, pembagian rapor, kegiatan), tanggal, dan nama kegiatan.",
      "Hari libur otomatis tidak dihitung sebagai hari efektif absensi dan rekap.",
      "Agenda 7 hari ke depan muncul sebagai pengingat di Beranda. Tekan Excel untuk mengunduh kalender semester.",
    ],
  },
  {
    ikon: Link2, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Rapor untuk orang tua (tautan/QR)", gambar: "rapor-ortu", untuk: "Wali kelas",
    langkah: [
      "Setelah rapor disetujui, buka Rapor → Ajukan & cetak. Di bagian Rapor untuk orang tua tekan Buat tautan semua murid.",
      "Tekan Kirim (hijau) untuk mengirim tautan ke WhatsApp orang tua, atau ikon QR untuk menampilkan kodenya.",
      "Tekan Cetak kartu QR untuk mencetak kartu kecil per murid, lalu bagikan bersama rapor cetak.",
      "Orang tua membuka rapor di HP tanpa akun: nilai, deskripsi, ekskul, kehadiran, dan catatan wali. Data pribadi lain tidak tampil.",
      "Tautan berlaku 60 hari. Tekan ikon panah balik untuk mencabut tautan; buat lagi bila perlu.",
    ],
    tips: "Rapor resmi tetap rapor cetak yang ditandatangani. Minta orang tua tidak menyebarkan tautannya.",
  },
  {
    ikon: HandCoins, warna: "#C2620C", latar: "#FFF1D6", judul: "Bantuan murid (PIP)", gambar: "bantuan", untuk: "Kepala sekolah/operator; wali kelas melihat",
    langkah: [
      "Buka Bantuan murid (PIP) di Beranda. Tekan Catat bantuan, pilih murid, program (PIP, KIP, PKH, dll.), status, nominal, dan tanggal cair.",
      "Data banyak: tekan Unduh Excel, isi NISN/nama, program, status, nominal, lalu Unggah Excel.",
      "Wali kelas bisa melihat murid kelasnya yang menerima bantuan.",
      "Jangan menulis nomor rekening atau NIK; SIDIANRI tidak menyimpannya.",
    ],
  },
  {
    ikon: NotebookPen, warna: "#1E5AA8", latar: "#E4EDFA", judul: "Notulen rapat dan daftar hadir", gambar: "rapat", untuk: "Semua guru",
    langkah: [
      "Buka Notulen rapat di Beranda, tekan Baru.",
      "Isi tanggal, waktu, tempat, judul, pimpinan rapat, notulis, agenda, pembahasan, keputusan, dan tindak lanjut (satu poin per baris).",
      "Ketuk nama guru yang hadir; tambahkan peserta lain (komite, orang tua) satu nama per baris.",
      "Simpan, lalu tekan Cetak notulen & daftar hadir. Halaman kedua berisi daftar hadir dengan kolom tanda tangan.",
    ],
  },
];

export default function Panduan() {
  const { isPimpinan } = useAuth();
  const { mulai } = useTur();
  const daftar = isPimpinan
    ? [...BAGIAN, {
        ikon: ClipboardCheck, warna: "#14804A", latar: "#E3F4EA", judul: "Untuk kepala sekolah", gambar: "statistik", untuk: "Kepala sekolah dan operator",
        langkah: [
          "Buka Pantauan di Beranda untuk melihat progres nilai, absensi, jurnal, dan rapor setiap kelas.",
          "Di bagian Perlu perhatian: Setujui atau Kembalikan rapor yang diajukan; Tandai sudah tahu atau Batalkan persetujuan lisan.",
          "Di Jurnal → Semua guru, baca jurnal sepekan dan beri catatan untuk guru.",
          "Buat pengumuman untuk guru lewat menu Pengumuman di Beranda; lihat siapa yang sudah membaca.",
          "Operator: pendaftaran guru baru muncul di Beranda dan di Pengaturan → Akun guru. Tekan Setujui, pilih peran, lalu Kirim ke WhatsApp agar guru menerima email, username, dan sandi sementaranya.",
          "Log aktivitas disimpan 3 bulan terakhir; yang lebih lama terhapus otomatis.",
          "Statistik sekolah (menu Beranda): jumlah murid per rombel, tingkat, agama, usia, mutasi, serta guru per status, pendidikan, sertifikasi, tugas, dan usia. Tekan Cetak / simpan PDF atau Unduh Excel untuk bahan laporan.",
          "Tanda tangan digital: operator mengunggah gambar tanda tangan dan stempel di Profil sekolah; kepala sekolah menyalakannya di Pantauan. Matikan bila dokumen akan ditandatangani basah.",
          "Di Pantauan, bagian Jurnal mengajar per guru menunjukkan berapa hari jurnal terisi pekan ini. Ketuk nama guru untuk membaca jurnalnya dan memberi catatan.",
          "Di Jurnal → Semua guru, tekan Rekap semua guru untuk rekap pekanan, triwulan, semester, atau rentang tanggal dan unduh Excel.",
          "Operator, Profil sekolah: pilih tulisan tingkat kelas Romawi (V) atau angka (5), margin kertas per sisi, nyala/mati persetujuan lisan, dan lama izin buka kunci paling lama. Unduh file setelan untuk cadangan; Pakai file setelan untuk memulihkannya.",
          "Operator: Pengaturan → Impor data guru (PTK Dapodik) mengisi NIP, NUPTK, status, pendidikan, golongan, dan sertifikasi dari Excel Dapodik. NIK dan rekening tidak disimpan.",
          "Di layar Cetak, Orientasi bisa diganti potret atau lanskap.",
        ],
      } as Bagian]
    : BAGIAN;
  return (
    <>
      <KepalaHalaman judul="Panduan" sub="Cara memakai SIDIANRI" />
      <main className="isi">
        <button className="tombol pelita penuh" onClick={mulai}><Compass size={22} /> Mulai tur panduan</button>
        <p className="kecil-teks redup" style={{ margin: "-4px 0 0" }}>Tur berkeliling ke setiap menu sesuai peran Anda (±30–40 langkah). Gunakan “Lewati bagian” untuk melompat ke bagian berikutnya.</p>
        <Link to="/saran?dari=/panduan" className="kartu" style={{ flexDirection: "row", gap: 12, alignItems: "center", textDecoration: "none", color: "var(--teks)", padding: 14 }}>
          <MessageSquareWarning size={28} color="var(--biru)" style={{ flex: "none" }} />
          <span style={{ flex: 1 }}><strong>Menemukan masalah atau punya saran?</strong><br /><span className="kecil-teks redup">Kirim langsung ke operator dari sini. Selama uji coba, setiap laporan sangat membantu.</span></span>
        </Link>
        {daftar.map((b, i) => (
          <details key={b.judul} className="kartu" open={i === 0} style={{ gap: 10 }}>
            <summary style={{ display: "flex", gap: 12, alignItems: "center", cursor: "pointer", listStyle: "none" }}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: b.latar, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                <b.ikon size={24} color={b.warna} />
              </span>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: 18, fontWeight: 800 }}>{b.judul}</span>
                <span className="redup kecil-teks">{b.untuk}</span>
              </span>
            </summary>
            <ol style={{ margin: "8px 0 0", paddingLeft: 24, display: "flex", flexDirection: "column", gap: 8, fontSize: 17 }}>
              {b.langkah.map((l) => <li key={l}>{l}</li>)}
            </ol>
            {b.tips && <div className="pesan info" style={{ marginTop: 4 }}>{b.tips}</div>}
            {b.gambar && (
              <figure style={{ margin: "6px 0 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <img src={`/panduan/${b.gambar}.webp`} alt={`Contoh layar: ${b.judul}`} loading="lazy" width={420} height={900}
                  style={{ width: "100%", maxWidth: 300, height: "auto", borderRadius: 18, border: "1px solid var(--garis)", boxShadow: "0 6px 18px rgba(14,42,87,.12)" }} />
                <figcaption className="kecil-teks redup">Contoh layar (nama murid hanya contoh)</figcaption>
              </figure>
            )}
          </details>
        ))}
      </main>
    </>
  );
}
