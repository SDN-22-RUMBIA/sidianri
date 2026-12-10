import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Akses, Peran, Profil } from "./types";

interface NilaiAuth {
  memuat: boolean;
  sesi: Session | null;
  profil: Profil | null;
  akses: Akses | null;
  punya: (p: Peran) => boolean;
  isAdmin: boolean;
  isPimpinan: boolean;
  isWali: boolean;
  muatUlang: () => Promise<void>;
  keluar: () => Promise<void>;
}

const Ctx = createContext<NilaiAuth | null>(null);
const SIMPAN = "sidianri-akses";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesi, setSesi] = useState<Session | null>(null);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [akses, setAkses] = useState<Akses | null>(null);
  const [memuat, setMemuat] = useState(true);
  const qc = useQueryClient();

  const muatProfil = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfil(null);
      setAkses(null);
      return;
    }
    try {
      const [p, a] = await Promise.all([
        supabase.from("profil").select("*").eq("id", s.user.id).single(),
        supabase.rpc("akses_saya"),
      ]);
      if (p.error) throw p.error;
      if (a.error) throw a.error;
      setProfil(p.data as Profil);
      setAkses(a.data as Akses);
      localStorage.setItem(SIMPAN, JSON.stringify({ id: s.user.id, profil: p.data, akses: a.data }));
    } catch {
      // Tanpa sinyal: pakai salinan terakhir di HP agar aplikasi tetap terbuka.
      try {
        const c = JSON.parse(localStorage.getItem(SIMPAN) ?? "null");
        if (c?.id === s.user.id) {
          setProfil(c.profil);
          setAkses(c.akses);
        }
      } catch {
        /* abaikan */
      }
    }
  }, []);

  useEffect(() => {
    let batal = false;
    supabase.auth.getSession().then(async ({ data }) => {
      if (batal) return;
      setSesi(data.session);
      await muatProfil(data.session);
      if (!batal) setMemuat(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((ev, s) => {
      setSesi(s);
      if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "USER_UPDATED") {
        // jangan await di dalam callback auth (bisa mengunci klien)
        setTimeout(() => muatProfil(s), 0);
      }
    });
    return () => {
      batal = true;
      sub.subscription.unsubscribe();
    };
  }, [muatProfil]);

  const nilai = useMemo<NilaiAuth>(() => {
    const peran = profil?.aktif ? profil.peran : [];
    const punya = (p: Peran) => peran.includes(p);
    return {
      memuat,
      sesi,
      profil,
      akses,
      punya,
      isAdmin: punya("superadmin"),
      isPimpinan: punya("superadmin") || punya("kepala_sekolah"),
      isWali: (akses?.rombel_wali?.length ?? 0) > 0,
      muatUlang: () => muatProfil(sesi),
      keluar: async () => {
        localStorage.removeItem(SIMPAN);
        await supabase.auth.signOut().catch(() => null);
        // bersihkan data akun ini dari HP agar tidak terlihat oleh akun berikutnya
        qc.clear();
        try { await caches?.delete("data-sidianri"); } catch { /* abaikan */ }
      },
    };
  }, [memuat, sesi, profil, akses, muatProfil, qc]);

  return <Ctx.Provider value={nilai}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth di luar AuthProvider");
  return c;
}
