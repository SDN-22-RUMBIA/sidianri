// Penilaian lengkap: TP, komponen nilai, bobot, centang capaian TP, remedi; hitungan nilai akhir dan deskripsi.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type JenisKomponen = "harian" | "uh" | "sts" | "sas" | "lain";
export const LABEL_JENIS: Record<JenisKomponen, string> = { harian: "Nilai harian", uh: "Ulangan harian", sts: "STS", sas: "SAS", lain: "Lainnya" };
export const SINGKAT_JENIS: Record<JenisKomponen, string> = { harian: "Harian", uh: "UH", sts: "STS", sas: "SAS", lain: "Lain" };
export const URUT_JENIS: JenisKomponen[] = ["harian", "uh", "sts", "sas", "lain"];

export type TP = { id: string; rombel_id: string; mapel_id: string; semester_id: string; kode: string; rumusan: string; ringkas: string | null; urutan: number; rp_fokus_id?: string | null };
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
  const diajarkanQ = useQuery(q<{ tp_id: string; tanggal: string }>("jurnal_mengajar", [...k, "tp"], f, "tp_id, tanggal"));
  /** TP yang tercatat diajarkan di jurnal: jumlah pertemuan dan tanggal terakhir. */
  const diajarkan = new Map<string, { kali: number; terakhir: string }>();
  for (const j of diajarkanQ.data ?? []) {
    if (!j.tp_id) continue;
    const a = diajarkan.get(j.tp_id) ?? { kali: 0, terakhir: "" };
    diajarkan.set(j.tp_id, { kali: a.kali + 1, terakhir: j.tanggal > a.terakhir ? j.tanggal : a.terakhir });
  }
  return { tp, komponen, nilai, capaian, bobotQ, bobot, diajarkan, kunci: k };
}

export function useRemediKelas(rid?: string, sid?: string) {
  return useQuery(q<Remedi>("nilai_remedi", [rid, sid], { rombel_id: rid, semester_id: sid }, "id, siswa_id, mapel_id, nilai_perbaikan, catatan, tanggal"));
}

/** Daftar TP satu kelas-mapel-semester (berbagi cache dengan menu Nilai). */
export function useDaftarTP(rid?: string, mid?: string, sid?: string) {
  return useQuery(q<TP>("tujuan_pembelajaran", [rid, mid, sid], { rombel_id: rid, mapel_id: mid, semester_id: sid }, "*", true, "urutan"));
}

/** Status TP: siap dinilai bila sudah diajarkan (jurnal) tetapi belum ada penilaian yang dikaitkan. */
export function statusTP(tpId: string, diajarkan: Map<string, { kali: number }>, komponen: Komponen[]) {
  const dinilai = komponen.some((k) => k.tp_id === tpId);
  if (dinilai) return "dinilai" as const;
  return diajarkan.has(tpId) ? ("siap" as const) : ("belum" as const);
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

/** Gabung daftar TP dengan "serta", karena rumusan TP sering sudah memuat kata "dan". */
function gabung(x: string[]) {
  return x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} serta ${x[x.length - 1]}`;
}

/** Nama panggilan murid untuk deskripsi rapor ("Ananda Rani"). */
export function panggilan(s: { nama: string; nama_panggilan?: string | null }) {
  const p = s.nama_panggilan?.trim();
  if (p) return p;
  const k = s.nama.trim().split(/\s+/);
  const lewati = ["muh", "muh.", "muhammad", "moh", "moh.", "andi", "a.", "nur", "st", "st.", "sitti", "siti"];
  const kata = k.find((x) => !lewati.includes(x.toLowerCase())) ?? k[0];
  return kata.charAt(0).toUpperCase() + kata.slice(1).toLowerCase();
}

/**
 * Kalimat capaian kompetensi dari centang TP (pola blueprint).
 * - semua TP tercapai: penguasaan + "siap ke tingkat yang lebih menantang";
 * - tidak ada yang tercapai: perlu bimbingan + kalimat penyemangat;
 * - sebagian: TP terkuat yang tercapai + TP terlemah yang belum (perlu peningkatan / bimbingan).
 * Paling banyak `maks` TP disebut per kalimat agar deskripsi tetap ringkas. `pgl` kosong → cukup "Ananda".
 */
export function deskripsiTP(pgl: string, akhir: number | null, kktp: number, tp: TP[], centang: Map<string, boolean>, perTP: Map<string, number>, maks = 2) {
  const label = (t: TP) => (t.ringkas?.trim() || t.rumusan.trim()).replace(/\.$/, "");
  const ya = tp.filter((t) => centang.get(t.id) === true)
    .sort((a, b) => (perTP.get(b.id) ?? -1) - (perTP.get(a.id) ?? -1) || a.urutan - b.urutan);
  const tidak = tp.filter((t) => centang.get(t.id) === false || (centang.get(t.id) === undefined && perTP.has(t.id) && perTP.get(t.id)! < kktp))
    .sort((a, b) => (perTP.get(a.id) ?? 101) - (perTP.get(b.id) ?? 101) || a.urutan - b.urutan);
  if (!ya.length && !tidak.length) return "";
  const tingkat = akhir === null ? "baik" : akhir >= 90 ? "sangat baik" : akhir >= kktp ? "baik" : "cukup";
  const sebut = (x: TP[]) => gabung(x.slice(0, maks).map(label));
  const ananda = pgl ? `Ananda ${pgl}` : "Ananda";

  // semua TP tercapai
  if (tp.length > 0 && ya.length === tp.length) {
    const inti = tp.length > maks ? `seluruh tujuan pembelajaran, terutama ${sebut(ya)}` : sebut(ya);
    return `${ananda} menunjukkan penguasaan yang ${tingkat} dalam ${inti}. Ananda siap mengembangkan kemampuan ini ke tingkat yang lebih menantang.`;
  }
  // tidak ada TP yang tercapai
  if (!ya.length) {
    const semua = tidak.length === tp.length;
    return semua
      ? `${ananda} belum mencapai tujuan pembelajaran semester ini dan perlu bimbingan, terutama dalam ${sebut(tidak)}. Dengan pendampingan dan latihan yang teratur, Ananda dapat mencapainya.`
      : `${ananda} perlu bimbingan dalam ${sebut(tidak)}. Dengan pendampingan dan latihan yang teratur, Ananda dapat mencapainya.`;
  }
  const k1 = `${ananda} menunjukkan penguasaan yang ${tingkat} dalam ${sebut(ya)}.`;
  if (!tidak.length) return k1;
  return `${k1} Perlu ${akhir !== null && akhir < kktp ? "bimbingan" : "peningkatan"} dalam ${sebut(tidak)}.`;
}

/* ── Kelengkapan penilaian satu kelas (semua mapel) ─────────────────────────── */
export type Kekurangan = { mapelId: string; nilaiKosong: number; tpKosong: string[]; akhirKosong: boolean };

/** Komponen, nilai, TP, dan centang seluruh mapel satu kelas pada satu semester. */
export function useKelengkapanKelas(rid?: string, sid?: string) {
  const useAmbil = <T,>(tabel: string, kolom: string) => useQuery({
    enabled: Boolean(rid && sid),
    queryKey: [tabel, rid, sid, "kelas"],
    staleTime: 0,
    queryFn: async () => {
      const semua: T[] = [];
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await supabase.from(tabel).select(kolom).eq("rombel_id", rid!).eq("semester_id", sid!).order("id").range(dari, dari + 999);
        if (error) throw error;
        semua.push(...((data ?? []) as T[]));
        if (!data || data.length < 1000) return semua;
      }
    },
  });
  const komponen = useAmbil<Pick<Komponen, "id" | "mapel_id">>("komponen_nilai", "id, mapel_id");
  const nilai = useAmbil<NilaiKomponen>("nilai_komponen", "id, komponen_id, siswa_id, nilai");
  const tp = useAmbil<Pick<TP, "id" | "mapel_id" | "kode" | "urutan" | "ringkas" | "rumusan">>("tujuan_pembelajaran", "id, mapel_id, kode, urutan, ringkas, rumusan");
  const capaian = useAmbil<CapaianTP>("capaian_tp", "id, tp_id, siswa_id, tercapai");
  return {
    memuat: komponen.isLoading || nilai.isLoading || tp.isLoading || capaian.isLoading,
    komponen: komponen.data ?? [], nilai: nilai.data ?? [], capaian: capaian.data ?? [],
    tp: [...(tp.data ?? [])].sort((a, b) => a.urutan - b.urutan),
  };
}

/** Daftar kekurangan per murid per mapel: penilaian kosong, TP belum dicentang, nilai akhir kosong. */
export function cekKelengkapan(
  siswaId: string, mapelIds: string[], d: ReturnType<typeof useKelengkapanKelas>, nilaiAkhir: { siswa_id: string; mapel_id: string; nilai: number | null }[],
): Kekurangan[] {
  const terisi = new Set(d.nilai.filter((n) => n.siswa_id === siswaId && n.nilai !== null).map((n) => n.komponen_id));
  const dicentang = new Set(d.capaian.filter((c) => c.siswa_id === siswaId).map((c) => c.tp_id));
  const hasil: Kekurangan[] = [];
  for (const mid of mapelIds) {
    const nilaiKosong = d.komponen.filter((k) => k.mapel_id === mid && !terisi.has(k.id)).length;
    const tpKosong = d.tp.filter((t) => t.mapel_id === mid && !dicentang.has(t.id)).map((t) => t.kode);
    const akhirKosong = !nilaiAkhir.some((n) => n.siswa_id === siswaId && n.mapel_id === mid && n.nilai !== null);
    if (nilaiKosong || tpKosong.length || akhirKosong) hasil.push({ mapelId: mid, nilaiKosong, tpKosong, akhirKosong });
  }
  return hasil;
}

/** Kalimat singkat satu kekurangan, mis. "2 penilaian kosong, centang TP1, TP3 belum". */
export function teksKurang(k: Kekurangan) {
  const b: string[] = [];
  if (k.akhirKosong) b.push("nilai akhir kosong");
  if (k.nilaiKosong) b.push(`${k.nilaiKosong} penilaian kosong`);
  if (k.tpKosong.length) b.push(`centang ${k.tpKosong.join(", ")} belum`);
  return b.join(", ");
}
