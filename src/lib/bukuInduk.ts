// Data buku induk satu murid: identitas + riwayat per tahun pelajaran dan semester.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useEkskul, useMapel, usePengguna, useRombel, useSemester, useTahunAjaran } from "./data";
import type {
  Absensi, AnggotaRombel, Ekskul, Mapel, Mutasi, NilaiAkhir, NilaiEkskul, Prestasi, Profil, Rapor, Rombel, Semester, Sertifikat, Siswa, TahunAjaran,
} from "./types";

async function semua<T>(tabel: string, siswaId: string, kolom = "*"): Promise<T[]> {
  const { data, error } = await supabase.from(tabel).select(kolom).eq("siswa_id", siswaId).limit(5000);
  if (error) throw error;
  return (data ?? []) as T[];
}

export type KolomRiwayat = {
  ta: TahunAjaran;
  rombel: Rombel;
  anggota: AnggotaRombel;
  semester: Semester;
  wali: Profil | null;
  nilai: Map<string, NilaiAkhir>; // per mapel
  rapor: Rapor | null;
  ekskul: (NilaiEkskul & { nama: string })[];
  hadir: { sakit: number; izin: number; alpa: number; dariRapor: boolean };
};

export function useBukuInduk(id?: string) {
  const ta = useTahunAjaran();
  const smt = useSemester();
  const rombel = useRombel();
  const guru = usePengguna();
  const mapel = useMapel();
  const ekskul = useEkskul();
  const aktif = Boolean(id);

  const q = useQuery({
    enabled: aktif,
    queryKey: ["buku-induk", id],
    queryFn: async () => {
      const { data: siswa, error } = await supabase.from("siswa").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      if (!siswa) return null;
      const [anggota, nilai, rapor, nilaiEkskul, absensi, prestasi, sertifikat, mutasi] = await Promise.all([
        semua<AnggotaRombel>("anggota_rombel", id!),
        semua<NilaiAkhir>("nilai_akhir", id!),
        semua<Rapor>("rapor", id!),
        semua<NilaiEkskul>("nilai_ekskul", id!),
        semua<Pick<Absensi, "tanggal" | "status" | "rombel_id">>("absensi_harian", id!, "tanggal, status, rombel_id"),
        semua<Prestasi>("prestasi", id!),
        semua<Sertifikat>("sertifikat", id!),
        semua<Mutasi>("mutasi", id!),
      ]);
      return { siswa: siswa as Siswa, anggota, nilai, rapor, nilaiEkskul, absensi, prestasi, sertifikat, mutasi };
    },
  });

  const riwayat = useMemo<KolomRiwayat[]>(() => {
    const d = q.data;
    if (!d) return [];
    const kolom: KolomRiwayat[] = [];
    for (const a of d.anggota) {
      const r = rombel.data?.find((x) => x.id === a.rombel_id);
      const t = r && ta.data?.find((x) => x.id === r.tahun_ajaran_id);
      if (!r || !t) continue;
      for (const s of (smt.data ?? []).filter((x) => x.tahun_ajaran_id === t.id).sort((x, y) => x.nomor - y.nomor)) {
        const rp = d.rapor.find((x) => x.semester_id === s.id) ?? null;
        const abs = d.absensi.filter((x) => x.rombel_id === r.id && (!s.tanggal_mulai || x.tanggal >= s.tanggal_mulai) && (!s.tanggal_selesai || x.tanggal <= s.tanggal_selesai));
        const adaTanggal = Boolean(s.tanggal_mulai && s.tanggal_selesai);
        kolom.push({
          ta: t, rombel: r, anggota: a, semester: s,
          wali: guru.data?.find((g) => g.id === r.wali_kelas_id) ?? null,
          nilai: new Map(d.nilai.filter((n) => n.semester_id === s.id).map((n) => [n.mapel_id, n])),
          rapor: rp,
          ekskul: d.nilaiEkskul.filter((n) => n.semester_id === s.id && Boolean(n.predikat || n.keterangan)).map((n) => ({ ...n, nama: (ekskul.data as Ekskul[] | undefined)?.find((e) => e.id === n.ekskul_id)?.nama ?? "-" })),
          hadir: rp && (rp.sakit || rp.izin || rp.alpa || rp.status !== "draf")
            ? { sakit: rp.sakit, izin: rp.izin, alpa: rp.alpa, dariRapor: true }
            : adaTanggal
              ? { sakit: abs.filter((x) => x.status === "S").length, izin: abs.filter((x) => x.status === "I").length, alpa: abs.filter((x) => x.status === "A").length, dariRapor: false }
              : { sakit: 0, izin: 0, alpa: 0, dariRapor: false },
        });
      }
    }
    return kolom.sort((x, y) => x.ta.nama.localeCompare(y.ta.nama) || x.semester.nomor - y.semester.nomor);
  }, [q.data, rombel.data, ta.data, smt.data, guru.data, ekskul.data]);

  // mapel yang pernah dinilai, urut rapor
  const daftarMapel = useMemo<Mapel[]>(() => {
    const dipakai = new Set((q.data?.nilai ?? []).map((n) => n.mapel_id));
    return (mapel.data ?? []).filter((m) => dipakai.has(m.id));
  }, [q.data, mapel.data]);

  return {
    data: q.data, riwayat, mapel: daftarMapel, error: q.error,
    memuat: q.isLoading || ta.isLoading || smt.isLoading || rombel.isLoading || mapel.isLoading,
  };
}
