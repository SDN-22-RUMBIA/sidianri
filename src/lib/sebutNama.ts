// Pilihan guru: deskripsi rapor dan catatan wali menyebut nama panggilan ("Ananda Rafa sudah…")
// atau tidak ("Ananda sudah…"). Disimpan di akun (metadata pengguna), jadi sama di HP dan laptop.
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

let nilai: boolean | null = null;
const pendengar = new Set<(v: boolean) => void>();

export function useSebutNama(): [boolean, (v: boolean) => void] {
  const { sesi } = useAuth();
  const dariAkun = (sesi?.user?.user_metadata as { sebut_nama?: boolean } | undefined)?.sebut_nama !== false;
  const [v, setV] = useState(nilai ?? dariAkun);
  useEffect(() => {
    if (nilai === null) setV(dariAkun);
  }, [dariAkun]);
  useEffect(() => {
    pendengar.add(setV);
    return () => { pendengar.delete(setV); };
  }, []);
  const ubah = (b: boolean) => {
    nilai = b;
    pendengar.forEach((f) => f(b));
    supabase.auth.updateUser({ data: { sebut_nama: b } }).catch(() => undefined);
  };
  return [v, ubah];
}

/** "Ananda Rafa" atau "Ananda". */
export const sebutan = (pgl: string, sebut: boolean) => (sebut && pgl ? pgl : "");

/** Tombol pilihan kecil yang dipakai di Centang TP, Nilai akhir, dan Catatan wali. */
export function teksContohNama(sebut: boolean, pgl = "Rafa") {
  return sebut ? `Ananda ${pgl} sudah…` : "Ananda sudah…";
}
