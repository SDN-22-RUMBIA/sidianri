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

const KODE = /^([A-E])\.(\d+)(\.\d+)*$/;
const KATEGORI = /^(baik|sedang|kurang|tidak tersedia|data belum tersedia|belum tersedia|mencapai standar|di atas standar|di bawah standar)/i;
const teks = (v: Sel) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).trim();
const norm = (v: Sel) => teks(v).toLowerCase().replace(/\s+/g, " ");
function angka(v: Sel): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const t = teks(v).replace(/[^\d,.+-]/g, "").replace(",", ".");
  if (!t || !/\d/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const cariLembar = (l: LembarBaca[], ...kata: string[]) => l.find((x) => kata.every((k) => norm(x.nama).includes(k)));

/** Baris judul: baris dengan sel yang memuat kata kunci tertentu. */
function barisJudul(b: Sel[][], kunci: RegExp) {
  return b.findIndex((r) => r.some((c) => kunci.test(norm(c))));
}

function bacaLaporan(l: LembarBaca, catatan: string[]): Indikator[] {
  const b = l.baris;
  const iJ = barisJudul(b, /indikator/);
  // gabungkan judul (bisa dua baris karena sel bergabung)
  const judul = (b[iJ] ?? []).map((c, i) => `${norm(c)} ${norm(b[iJ + 1]?.[i] ?? null)}`.trim());
  const kol = (re: RegExp, kecuali?: RegExp) => judul.findIndex((j) => re.test(j) && !(kecuali?.test(j)));
  const kLalu = kol(/(lalu|sebelum|2025|tahun sebelumnya)/);
  const kUbah = kol(/(perubahan|selisih|naik|turun)/);
  const kSkor = kol(/(skor|nilai)/, /(lalu|sebelum|perubahan|peringkat)/);
  const kCap = kol(/(capaian|kategori|status|label)/, /(skor|nilai)/);
  const hasil: Indikator[] = [];
  b.forEach((r, i) => {
    const iKode = r.findIndex((c) => KODE.test(teks(c)));
    if (iKode < 0 || iKode > 2) return;
    const kode = teks(r[iKode]);
    const namaSel = r.slice(iKode + 1).find((c) => teks(c).length > 3 && angka(c) === null) ?? null;
    const [nama, ...lain] = teks(namaSel).split(/\n+/);
    const capaianSel = kCap >= 0 && teks(r[kCap]) ? r[kCap] : r.find((c, j) => j > iKode && KATEGORI.test(teks(c)));
    const angkaUrut = r.slice(iKode + 1).map(angka).filter((x): x is number => x !== null);
    const skor = kSkor >= 0 ? angka(r[kSkor]) : angkaUrut[0] ?? null;
    const lalu = kLalu >= 0 ? angka(r[kLalu]) : angkaUrut[1] ?? null;
    let ubah = kUbah >= 0 ? angka(r[kUbah]) : angkaUrut[2] ?? null;
    if (ubah === null && skor !== null && lalu !== null) ubah = Math.round((skor - lalu) * 100) / 100;
    if (!nama) return;
    if (hasil.some((x) => x.kode === kode)) return;
    hasil.push({
      kode, nama: nama.trim(), keterangan: lain.join(" ").trim() || null,
      capaian: capaianSel ? teks(capaianSel).split(/\n/)[0].trim() || null : null, skor, skor_lalu: lalu, perubahan: ubah, urutan: i,
    });
  });
  if (!hasil.length) catatan.push(`Lembar "${l.nama}" terbaca, tetapi tidak ada baris berkode indikator (contoh: A.1, D.2.1).`);
  return hasil;
}

function bacaRekomendasi(l: LembarBaca, jenis: Rekomendasi["jenis"]): Rekomendasi[] {
  const b = l.baris;
  let iJ = barisJudul(b, /akar masalah|akar/);
  if (iJ < 0) iJ = barisJudul(b, /benahi/);
  if (iJ < 0) return [];
  const judul = (b[iJ] ?? []).map((c, i) => `${norm(c)} ${norm(b[iJ + 1]?.[i] ?? null)}`.trim());
  const kol = (re: RegExp) => judul.findIndex((j) => re.test(j));
  let kInd = kol(/indikator/), kAkar = kol(/akar/), kKeg = kol(/(benahi|kegiatan|rekomendasi)/), kIns = kol(/inspirasi/), kTaut = kol(/(tautan|link|materi|referensi)/);
  const kCap = kol(/(capaian|skor|kategori)/);
  if (kInd < 0) kInd = 1;
  if (kAkar < 0) kAkar = 6;
  if (kKeg < 0 || kKeg === kAkar) kKeg = kAkar + 1;
  const hasil: Rekomendasi[] = [];
  for (const r of b.slice(iJ + 1)) {
    const ind = teks(r[kInd]);
    if (!ind || ind.length < 4 || /^(indikator|no)$/i.test(ind)) continue;
    const kodeM = ind.match(/\b([A-E]\.\d+(\.\d+)*)\b/) ?? r.map(teks).join(" ").match(/\b([A-E]\.\d+(\.\d+)*)\b/);
    const akar = teks(r[kAkar]) || null, keg = teks(r[kKeg]) || null;
    if (!akar && !keg) continue;
    if (/^akar/i.test(akar ?? "") || /^(kegiatan|benahi)/i.test(keg ?? "")) continue;
    hasil.push({
      jenis, urutan: hasil.length + 1, kode: kodeM?.[1] ?? null, indikator: ind.split(/\n/)[0].replace(/^[A-E]\.\d+(\.\d+)*\s*/, "").trim() || ind,
      capaian: kCap >= 0 ? teks(r[kCap]).split(/\n/)[0] || null : null, akar_masalah: akar, kegiatan: keg,
      inspirasi: kIns >= 0 ? teks(r[kIns]) || null : null, tautan: kTaut >= 0 ? teks(r[kTaut]) || null : null,
    });
  }
  return hasil;
}

/** Baca seluruh workbook Rapor PBD. */
export function bacaRaporPBD(lembar: LembarBaca[]): HasilBaca {
  const catatan: string[] = [];
  const lap = cariLembar(lembar, "laporan") ?? lembar.find((l) => l.baris.some((r) => r.some((c) => KODE.test(teks(c)))));
  const indikator = lap ? bacaLaporan(lap, catatan) : [];
  if (!lap) catatan.push('Lembar "2. Laporan Rapor" tidak ditemukan.');
  const prio = cariLembar(lembar, "prioritas");
  const kes = cariLembar(lembar, "keseluruhan");
  const rekomendasi = [...(prio ? bacaRekomendasi(prio, "prioritas") : []), ...(kes ? bacaRekomendasi(kes, "keseluruhan") : [])];
  if (!prio) catatan.push('Lembar "2.2 Rekom. Prioritas" tidak ditemukan; rekomendasi prioritas kosong.');
  // tahun dan nama sekolah dari isi lembar (mis. "DATA 2026", "Nama Satuan Pendidikan: ...")
  const semuaTeks = lembar.flatMap((l) => l.baris.slice(0, 12).flat()).map(teks).filter(Boolean);
  const tahunM = semuaTeks.join(" ").match(/\b(20[2-3]\d)\b/g);
  const tahun = tahunM ? Math.max(...tahunM.map(Number)) : null;
  const namaSel = semuaTeks.find((t) => /^(SD|SDN|SDIT|UPT|MI)\b/i.test(t) || /satuan pendidikan/i.test(t));
  const namaSekolah = namaSel ? namaSel.replace(/^.*satuan pendidikan\s*:?\s*/i, "").trim() || null : null;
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
      const { data, error } = await supabase.from("rp_rekomendasi").select("id, indikator, capaian, langkah_guru, kegiatan").eq("rapor_id", rp.id).eq("fokus", true).order("urutan");
      if (error) throw error;
      return (data ?? []) as { id: string; indikator: string; capaian: string | null; langkah_guru: string | null; kegiatan: string | null }[];
    },
  });
}
