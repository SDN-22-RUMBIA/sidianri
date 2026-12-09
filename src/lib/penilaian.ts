// Penilaian lengkap: TP, komponen nilai, bobot, centang capaian TP, remedi; hitungan nilai akhir dan deskripsi.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type JenisKomponen = "harian" | "uh" | "sts" | "sas" | "lain";
export const LABEL_JENIS: Record<JenisKomponen, string> = { harian: "Nilai harian", uh: "Ulangan harian", sts: "STS", sas: "SAS", lain: "Lainnya" };
export const SINGKAT_JENIS: Record<JenisKomponen, string> = { harian: "Harian", uh: "UH", sts: "STS", sas: "SAS", lain: "Lain" };
export const URUT_JENIS: JenisKomponen[] = ["harian", "uh", "sts", "sas", "lain"];

export type TP = { id: string; rombel_id: string; mapel_id: string; semester_id: string; kode: string; rumusan: string; ringkas: string | null; urutan: number };
export type Komponen = { id: string; rombel_id: string; mapel_id: string; semester_id: string; jenis: JenisKomponen; judul: string; tanggal: string | null; tp_id: string | null; urutan: number };
export type NilaiKomponen = { id: string; komponen_id: string; siswa_id: string; nilai: number | null };
export type Bobot = { harian: number; uh: number; sts: number; sas: number; kehadiran: number; lain: number };
export type CapaianTP = { id: string; tp_id: string; siswa_id: string; tercapai: boolean };
export type Remedi = { id: string; siswa_id: string; mapel_id: string; nilai_perbaikan: number | null; catatan: string | null; tanggal: string | null };
export const BOBOT_BAWAAN: Bobot = { harian: 20, uh: 25, sts: 20, sas: 25, kehadiran: 10, lain: 0 };

function q<T>(tabel: string, kunci: unknown[], filter: Record<string, string | undefined>, kolom = "*", aktif = true, urut?: string) {
  return {
    enabled: aktif && Object.values(filter).every(Boolean),
    queryKey: [tabel, ...kunci],
    queryFn: async () => {
      let x = supabase.from(tabel).select(kolom);
      for (const [k, v] of Object.entries(filter)) x = x.eq(k, v!);
      if (urut) x = x.order(urut);
      const { data, error } = await x.limit(10000);
      if (error) throw error;
      return (data ?? []) as T[];
    },
  };
}

export function usePenilaian(rid?: string, mid?: string, sid?: string) {
  const f = { rombel_id: rid, mapel_id: mid, semester_id: sid };
  const k = [rid, mid, sid];
  const tp = useQuery(q<TP>("tujuan_pembelajaran", k, f, "*", true, "urutan"));
  const komponen = useQuery(q<Komponen>("komponen_nilai", k, f, "*", true, "urutan"));
  const nilai = useQuery(q<NilaiKomponen>("nilai_komponen", k, f, "id, komponen_id, siswa_id, nilai"));
  const capaian = useQuery(q<CapaianTP>("capaian_tp", k, f, "id, tp_id, siswa_id, tercapai"));
  const bobotQ = useQuery(q<Bobot & { id: string }>("bobot_nilai", k, f));
  const bobot: Bobot = bobotQ.data?.[0] ?? BOBOT_BAWAAN;
  return { tp, komponen, nilai, capaian, bobotQ, bobot, kunci: k };
}

export function useRemediKelas(rid?: string, sid?: string) {
  return useQuery(q<Remedi>("nilai_remedi", [rid, sid], { rombel_id: rid, semester_id: sid }, "id, siswa_id, mapel_id, nilai_perbaikan, catatan, tanggal"));
}

/** Persentase hadir per murid dari absensi harian semester ini (H dibagi semua hari tercatat). */
export function useKehadiranPersen(rid?: string, dari?: string | null, sampai?: string | null) {
  return useQuery({
    enabled: Boolean(rid),
    queryKey: ["kehadiran-persen", rid, dari, sampai],
    queryFn: async () => {
      let x = supabase.from("absensi_harian").select("siswa_id, status").eq("rombel_id", rid!);
      if (dari) x = x.gte("tanggal", dari);
      if (sampai) x = x.lte("tanggal", sampai);
      const { data, error } = await x.limit(20000);
      if (error) throw error;
      const per = new Map<string, { h: number; n: number }>();
      for (const r of (data ?? []) as { siswa_id: string; status: string }[]) {
        const p = per.get(r.siswa_id) ?? { h: 0, n: 0 };
        p.n += 1;
        if (r.status === "H") p.h += 1;
        per.set(r.siswa_id, p);
      }
      return new Map([...per.entries()].map(([k, v]) => [k, v.n ? Math.round((v.h / v.n) * 100) : null]));
    },
  });
}

const rata = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

/** Rincian nilai satu murid: rata-rata per jenis, nilai per TP, dan nilai akhir berbobot. */
export function hitungMurid(siswaId: string, komponen: Komponen[], nilai: NilaiKomponen[], bobot: Bobot, hadir: number | null | undefined) {
  const milik = new Map(nilai.filter((n) => n.siswa_id === siswaId && n.nilai !== null).map((n) => [n.komponen_id, n.nilai as number]));
  const perJenis = {} as Record<JenisKomponen, number | null>;
  const kosong: JenisKomponen[] = [];
  for (const j of URUT_JENIS) {
    const kj = komponen.filter((k) => k.jenis === j);
    const isi = kj.map((k) => milik.get(k.id)).filter((v): v is number => v !== undefined);
    perJenis[j] = rata(isi);
    if (kj.length && isi.length < kj.length) kosong.push(j);
  }
  const perTP = new Map<string, number>();
  for (const k of komponen) {
    if (!k.tp_id || !milik.has(k.id)) continue;
    const a = komponen.filter((x) => x.tp_id === k.tp_id).map((x) => milik.get(x.id)).filter((v): v is number => v !== undefined);
    perTP.set(k.tp_id, rata(a)!);
  }
  let atas = 0, bawah = 0;
  for (const j of URUT_JENIS) {
    const b = bobot[j];
    if (b > 0 && perJenis[j] !== null) { atas += b * perJenis[j]!; bawah += b; }
  }
  if (bobot.kehadiran > 0 && hadir !== null && hadir !== undefined && bawah > 0) { atas += bobot.kehadiran * hadir; bawah += bobot.kehadiran; }
  return { perJenis, perTP, kosong, akhir: bawah ? Math.round(atas / bawah) : null };
}

/** Usulan centang: TP tercapai bila rata-rata nilai TP itu mencapai KKTP. */
export function usulCentang(perTP: Map<string, number>, tpId: string, kktp: number): boolean | null {
  const v = perTP.get(tpId);
  return v === undefined ? null : v >= kktp;
}

function gabung(x: string[]) {
  return x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} dan ${x[x.length - 1]}`;
}

/** Kalimat capaian kompetensi dari centang TP (pola blueprint), dua TP terkuat dan terlemah. */
export function deskripsiTP(pgl: string, akhir: number | null, kktp: number, tp: TP[], centang: Map<string, boolean>, perTP: Map<string, number>, maks = 2) {
  const label = (t: TP) => (t.ringkas?.trim() || t.rumusan.trim()).replace(/\.$/, "");
  const ya = tp.filter((t) => centang.get(t.id) === true).sort((a, b) => (perTP.get(b.id) ?? 0) - (perTP.get(a.id) ?? 0));
  const tidak = tp.filter((t) => centang.get(t.id) === false || (centang.get(t.id) === undefined && perTP.has(t.id) && perTP.get(t.id)! < kktp))
    .sort((a, b) => (perTP.get(a.id) ?? 0) - (perTP.get(b.id) ?? 0));
  const n = akhir ?? 0;
  if (!ya.length && !tidak.length) return "";
  if (!ya.length) return `Ananda ${pgl} perlu bimbingan dalam ${gabung(tidak.slice(0, maks).map(label))}.`;
  const k1 = `Ananda ${pgl} menunjukkan penguasaan yang ${n >= 90 ? "sangat baik" : "baik"} dalam ${gabung(ya.slice(0, maks).map(label))}.`;
  if (!tidak.length) return `${k1} Ananda siap mengembangkan materi ini ke tingkat yang lebih menantang.`;
  return `${k1} Perlu ${n < kktp ? "bimbingan" : "peningkatan"} dalam ${gabung(tidak.slice(0, maks).map(label))}.`;
}
