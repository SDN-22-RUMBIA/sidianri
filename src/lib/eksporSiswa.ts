import { unduhExcel } from "./excel";
import { KOLOM_SISWA } from "./kolomSiswa";
import type { Siswa } from "./types";

/** Ekspor data murid ke Excel. File ini bisa diedit lalu diimpor kembali (kolom ID tersembunyi menjaga kecocokan). */
export async function eksporSiswa(namaFile: string, daftar: (Siswa & { rombel?: string; no_absen?: number | null })[]) {
  await unduhExcel(
    namaFile,
    [
      {
        nama: "Murid",
        kolom: [
          { judul: "ID SIDIANRI", kunci: "id", sembunyi: true, lebar: 38 },
          { judul: "Rombel", kunci: "rombel", lebar: 10 },
          { judul: "No absen", kunci: "no_absen", lebar: 9 },
          ...KOLOM_SISWA.map((k) => ({ judul: k.label, kunci: k.kunci as string, lebar: k.lebar ?? 18 })),
        ],
        data: daftar.map((s) => ({ ...s })),
      },
    ],
    [
      "File ini diekspor dari SIDIANRI. Anda boleh mengubah isinya di Excel atau Google Sheets, lalu mengimpornya kembali lewat Pengaturan → Impor dari Dapodik.",
      "Jangan menghapus atau mengubah kolom tersembunyi \"ID SIDIANRI\" (kolom A); kolom ini memastikan perubahan masuk ke murid yang benar.",
      "Baris baru tanpa ID akan ditambahkan sebagai murid baru. Isi NISN (10 angka) bila ada.",
      "Tanggal ditulis seperti 2016-03-24 atau 24/03/2016. Jenis kelamin: L atau P.",
      "Sel yang dikosongkan tidak menghapus data yang sudah ada di aplikasi.",
      "Kolom Rombel menentukan kelas murid di tahun ajaran berjalan (contoh: IV A).",
    ],
  );
}
