// Periode yang sedang DILIHAT (bisa semester lama/arsip). Bawaan: semester aktif.
// Pilihan disimpan per sesi browser, jadi saat aplikasi dibuka lagi selalu kembali ke semester aktif.
import { useEffect, useMemo, useState } from "react";
import { usePeriodeAktif, useSemester, useTahunAjaran } from "./data";
import type { Semester, TahunAjaran } from "./types";

const KUNCI = "sidianri-periode";
const pendengar = new Set<() => void>();
function baca(): string | null {
  try { return sessionStorage.getItem(KUNCI); } catch { return null; }
}
export function pilihPeriode(semesterId: string | null) {
  try { if (semesterId) sessionStorage.setItem(KUNCI, semesterId); else sessionStorage.removeItem(KUNCI); } catch { /* abaikan */ }
  pendengar.forEach((f) => f());
}

export function usePeriodeLihat() {
  const aktif = usePeriodeAktif();
  const smt = useSemester();
  const ta = useTahunAjaran();
  const [id, setId] = useState(baca);
  useEffect(() => {
    const f = () => setId(baca());
    pendengar.add(f);
    return () => { pendengar.delete(f); };
  }, []);
  return useMemo(() => {
    const pilih = id ? smt.data?.find((s) => s.id === id) : undefined;
    if (!pilih || pilih.id === aktif.semester?.id) return { ...aktif, arsip: false, aktif };
    const tahunAjaran = ta.data?.find((t) => t.id === pilih.tahun_ajaran_id) ?? null;
    return { tahunAjaran, semester: pilih as Semester | null, memuat: aktif.memuat, arsip: true, aktif };
  }, [id, smt.data, ta.data, aktif]);
}

/** Semua semester, terbaru dulu, dengan nama tahun ajarannya. */
export function useDaftarPeriode() {
  const smt = useSemester();
  const ta = useTahunAjaran();
  return useMemo(() => {
    const namaTa = (id: string) => ta.data?.find((t) => t.id === id) as TahunAjaran | undefined;
    return [...(smt.data ?? [])]
      .map((s) => ({ s, ta: namaTa(s.tahun_ajaran_id) }))
      .sort((a, b) => (b.ta?.nama ?? "").localeCompare(a.ta?.nama ?? "") || b.s.nomor - a.s.nomor);
  }, [smt.data, ta.data]);
}
