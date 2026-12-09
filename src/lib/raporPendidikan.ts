// Pembaca file Excel Rapor PBD (unduhan platform Rapor Pendidikan) dan data Rapor Pendidikan sekolah.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { LembarBaca, Sel } from "./excel";
import type { Dimensi } from "./types";

export type Indikator = { kode: string; nama: string; keterangan: string | null; capaian: string | null; skor: number | null; skor_lalu: number | null; perubahan: number | null; urutan: number };
export type Rekomendasi = {
  id?: string; jenis: "prioritas" | "keseluruhan"; urutan: number; kode: string | null; indikator: string; capaian: string | null;
  akar_masalah: string | null; kegiatan: string | null; inspirasi: string | null; tautan: string | null; fokus?: boolean; langkah_guru?: string | null;
};
export type HasilBaca = { tahun: number | null; namaSekolah: string | null; indikator: Indikator[]; rekomendasi: Rekomendasi[]; catatan: string[] };

const KODE = /^([A-E])\.(\d+)(\.\d+)*(\.skor)?$/i;
const teks = (v: Sel) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).trim();
const norm = (v: Sel) => teks(v).toLowerCase().replace(/\s+/g, " ");
/** Judul kolom: baris pertama teks sel saja (baris berikutnya biasanya penjelasan). */
const judulSel = (v: Sel) => teks(v).split(/\n/)[0].toLowerCase().replace(/\s+/g, " ").trim();
function angka(v: Sel): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = teks(v);
  if (/^tidak berubah/i.test(s)) return 0;
  const m = s.match(/[-+]?\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const n = Number(m[0].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return /^turun/i.test(s) ? -Math.abs(n) : n;
}
/** "Sedang (58,49% murid …)" → kategori "Sedang" + penjelasan. */
function pisahCapaian(v: Sel): { kategori: string | null; jelas: string | null } {
  const s = teks(v).replace(/\s+/g, " ").trim();
  if (!s) return { kategori: null, jelas: null };
  const m = s.match(/^([^()]+?)\s*\((.*)\)\s*$/);
  return m ? { kategori: m[1].trim(), jelas: m[2].trim() } : { kategori: s, jelas: null };
}
const cariLembar = (l: LembarBaca[], ...kata: string[]) => l.find((x) => kata.every((k) => norm(x.nama).includes(k)));

/** Baris judul + gabungan dengan baris sub-judul di bawahnya (bila baris itu bukan data). */
function judulKolom(b: Sel[][], kunci: RegExp) {
  const iJ = b.findIndex((r) => r.some((c) => judulSel(c).length < 60 && kunci.test(judulSel(c))));
  if (iJ < 0) return { iJ, judul: [] as string[], mulai: 0 };
  const bawah = b[iJ + 1] ?? [];
  const subJudul = !bawah.slice(0, 3).some((c) => KODE.test(teks(c)) || /^\d+$/.test(teks(c)));
  const judul = (b[iJ] ?? []).map((c, i) => `${judulSel(c)}${subJudul ? " " + judulSel(bawah[i] ?? null) : ""}`.trim());
  return { iJ, judul, mulai: iJ + (subJudul ? 2 : 1) };
}

function bacaLaporan(l: LembarBaca, catatan: string[]): { indikator: Indikator[]; tahun: number | null } {
  const b = l.baris;
  const { judul } = judulKolom(b, /indikator/);
  const kol = (re: RegExp, kecuali?: RegExp) => judul.findIndex((j) => re.test(j) && !(kecuali?.test(j)));
  // kolom skor per tahun: "Skor Rapor 2026", "Skor Rapor 2025"
  const tahunan = judul.map((j, i) => ({ i, th: Number(j.match(/skor[^0-9]*(20\d\d)/)?.[1] ?? 0) })).filter((x) => x.th && !/perubahan/.test(judul[x.i])).sort((a, b) => b.th - a.th);
  const kSkor = tahunan[0]?.i ?? kol(/skor|nilai/, /(lalu|sebelum|perubahan|peringkat)/);
  const kLalu = tahunan[1]?.i ?? kol(/(lalu|sebelum)/, /perubahan/);
  const kUbah = kol(/(perubahan|selisih)/);
  const kCap = judul.findIndex((j) => j === "capaian") >= 0 ? judul.findIndex((j) => j === "capaian") : kol(/(capaian|kategori|status)/, /(skor|nilai|definisi)/);
  const hasil: Indikator[] = [];
  b.forEach((r, i) => {
    const iKode = r.findIndex((c) => KODE.test(teks(c)));
    if (iKode < 0 || iKode > 2) return;
    const kode = teks(r[iKode]);
    if (hasil.some((x) => x.kode === kode)) return;
    const namaSel = r[iKode + 1] && teks(r[iKode + 1]) && teks(r[iKode + 1]) !== kode ? r[iKode + 1] : r.slice(iKode + 1).find((c) => teks(c).length > 3 && angka(c) === null) ?? null;
    const baris = teks(namaSel).split(/\n+/).map((x) => x.trim()).filter(Boolean);
    if (!baris.length) return;
    const skorRerata = /\.skor$/i.test(kode);
    const nama = skorRerata ? `${baris[0]} (nilai rerata)` : baris[0];
    const cap = pisahCapaian(kCap >= 0 ? r[kCap] : null);
    const skor = kSkor >= 0 ? angka(r[kSkor]) : null;
    const lalu = kLalu >= 0 ? angka(r[kLalu]) : null;
    let ubah = kUbah >= 0 ? angka(r[kUbah]) : null;
    if (ubah === null && kUbah < 0 && skor !== null && lalu !== null) ubah = Math.round((skor - lalu) * 100) / 100;
    const ket = [baris.slice(1).join(" "), cap.jelas].filter(Boolean).join(" · ");
    hasil.push({ kode, nama, keterangan: ket || null, capaian: cap.kategori, skor, skor_lalu: lalu, perubahan: ubah, urutan: i });
  });
  if (!hasil.length) catatan.push(`Lembar "${l.nama}" terbaca, tetapi tidak ada baris berkode indikator (contoh: A.1, D.2.1).`);
  return { indikator: hasil, tahun: tahunan[0]?.th || null };
}

function bacaRekomendasi(l: LembarBaca, jenis: Rekomendasi["jenis"]): Rekomendasi[] {
  const b = l.baris;
  const { iJ, judul, mulai } = judulKolom(b, /akar/);
  if (iJ < 0) return [];
  const kol = (re: RegExp) => judul.findIndex((j) => re.test(j));
  let kInd = kol(/(identifikasi|indikator prioritas|^indikator)/);
  const kAkar = kol(/akar/);
  const kAkar2 = judul[kAkar + 1]?.includes("akar") ? kAkar + 1 : -1;
  let kKeg = kol(/^kegiatan benahi|benahi/);
  if (kKeg === kAkar || kKeg === kAkar2) kKeg = judul.findIndex((j, i) => i > Math.max(kAkar, kAkar2) && /kegiatan/.test(j));
  const kIns = kol(/inspirasi/), kTaut = kol(/(tautan|link|referensi)/), kCap = kol(/^capaian/), kSkor = kol(/^skor/);
  if (kInd < 0) kInd = 1;
  const hasil: Rekomendasi[] = [];
  for (const r of b.slice(mulai)) {
    const ind = teks(r[kInd]);
    if (!ind || ind.length < 3) continue;
    const akar = [teks(r[kAkar]), kAkar2 >= 0 ? teks(r[kAkar2]) : ""].filter(Boolean);
    const akarTeks = akar.length === 2 && akar[0] !== akar[1] ? `${akar[0]} → ${akar[1]}` : akar[0] ?? "";
    const keg = kKeg >= 0 ? teks(r[kKeg]) : "";
    if (!akarTeks && !keg) continue;
    const kodeM = ind.match(/^([A-E]\.\d+(\.\d+)*)/);
    const cap = pisahCapaian(kCap >= 0 ? r[kCap] : null);
    const skor = kSkor >= 0 ? teks(r[kSkor]) : "";
    hasil.push({
      jenis, urutan: hasil.length + 1, kode: kodeM?.[1] ?? null, indikator: ind.split(/\n/)[0].replace(/^[A-E]\.\d+(\.\d+)*\s*/, "").trim() || ind,
      capaian: [cap.kategori, skor].filter(Boolean).join(" · ") || null, akar_masalah: akarTeks || null, kegiatan: keg || null,
      inspirasi: kIns >= 0 ? teks(r[kIns]) || null : null, tautan: kTaut >= 0 ? teks(r[kTaut]) || null : null,
    });
  }
  return hasil;
}

/** Baca seluruh workbook Rapor PBD. */
export function bacaRaporPBD(lembar: LembarBaca[]): HasilBaca {
  const catatan: string[] = [];
  const lap = cariLembar(lembar, "laporan") ?? lembar.find((l) => l.baris.some((r) => r.some((c) => KODE.test(teks(c)))));
  const { indikator, tahun: thSkor } = lap ? bacaLaporan(lap, catatan) : { indikator: [], tahun: null };
  if (!lap) catatan.push('Lembar "2. Laporan Rapor" tidak ditemukan.');
  const prio = cariLembar(lembar, "prioritas");
  const kes = cariLembar(lembar, "keseluruhan");
  const rekomendasi = [...(prio ? bacaRekomendasi(prio, "prioritas") : []), ...(kes ? bacaRekomendasi(kes, "keseluruhan") : [])];
  if (!prio) catatan.push('Lembar "2.2 Rekom. Prioritas" tidak ditemukan; rekomendasi prioritas kosong.');
  const atas = lembar.flatMap((l) => l.baris.slice(0, 8).flat()).map(teks).filter(Boolean);
  const tahunM = atas.join(" ").match(/\b(20[2-3]\d)\b/g);
  const tahun = thSkor ?? (tahunM ? Math.max(...tahunM.map(Number)) : null);
  const judulLap = lap ? teks(lap.baris[0]?.find((c) => teks(c)) ?? null) : "";
  const namaSekolah = judulLap.match(/rapor pendidikan\s+(.+?)(\s+tahun\s+\d{4})?$/i)?.[1]?.trim()
    ?? atas.find((x) => /^(SD|SDN|SDIT|UPT|MI)\b/i.test(x)) ?? null;
  return { tahun, namaSekolah, indikator, rekomendasi, catatan };
}

export const GOLONGAN: Record<string, string> = {
  A: "Hasil belajar murid", B: "Pemerataan pendidikan", C: "Kualitas guru dan tenaga kependidikan", D: "Kualitas proses pembelajaran", E: "Relevansi dan pemanfaatan sumber daya",
};
/** Indikator utama: kode dua tingkat (A.1, D.2). */
export const utama = (kode: string) => /^[A-E]\.\d+$/.test(kode);
export function kelasCapaian(c?: string | null): "hijau" | "oranye" | "merah" | "abu" {
  const t = (c ?? "").toLowerCase();
  if (t.startsWith("baik") || t.includes("di atas")) return "hijau";
  if (t.startsWith("sedang") || t.startsWith("mencapai")) return "oranye";
  if (t.startsWith("kurang") || t.includes("di bawah")) return "merah";
  return "abu";
}

/** Indikator karakter A.3.7–A.3.14 sama dengan 8 dimensi profil lulusan. */
export function dimensiDariNama(nama: string): Dimensi | null {
  const n = nama.toLowerCase();
  if (n.includes("iman") || n.includes("takwa")) return "keimanan";
  if (n.includes("kewargaan")) return "kewargaan";
  if (n.includes("penalaran") || n.includes("kritis")) return "penalaran_kritis";
  if (n.includes("kreativ")) return "kreativitas";
  if (n.includes("kolaborasi")) return "kolaborasi";
  if (n.includes("kemandirian") || n.includes("mandiri")) return "kemandirian";
  if (n.includes("kesehatan")) return "kesehatan";
  if (n.includes("komunikasi")) return "komunikasi";
  return null;
}

export type RaporPendidikan = { id: string; tahun: number; nama_sekolah: string | null; sumber: string | null; diimpor_pada: string };

export function useRaporPendidikan() {
  const daftar = useQuery({
    queryKey: ["rapor_pendidikan"],
    queryFn: async () => {
      const { data, error } = await supabase.from("rapor_pendidikan").select("*").order("tahun", { ascending: false });
      if (error) throw error;
      return (data ?? []) as RaporPendidikan[];
    },
  });
  return daftar;
}

export function useIsiRaporPendidikan(id?: string) {
  const indikator = useQuery({
    enabled: Boolean(id), queryKey: ["rp_indikator", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("rp_indikator").select("*").eq("rapor_id", id!).order("urutan").limit(2000);
      if (error) throw error;
      return (data ?? []) as Indikator[];
    },
  });
  const rekomendasi = useQuery({
    enabled: Boolean(id), queryKey: ["rp_rekomendasi", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("rp_rekomendasi").select("*").eq("rapor_id", id!).order("jenis", { ascending: false }).order("urutan").limit(500);
      if (error) throw error;
      return (data ?? []) as (Rekomendasi & { id: string })[];
    },
  });
  return { indikator, rekomendasi };
}

/** Fokus penguatan aktif (untuk pengingat di beranda). */
export function useFokusSekolah(aktif = true) {
  return useQuery({
    enabled: aktif, queryKey: ["rp_fokus"],
    queryFn: async () => {
      const { data: rp } = await supabase.from("rapor_pendidikan").select("id, tahun").order("tahun", { ascending: false }).limit(1).maybeSingle();
      if (!rp) return [];
      const { data, error } = await supabase.from("rp_rekomendasi").select("id, indikator, capaian, langkah_guru, kegiatan, inspirasi").eq("rapor_id", rp.id).eq("fokus", true).order("urutan");
      if (error) throw error;
      return (data ?? []) as { id: string; indikator: string; capaian: string | null; langkah_guru: string | null; kegiatan: string | null; inspirasi: string | null }[];
    },
  });
}
