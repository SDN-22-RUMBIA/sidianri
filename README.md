# SIDIANRI

**Sistem Informasi Data Induk, Absensi, Nilai dan Rapor Pendidikan**
UPT SD Negeri 22 Rumbia, Kec. Rumbia, Kab. Jeneponto (NPSN 40313671)

Aplikasi web (PWA) untuk administrasi kelas 1–6: absensi dan jurnal mengajar harian, nilai, rapor Kurikulum Merdeka siap cetak (A4/F4), Rapor P5, persuratan, pembinaan murid, dan bacaan Rapor Pendidikan sekolah. Data tersimpan sebagai arsip jangka panjang, dari kelas 1 sampai kelas 6.

## Susunan teknis

| Bagian | Layanan |
| --- | --- |
| Kode aplikasi | Repositori ini (GitHub, organisasi SDN-22-RUMBIA) |
| Database dan login | Supabase, proyek SIDIANRI, region Singapura |
| Alamat aplikasi | Vercel, terbit otomatis setiap ada perubahan |

## Aturan penting

- Repositori ini hanya berisi kode. **Data murid, kata sandi, dan kunci rahasia tidak pernah disimpan di sini.**
- Rapor = hasil belajar murid. Rapor Pendidikan = rapor mutu sekolah dari Kemendikdasmen. Keduanya dibedakan di seluruh aplikasi.

## Tahapan

Fase 0 Persiapan → 1 Fondasi → 2 Harian kelas → 3 Nilai dan rapor → 4 Pembinaan dan WA → 5 Arsip dan analisis → 6 Uji coba → Peluncuran Juli 2027.

## Status: Fase 1 Fondasi (Desember 2026)

Sudah ada:

- **Database inti** (Supabase): `sekolah`, `profil` (akun + peran), `tahun_ajaran`, `semester`, `rombel`, `siswa`, `anggota_rombel`, `mapel`, `pengampu`, `log_aktivitas`. Semua tabel memakai Row Level Security per peran. Skrip lengkap ada di `supabase/migrations/`.
- **Login** email + kata sandi. Akun pertama otomatis menjadi superadmin; akun guru dibuat superadmin dari menu Pengaturan (satu per satu atau impor Excel). Pendaftaran mandiri tidak memberi akses apa pun.
- **Fungsi server** `kelola-pengguna` (Supabase Edge Function) untuk membuat akun guru dan mengganti sandi. Kunci rahasia hanya ada di server Supabase.
- **Aplikasi PWA** (React + Vite): beranda sesuai desain, menu bawah di HP dan menu samping di laptop, bisa dipasang ke layar utama, tetap terbuka tanpa sinyal (data yang terakhir dibuka tetap terlihat).
- **Pengaturan dan data master**: profil sekolah, kop dan logo, tahun ajaran dan semester, akun guru dan peran, rombel dan wali kelas beserta anggotanya, data murid lengkap, mapel dan urutan rapor, guru pengampu dan KKTP.
- **Impor Excel**: file Dapodik (daftar peserta didik) atau file ekspor SIDIANRI sendiri, dengan pratinjau; murid dicocokkan lewat NISN sehingga impor ulang tidak membuat data ganda. Kolom rekening bank tidak disimpan.

### Siapa boleh apa (RLS)

| Data | Superadmin | Kepala sekolah | Wali kelas | Guru mapel |
| --- | --- | --- | --- | --- |
| Sekolah, tahun ajaran, rombel, mapel | Kelola | Lihat (semester: ubah tanggal) | Lihat; tambah mapel | Lihat |
| Akun dan peran | Kelola | Lihat nama | Ubah data diri sendiri | Ubah data diri sendiri |
| Murid | Kelola semua | Lihat semua | Lihat, ubah, tambah di kelasnya | Lihat murid yang diajar |
| Anggota rombel, pengampu | Kelola | Lihat | Atur di kelasnya | Lihat |
| Log aktivitas | Lihat | Lihat | – | – |

## Menjalankan dan menerbitkan

1. **Vercel** (sekali saja, dari akun sekolah): *Add New → Project → Import* repositori `SDN-22-RUMBIA/sidianri`. Framework terdeteksi Vite. Di *Environment Variables* isi:
   - `VITE_SUPABASE_URL` = `https://oauyamxuqvlfctnfcwqe.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = kunci publik dari Supabase (*Project Settings → API Keys → Publishable key*; nilainya juga ada di `.env.example`)
2. **Supabase → Authentication → URL Configuration**: isi *Site URL* dengan alamat Vercel (misalnya `https://sidianri.vercel.app`) agar tautan email kembali ke aplikasi.
3. Buka alamat aplikasi, buat **akun operator pertama** (otomatis superadmin), konfirmasi lewat email, lalu masuk.
4. Setelah akun operator jadi: **Supabase → Authentication → Sign In / Providers → matikan "Allow new users to sign up"**. Akun guru tetap bisa dibuat dari menu Pengaturan.

Di komputer sendiri: `npm install`, salin `.env.example` menjadi `.env.local`, lalu `npm run dev`.

## Pembaruan 9 Desember 2026: rapor semester 1

- **Masuk dengan email atau username.** Username dibuat otomatis dari email dan bisa diubah di Akun guru atau menu Akun.
- **Kop fleksibel**: baris kop bisa ditambah, dihapus, diurutkan, diatur ukuran (pt) dan tebalnya; garis bawah ganda/tunggal/tanpa. **Logo** boleh dari tautan internet atau diunggah ke Google Drive sekolah.
- **Semester 1 (2026/2027) aktif** untuk input nilai dan cetak rapor.
- **Nilai** (`/nilai`): nilai akhir + capaian kompetensi per mapel, simpan otomatis, bantu susun deskripsi, unduh/unggah Excel per mapel. Guru mapel hanya mengisi mapel yang diampunya; wali kelas semua mapel kelasnya.
- **Rapor** (`/rapor`, wali kelas): ketidakhadiran, ekstrakurikuler, kokurikuler, catatan wali kelas, lalu *Selesaikan dan kunci* (pakta integritas, menyimpan nama/NIP wali kelas dan kepala sekolah).
- **Cetak** (`/cetak`): rapor Kurikulum Merdeka (sampul, identitas, laporan hasil belajar A–F, grafik capaian) per murid atau sekelas, dan leger nilai lanskap; F4/A4; lewat "Cetak / simpan PDF" di browser.
- Tabel baru: `nilai_akhir`, `rapor`, `ekskul`, `nilai_ekskul`, `berkas`. Semester terkunci otomatis setelah tanggal `kunci_otomatis`.

## Google Drive sekolah (foto, logo, dokumen, cadangan)

Berkas dan cadangan disimpan di Google Drive **akun belajar.id sekolah** lewat Google Apps Script (`apps-script/Kode.gs`). Aplikasi tidak pernah memegang sandi Google; Supabase memanggil skrip itu dengan kunci rahasia.

1. Masuk ke Google dengan akun belajar.id sekolah, buka **script.google.com → Proyek baru**, beri nama `SIDIANRI Drive`.
2. Hapus isi `Kode.gs`, tempel isi `apps-script/Kode.gs` dari repositori ini, simpan.
3. Pilih fungsi **siapkan** → **Jalankan** → izinkan akses. Di *Log eksekusi* muncul tautan folder, spreadsheet, dan **KUNCI**.
4. **Terapkan → Deployment baru → Aplikasi web**: *Jalankan sebagai* = Saya, *Yang memiliki akses* = Siapa saja. Salin URL aplikasi web.
5. Isi dua rahasia Edge Function di Supabase: `GAS_URL` (URL langkah 4) dan `GAS_KUNCI` (KUNCI langkah 3).
6. Di SIDIANRI: Pengaturan → Google Drive dan cadangan → Periksa sambungan → Cadangkan ke Drive.

Cadangan otomatis berjalan setiap hari pukul 21.00 WITA (pg_cron → fungsi `drive`).
