// Kueri bersama (React Query) untuk data master.
import { aturGayaKelas } from "./format";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { AnggotaRombel, Mapel, Pengampu, Profil, Rombel, Sekolah, Semester, Siswa, TahunAjaran } from "./types";

async function ambil<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data as T;
}

export const useSekolah = () =>
  useQuery({
    queryKey: ["sekolah"],
    queryFn: async () => {
      const s = await ambil<Sekolah>(supabase.from("sekolah").select("*").eq("id", 1).single());
      aturGayaKelas(s.gaya_kelas);
      return s;
    },
  });

export const useTahunAjaran = () =>
  useQuery({
    queryKey: ["tahun_ajaran"],
    queryFn: () => ambil<TahunAjaran[]>(supabase.from("tahun_ajaran").select("*").order("nama", { ascending: false })),
  });

export const useSemester = () =>
  useQuery({
    queryKey: ["semester"],
    queryFn: () => ambil<Semester[]>(supabase.from("semester").select("*").order("nomor")),
  });

/** Tahun ajaran dan semester yang sedang aktif. */
export function usePeriodeAktif() {
  const ta = useTahunAjaran();
  const smt = useSemester();
  const semester = smt.data?.find((s) => s.aktif) ?? null;
  const tahunAjaran = ta.data?.find((t) => t.id === semester?.tahun_ajaran_id) ?? ta.data?.find((t) => t.aktif) ?? null;
  return { tahunAjaran, semester, memuat: ta.isLoading || smt.isLoading };
}

export const useRombel = (tahunAjaranId?: string | null) =>
  useQuery({
    queryKey: ["rombel", tahunAjaranId ?? "semua"],
    queryFn: () => {
      let q = supabase.from("rombel").select("*").order("tingkat").order("nama");
      if (tahunAjaranId) q = q.eq("tahun_ajaran_id", tahunAjaranId);
      return ambil<Rombel[]>(q);
    },
  });

export const usePengguna = () =>
  useQuery({ queryKey: ["profil"], queryFn: () => ambil<Profil[]>(supabase.from("profil").select("*").order("nama")) });

export const useMapel = () =>
  useQuery({
    queryKey: ["mapel"],
    queryFn: () => ambil<Mapel[]>(supabase.from("mapel").select("*").order("urutan").order("nama")),
  });

export const usePengampu = (semesterId?: string | null) =>
  useQuery({
    enabled: Boolean(semesterId),
    queryKey: ["pengampu", semesterId],
    queryFn: () => ambil<Pengampu[]>(supabase.from("pengampu").select("*").eq("semester_id", semesterId!)),
  });

export const useAnggota = (rombelIds?: string[]) =>
  useQuery({
    enabled: Boolean(rombelIds && rombelIds.length),
    queryKey: ["anggota_rombel", ...(rombelIds ?? [])],
    queryFn: () => ambil<AnggotaRombel[]>(supabase.from("anggota_rombel").select("*").in("rombel_id", rombelIds!)),
  });

/** Semua siswa yang boleh dilihat pengguna ini (RLS yang menyaring). */
export const useSiswa = () =>
  useQuery({
    queryKey: ["siswa"],
    queryFn: async () => {
      const semua: Siswa[] = [];
      for (let dari = 0; ; dari += 1000) {
        const bagian = await ambil<Siswa[]>(supabase.from("siswa").select("*").order("nama").range(dari, dari + 999));
        semua.push(...bagian);
        if (bagian.length < 1000) break;
      }
      return semua;
    },
  });

import type { Ekskul, NilaiAkhir, NilaiEkskul, Rapor as DataRapor } from "./types";

export const useNilai = (rombelId?: string | null, semesterId?: string | null) =>
  useQuery({
    enabled: Boolean(rombelId && semesterId),
    queryKey: ["nilai_akhir", rombelId, semesterId],
    queryFn: () => ambil<NilaiAkhir[]>(supabase.from("nilai_akhir").select("*").eq("rombel_id", rombelId!).eq("semester_id", semesterId!)),
  });

export const useRaporKelas = (rombelId?: string | null, semesterId?: string | null) =>
  useQuery({
    enabled: Boolean(rombelId && semesterId),
    queryKey: ["rapor", rombelId, semesterId],
    queryFn: () => ambil<DataRapor[]>(supabase.from("rapor").select("*").eq("rombel_id", rombelId!).eq("semester_id", semesterId!)),
  });

export const useEkskul = () =>
  useQuery({ queryKey: ["ekskul"], queryFn: () => ambil<Ekskul[]>(supabase.from("ekskul").select("*").order("wajib", { ascending: false }).order("nama")) });

export const useNilaiEkskul = (rombelId?: string | null, semesterId?: string | null) =>
  useQuery({
    enabled: Boolean(rombelId && semesterId),
    queryKey: ["nilai_ekskul", rombelId, semesterId],
    queryFn: () => ambil<NilaiEkskul[]>(supabase.from("nilai_ekskul").select("*").eq("rombel_id", rombelId!).eq("semester_id", semesterId!)),
  });

import type { Absensi, HariLibur } from "./types";

export const useHariLibur = () =>
  useQuery({ queryKey: ["hari_libur"], queryFn: () => ambil<HariLibur[]>(supabase.from("hari_libur").select("*").order("tanggal")) });

/** Absensi harian satu rombel dalam rentang tanggal (inklusif). */
export const useAbsensi = (rombelId?: string | null, dari?: string, sampai?: string) =>
  useQuery({
    enabled: Boolean(rombelId && dari && sampai),
    queryKey: ["absensi_harian", rombelId, dari, sampai],
    queryFn: async () => {
      const semua: Absensi[] = [];
      for (let i = 0; ; i += 1000) {
        const bagian = await ambil<Absensi[]>(
          supabase.from("absensi_harian").select("*").eq("rombel_id", rombelId!).gte("tanggal", dari!).lte("tanggal", sampai!).order("tanggal").range(i, i + 999),
        );
        semua.push(...bagian);
        if (bagian.length < 1000) break;
      }
      return semua;
    },
  });

import type { Jurnal } from "./types";

/** Jurnal dalam rentang tanggal; saring per rombel dan/atau per guru (RLS tetap berlaku). */
export const useJurnal = (o: { rombelId?: string | null; guruId?: string | null; dari?: string; sampai?: string; aktif?: boolean }) =>
  useQuery({
    enabled: (o.aktif ?? true) && Boolean(o.dari && o.sampai && (o.rombelId || o.guruId || o.rombelId === null)),
    queryKey: ["jurnal", o.rombelId ?? "semua", o.guruId ?? "semua", o.dari, o.sampai],
    queryFn: async () => {
      const semua: Jurnal[] = [];
      for (let i = 0; ; i += 1000) {
        let q = supabase.from("jurnal_mengajar").select("*").gte("tanggal", o.dari!).lte("tanggal", o.sampai!);
        if (o.rombelId) q = q.eq("rombel_id", o.rombelId);
        if (o.guruId) q = q.eq("guru_id", o.guruId);
        const bagian = await ambil<Jurnal[]>(q.order("tanggal", { ascending: false }).order("jam_ke").range(i, i + 999));
        semua.push(...bagian);
        if (bagian.length < 1000) break;
      }
      return semua;
    },
  });

import type { Pengumuman } from "./types";

/** Pengumuman yang sedang tayang untuk pengguna ini, beserta status sudah dibaca. */
export const usePengumumanAktif = (aktif = true) =>
  useQuery({
    enabled: aktif,
    queryKey: ["pengumuman-aktif"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const hari = new Date();
      const iso = `${hari.getFullYear()}-${String(hari.getMonth() + 1).padStart(2, "0")}-${String(hari.getDate()).padStart(2, "0")}`;
      const { data: u } = await supabase.auth.getUser();
      const daftar = await ambil<Pengumuman[]>(
        supabase.from("pengumuman").select("*").lte("mulai", iso).or(`selesai.is.null,selesai.gte.${iso}`).order("mulai", { ascending: false }).limit(20),
      );
      const dibaca = await ambil<{ pengumuman_id: string }[]>(
        supabase.from("pengumuman_dibaca").select("pengumuman_id").eq("pengguna_id", u.user?.id ?? "").in("pengumuman_id", daftar.map((d) => d.id).concat("00000000-0000-0000-0000-000000000000")),
      );
      const sudah = new Set(dibaca.map((d) => d.pengumuman_id));
      return daftar.map((d) => ({ ...d, dibaca: sudah.has(d.id) }));
    },
  });

import type { Agenda, AbsensiGuru } from "./types";

export const useAgenda = () =>
  useQuery({ queryKey: ["agenda"], queryFn: () => ambil<Agenda[]>(supabase.from("agenda").select("*").order("mulai")) });

/** Absensi guru dalam rentang tanggal (RLS: guru hanya miliknya, pimpinan semua). */
export const useAbsensiGuru = (dari?: string, sampai?: string, aktif = true) =>
  useQuery({
    enabled: aktif && Boolean(dari && sampai),
    queryKey: ["absensi_guru", dari, sampai],
    queryFn: async () => {
      const semua: AbsensiGuru[] = [];
      for (let i = 0; ; i += 1000) {
        const bagian = await ambil<AbsensiGuru[]>(supabase.from("absensi_guru").select("*").gte("tanggal", dari!).lte("tanggal", sampai!).order("tanggal").range(i, i + 999));
        semua.push(...bagian);
        if (bagian.length < 1000) break;
      }
      return semua;
    },
  });
