// Teks petunjuk (placeholder) otomatis untuk setiap isian, ditebak dari labelnya.
const ATURAN: [RegExp, string][] = [
  [/email atau username/i, "Email atau username"],
  [/e-?mail/i, "contoh: nama@guru.sd.belajar.id"],
  [/whatsapp|\bwa\b|no\.? ?hp|nomor hp|telepon|telp/i, "contoh: 081234567890"],
  [/username|nama pengguna/i, "contoh: siti.aminah"],
  [/kata sandi|password/i, "Minimal 8 karakter"],
  [/nuptk/i, "16 digit NUPTK"],
  [/\bnip\b/i, "18 digit, contoh: 198001012005011001"],
  [/nisn/i, "10 digit NISN"],
  [/\bnis\b|nomor induk/i, "Nomor induk sekolah"],
  [/npsn/i, "8 digit NPSN"],
  [/\bnss\b/i, "Nomor statistik sekolah"],
  [/\bnik\b/i, "16 digit NIK"],
  [/kode pos/i, "5 digit, contoh: 92351"],
  [/rt\s*\/\s*rw/i, "contoh: 001/002"],
  [/alamat/i, "Jalan, dusun, desa/kelurahan"],
  [/tempat lahir/i, "contoh: Jeneponto"],
  [/tempat tanda tangan|^tempat$/i, "contoh: Jeneponto"],
  [/desa|kelurahan/i, "contoh: Biring Romang"],
  [/kecamatan/i, "contoh: Rumbia"],
  [/kabupaten|kota/i, "contoh: Kabupaten Jeneponto"],
  [/provinsi/i, "contoh: Sulawesi Selatan"],
  [/website|situs|tautan|link|url/i, "https://…"],
  [/kktp/i, "contoh: 75"],
  [/bobot/i, "contoh: 1"],
  [/nilai/i, "0–100"],
  [/golongan/i, "contoh: III/b"],
  [/pangkat|jabatan/i, "contoh: Guru Ahli Muda"],
  [/agama/i, "contoh: Islam"],
  [/pekerjaan/i, "contoh: Petani"],
  [/nama (ayah|ibu|wali)/i, "Nama lengkap"],
  [/nama panggilan/i, "contoh: Rafa"],
  [/nama lengkap|nama murid|nama guru|^nama$/i, "Nama lengkap tanpa singkatan"],
  [/nama rombel|rombel/i, "contoh: V A"],
  [/singkatan/i, "contoh: PPKn"],
  [/mata pelajaran|mapel/i, "contoh: Pendidikan Pancasila"],
  [/tahun ajaran|tahun pelajaran/i, "contoh: 2026/2027"],
  [/judul|perihal/i, "Tulis judul singkat"],
  [/nomor surat|nomor/i, "Tulis nomor"],
  [/jumlah|nominal|besaran|rp/i, "contoh: 450000"],
  [/waktu|jam/i, "contoh: 08.00–10.00 WITA"],
  [/keterangan|catatan|pesan|isi|uraian|pembahasan|agenda|keputusan|tindak lanjut|tujuan|rencana|materi|kegiatan/i, "Tulis di sini…"],
  [/cari/i, "Ketik kata kunci…"],
];

/** Petunjuk untuk isian berlabel; kosong bila jenis isian tidak memakai petunjuk. */
export function petunjukDari(label: string, jenis = "text"): string {
  if (["date", "month", "time", "checkbox", "radio", "file", "color", "range", "hidden", "week", "datetime-local"].includes(jenis)) return "";
  const l = label.replace(/\(.*?\)/g, "").replace(/[*:]/g, "").trim();
  if (!l) return "";
  for (const [re, teks] of ATURAN) if (re.test(l)) return teks;
  if (jenis === "number") return "0";
  return `Ketik ${l.charAt(0).toLowerCase()}${l.slice(1)}…`;
}

/** Pasang petunjuk ke semua isian di layar yang belum punya placeholder (dipanggil berulang saat layar berubah). */
export function pasangPetunjuk(akar: ParentNode = document) {
  akar.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("label.isian input:not([placeholder]), label.isian textarea:not([placeholder])").forEach((el) => {
    const label = el.closest("label.isian")?.querySelector(":scope > span")?.textContent ?? "";
    const p = petunjukDari(label, el instanceof HTMLInputElement ? el.type : "text");
    el.setAttribute("placeholder", p);
  });
}

/** Amati layar: setiap isian baru otomatis diberi petunjuk. */
export function amatiPetunjuk() {
  let antre = 0;
  const jalan = () => { antre = 0; pasangPetunjuk(); };
  new MutationObserver(() => { if (!antre) antre = requestAnimationFrame(jalan); }).observe(document.body, { childList: true, subtree: true });
  jalan();
}
