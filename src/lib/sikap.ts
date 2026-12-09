// Sikap dan perilaku: templat (10 bawaan sekolah + templat kelas) dan centang bertanggal per murid. Tidak dicetak di rapor.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export type TemplatSikap = { id: string; teks: string; rombel_id: string | null; urutan: number; aktif: boolean };
export type NilaiSikap = "menonjol" | "dibina";
export type CatatanSikap = { id: string; siswa_id: string; rombel_id: string; semester_id: string; templat_id: string; nilai: NilaiSikap; tanggal: string };

export function useTemplatSikap(rid?: string) {
  return useQuery({
    queryKey: ["templat_sikap"],
    queryFn: async () => {
      const { data, error } = await supabase.from("templat_sikap").select("id, teks, rombel_id, urutan, aktif").order("urutan").order("teks");
      if (error) throw error;
      return (data ?? []) as TemplatSikap[];
    },
    select: (d: TemplatSikap[]) => d.filter((t) => t.rombel_id === null || t.rombel_id === rid),
  });
}

export function useCatatanSikap(rid?: string, sid?: string) {
  return useQuery({
    enabled: Boolean(rid && sid),
    queryKey: ["catatan_sikap", rid, sid],
    queryFn: async () => {
      const semua: CatatanSikap[] = [];
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await supabase.from("catatan_sikap").select("id, siswa_id, rombel_id, semester_id, templat_id, nilai, tanggal")
          .eq("rombel_id", rid!).eq("semester_id", sid!).order("id").range(dari, dari + 999);
        if (error) throw error;
        semua.push(...((data ?? []) as CatatanSikap[]));
        if (!data || data.length < 1000) return semua;
      }
    },
  });
}

/** Rekap satu murid: sikap menonjol dan perlu dibina, urut dari yang paling sering. */
export function rekapSikap(siswaId: string, catatan: CatatanSikap[], templat: TemplatSikap[]) {
  const hitung = (nilai: NilaiSikap) => {
    const per = new Map<string, { n: number; terakhir: string }>();
    for (const c of catatan) {
      if (c.siswa_id !== siswaId || c.nilai !== nilai) continue;
      const a = per.get(c.templat_id) ?? { n: 0, terakhir: "" };
      per.set(c.templat_id, { n: a.n + 1, terakhir: c.tanggal > a.terakhir ? c.tanggal : a.terakhir });
    }
    return [...per.entries()]
      .map(([id, v]) => ({ teks: templat.find((t) => t.id === id)?.teks ?? "Sikap", ...v }))
      .sort((a, b) => b.n - a.n || b.terakhir.localeCompare(a.terakhir));
  };
  return { menonjol: hitung("menonjol"), dibina: hitung("dibina") };
}

/**
 * Calon murid teladan satu kelas: skor = jumlah centang menonjol − jumlah perlu dibina, ditambah keragaman sikap menonjol.
 * Hanya murid dengan paling sedikit 3 centang menonjol dan tanpa catatan perlu dibina dua minggu terakhir. Keputusan akhir tetap wali kelas.
 */
export function calonTeladan(siswaIds: string[], catatan: CatatanSikap[], hariIni: string, n = 3) {
  const batas = new Date(new Date(hariIni + "T00:00:00").getTime() - 14 * 864e5).toISOString().slice(0, 10);
  return siswaIds.map((id) => {
    const c = catatan.filter((x) => x.siswa_id === id);
    const menonjol = c.filter((x) => x.nilai === "menonjol");
    const dibina = c.filter((x) => x.nilai === "dibina");
    const ragam = new Set(menonjol.map((x) => x.templat_id)).size;
    return { id, menonjol: menonjol.length, dibina: dibina.length, ragam, skor: menonjol.length - dibina.length + ragam, dibinaBaru: dibina.some((x) => x.tanggal >= batas) };
  }).filter((x) => x.menonjol >= 3 && !x.dibinaBaru && x.skor > 0)
    .sort((a, b) => b.skor - a.skor || b.ragam - a.ragam)
    .slice(0, n);
}

/** Semua catatan sikap satu semester (untuk kepala sekolah). */
export function useCatatanSikapSemester(sid?: string, aktif = true) {
  return useQuery({
    enabled: Boolean(sid) && aktif,
    queryKey: ["catatan_sikap", "semester", sid],
    queryFn: async () => {
      const semua: CatatanSikap[] = [];
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await supabase.from("catatan_sikap").select("id, siswa_id, rombel_id, semester_id, templat_id, nilai, tanggal")
          .eq("semester_id", sid!).order("id").range(dari, dari + 999);
        if (error) throw error;
        semua.push(...((data ?? []) as CatatanSikap[]));
        if (!data || data.length < 1000) return semua;
      }
    },
  });
}
