// Gabungan data satu kelas untuk layar nilai, rapor, dan cetak.
import { useMemo } from "react";
import { useAuth } from "./auth";
import { useAnggota, useMapel, usePengampu, usePengguna, usePeriodeAktif, useRombel, useSiswa } from "./data";
import { urutNama } from "./format";
import { usePeriodeLihat } from "./periode";
import type { Mapel, Pengampu, Rombel, Siswa } from "./types";

export type MuridKelas = Siswa & { no_absen: number | null };
export type MapelKelas = Mapel & { pengampu?: Pengampu; kktpEfektif: number; guruId: string | null };

/**
 * Rombel yang boleh dilihat pengguna dan hak isinya.
 * Bawaan: tahun ajaran aktif. Dengan `{ arsip: true }` mengikuti periode yang dipilih di PilihPeriode (semester/tahun lama).
 */
export function useKelasSaya(opsi?: { arsip?: boolean }) {
  const { akses, isAdmin, isPimpinan, profil } = useAuth();
  const aktifKini = usePeriodeAktif();
  const lihat = usePeriodeLihat();
  const { tahunAjaran, semester, memuat } = opsi?.arsip ? lihat : aktifKini;
  const arsip = Boolean(opsi?.arsip && lihat.arsip);
  const rombel = useRombel(tahunAjaran?.id);
  const pengampu = usePengampu(semester?.id);
  const daftar = useMemo(
    () => (rombel.data ?? []).filter((r) => isPimpinan || akses?.rombel_terkait.includes(r.id)),
    [rombel.data, akses, isPimpinan],
  );
  const isWali = (r?: Rombel) => Boolean(r && (isAdmin || r.wali_kelas_id === profil?.id));
  const isPengganti = (r?: Rombel) => Boolean(r && akses?.rombel_pengganti?.includes(r.id) && r.wali_kelas_id !== profil?.id);
  const mapelDiampu = (rombelId: string) =>
    (pengampu.data ?? []).filter((p) => p.rombel_id === rombelId && p.guru_id === profil?.id).map((p) => p.mapel_id);
  return { daftar, tahunAjaran, semester, arsip, memuat: memuat || rombel.isLoading, isWali, isPengganti, mapelDiampu, pengampu: pengampu.data ?? [] };
}

/** Murid (urut nomor absen) dan mapel (urut rapor) satu rombel. */
export function useIsiKelas(r?: Rombel | null, opsi?: { semesterId?: string; semuaStatus?: boolean }) {
  const { semester: smtAktif, tahunAjaran: taAktif } = usePeriodeAktif();
  const lihat = usePeriodeLihat();
  // rombel tahun lama: pakai semester arsip yang dipilih (bila tahunnya sama); murid lulus/pindah tetap ditampilkan
  const rombelLama = Boolean(r && taAktif && r.tahun_ajaran_id !== taAktif.id);
  const semester = lihat.arsip && r && lihat.semester?.tahun_ajaran_id === r.tahun_ajaran_id ? lihat.semester : smtAktif;
  const semuaStatus = opsi?.semuaStatus || rombelLama;
  const siswa = useSiswa();
  const anggota = useAnggota(r ? [r.id] : []);
  const mapel = useMapel();
  const pengampu = usePengampu(opsi?.semesterId ?? semester?.id);
  const guru = usePengguna();

  const murid = useMemo<MuridKelas[]>(() => {
    if (!r) return [];
    const peta = new Map((siswa.data ?? []).map((s) => [s.id, s]));
    return (anggota.data ?? [])
      .filter((a) => a.rombel_id === r.id)
      .map((a) => ({ ...(peta.get(a.siswa_id) as Siswa), no_absen: a.no_absen }))
      .filter((s) => s.id && (semuaStatus || s.status === "aktif"))
      .sort((a, b) => (a.no_absen ?? 999) - (b.no_absen ?? 999) || urutNama(a, b));
  }, [r, siswa.data, anggota.data, semuaStatus]);

  const daftarMapel = useMemo<MapelKelas[]>(() => {
    if (!r) return [];
    const milik = (pengampu.data ?? []).filter((p) => p.rombel_id === r.id);
    const semua = mapel.data ?? [];
    const dipakai = milik.length
      ? semua.filter((m) => milik.some((p) => p.mapel_id === m.id))
      : semua.filter((m) => m.aktif && m.tingkat.includes(r.tingkat));
    return dipakai
      .map((m) => {
        const p = milik.find((x) => x.mapel_id === m.id);
        return { ...m, pengampu: p, kktpEfektif: p?.kktp ?? m.kktp, guruId: p?.guru_id ?? r.wali_kelas_id };
      })
      .sort((a, b) => (a.pengampu?.urutan ?? a.urutan) - (b.pengampu?.urutan ?? b.urutan));
  }, [r, mapel.data, pengampu.data]);

  const wali = guru.data?.find((g) => g.id === r?.wali_kelas_id) ?? null;
  return {
    murid, mapel: daftarMapel, wali, semester, guru: guru.data ?? [],
    memuat: siswa.isLoading || anggota.isLoading || mapel.isLoading || pengampu.isLoading,
  };
}

export type MuridTerlihat = Siswa & { rombel: Rombel | null; no_absen: number | null };

/** Semua murid aktif yang boleh dilihat pengguna (kelas sendiri, murid asuhan, atau semua bagi pimpinan), dengan kelasnya. */
export function useMuridTerlihat() {
  const { tahunAjaran } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const siswa = useSiswa();
  const ids = (rombel.data ?? []).map((r) => r.id);
  const anggota = useAnggota(ids);
  const murid = useMemo<MuridTerlihat[]>(() => {
    const petaR = new Map((rombel.data ?? []).map((r) => [r.id, r]));
    const petaA = new Map((anggota.data ?? []).map((a) => [a.siswa_id, a]));
    return (siswa.data ?? [])
      .filter((s) => s.status === "aktif")
      .map((s) => {
        const a = petaA.get(s.id);
        return { ...s, rombel: a ? petaR.get(a.rombel_id) ?? null : null, no_absen: a?.no_absen ?? null };
      })
      .sort((a, b) => (a.rombel?.tingkat ?? 9) - (b.rombel?.tingkat ?? 9) || (a.rombel?.nama ?? "").localeCompare(b.rombel?.nama ?? "") || urutNama(a, b));
  }, [rombel.data, siswa.data, anggota.data]);
  return { murid, rombel: rombel.data ?? [], memuat: siswa.isLoading || rombel.isLoading || (ids.length > 0 && anggota.isLoading) };
}
