import { useEffect, useMemo, useRef, useState } from "react";
import { sebutan, useSebutNama } from "../lib/sebutNama";
import { PilihSebutNama } from "../components/PilihSebutNama";
import { useQueryClient } from "@tanstack/react-query";
import { Calculator, Download, FileUp, PencilLine, Sparkles, Table2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useNilai, useRaporKelas } from "../lib/data";
import { useIsiKelas, useKelasSaya, type MapelKelas, type MuridKelas } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { simpanAtauAntre } from "../lib/antrean";
import { bacaExcel, keTeks, normalJudul, unduhExcel } from "../lib/excel";
import type { NilaiAkhir } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";
import { SINGKAT_JENIS, URUT_JENIS, panggilan, cekKelengkapan, deskripsiTP, hitungMurid, useKehadiranPersen, useKelengkapanKelas, usePenilaian, useRemediKelas, usulCentang } from "../lib/penilaian";
import { KartuBobot, TabCentang, TabInput, TabRemedi, TabTP } from "./nilai/Penilaian";
import { KartuBukaKunci, useKunciKelas } from "../components/BukaKunci";

type Tab = "akhir" | "tp" | "input" | "centang" | "remedi";

export { panggilan };

/** Kalimat capaian sesuai pola blueprint. */
export function susunCapaian(s: MuridKelas, nilai: number | null, kktp: number, kuat: string, perlu: string, sebut = true) {
  const n = nilai ?? 0;
  const tingkat = n >= 90 ? "sangat baik" : n >= kktp ? "baik" : "cukup";
  const bagian = [`${sebut ? `Ananda ${panggilan(s)}` : "Ananda"} menunjukkan penguasaan yang ${tingkat} dalam ${kuat.trim()}.`];
  if (perlu.trim()) bagian.push(`Perlu ${n < kktp ? "bimbingan" : "peningkatan"} dalam ${perlu.trim()}.`);
  return bagian.join(" ");
}

function BarisNilai({
  s, n, kktp, boleh, simpan, rincian, kurang,
}: { s: MuridKelas; n?: NilaiAkhir; kktp: number; boleh: boolean; simpan: (ubah: { nilai?: number | null; capaian?: string | null }) => Promise<void>; rincian?: string; kurang?: string }) {
  const [nilai, setNilai] = useState<string>(n?.nilai?.toString() ?? "");
  const [capaian, setCapaian] = useState(n?.capaian ?? "");
  const [status, setStatus] = useState<"" | "simpan" | "ok" | "gagal">("");
  useEffect(() => { setNilai(n?.nilai?.toString() ?? ""); setCapaian(n?.capaian ?? ""); }, [n?.nilai, n?.capaian]);

  async function kirim(ubah: { nilai?: number | null; capaian?: string | null }) {
    setStatus("simpan");
    try {
      await simpan(ubah);
      setStatus("ok");
    } catch {
      setStatus("gagal");
    }
  }
  const angka = nilai === "" ? null : Number(nilai);
  const salah = angka !== null && (isNaN(angka) || angka < 0 || angka > 100);
  const bawah = angka !== null && !salah && angka < kktp;

  return (
    <div className="kartu" style={{ gap: 8, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className={"inisial" + (s.jk === "P" ? " p" : "")}>{s.no_absen ?? "–"}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="tebal" style={{ fontSize: 17 }}>{s.nama}</div>
          <div className="kecil-teks redup">
            {status === "simpan" ? "Menyimpan…" : status === "ok" ? "Tersimpan" : status === "gagal" ? "Gagal tersimpan, coba lagi" : bawah ? `Di bawah KKTP ${kktp}` : ""}
          </div>
          {rincian && <div className="kecil-teks redup">{rincian}</div>}
          {kurang && <div className="kecil-teks" style={{ color: "var(--merah)", fontWeight: 600 }}>Belum lengkap: {kurang}</div>}
        </div>
        <input
          aria-label={`Nilai akhir ${s.nama}`} inputMode="numeric" value={nilai} disabled={!boleh}
          onChange={(e) => setNilai(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
          onBlur={() => { if (!salah && angka !== (n?.nilai ?? null)) kirim({ nilai: angka }); }}
          style={{
            width: 84, minHeight: 56, fontSize: 24, fontWeight: 800, textAlign: "center", borderRadius: 14,
            border: `2px solid ${salah || nilai === "" ? "var(--merah)" : bawah ? "var(--oranye)" : "var(--garis)"}`, background: nilai === "" ? "var(--merah-muda)" : "#fff",
          }}
        />
      </div>
      <textarea
        aria-label={`Capaian kompetensi ${s.nama}`} value={capaian} disabled={!boleh} rows={3}
        placeholder="Capaian kompetensi (deskripsi rapor)"
        onChange={(e) => setCapaian(e.target.value)}
        onBlur={() => { if (capaian !== (n?.capaian ?? "")) kirim({ capaian: capaian.trim() || null }); }}
        style={{ width: "100%", minHeight: 80, padding: 12, borderRadius: 12, border: "2px solid var(--garis)", fontSize: 16, resize: "vertical", fontFamily: "inherit" }}
      />
    </div>
  );
}

export default function Nilai() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const { daftar, semester, tahunAjaran, memuat, isWali, mapelDiampu } = useKelasSaya({ arsip: true });
  const [rid, setRid] = useState("");
  const [mid, setMid] = useState("");
  const [bantu, setBantu] = useState(false);
  const [kuat, setKuat] = useState("");
  const [perlu, setPerlu] = useState("");
  const [timpa, setTimpa] = useState(false);
  const [tab, setTab] = useState<Tab>("akhir");
  const [hitung, setHitung] = useState<{ timpa: boolean } | null>(null);
  const [dariCentang, setDariCentang] = useState<{ timpa: boolean } | null>(null);
  const [sebutNama] = useSebutNama();
  const pglDesk = (s: MuridKelas) => sebutan(panggilan(s), sebutNama);
  const fileRef = useRef<HTMLInputElement>(null);
  const legerRef = useRef<HTMLInputElement>(null);
  const banyakRef = useRef<HTMLInputElement>(null);
  const [hasilLeger, setHasilLeger] = useState<null | { masuk: number; mapel: number; murid: number; catatan: string[] }>(null);

  useEffect(() => { if (daftar.length && !daftar.some((x) => x.id === rid)) setRid(daftar[0].id); }, [daftar, rid]);
  const r = daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const nilai = useNilai(rid, semester?.id);
  const rapor = useRaporKelas(rid, semester?.id);
  const remedi = useRemediKelas(rid, semester?.id);
  const hadir = useKehadiranPersen(rid, semester?.tanggal_mulai, semester?.tanggal_selesai);

  const mapelBoleh = useMemo<MapelKelas[]>(() => {
    if (!r) return [];
    if (isAdmin || isWali(r)) return isi.mapel;
    const milik = mapelDiampu(r.id);
    return isi.mapel.filter((m) => milik.includes(m.id));
  }, [r, isi.mapel, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps
  const mapelLihat = isi.mapel;
  useEffect(() => { if (mapelLihat.length && !mapelLihat.some((m) => m.id === mid)) setMid((mapelBoleh[0] ?? mapelLihat[0]).id); }, [mapelLihat, mapelBoleh, mid]);
  const m = mapelLihat.find((x) => x.id === mid);
  const boleh = Boolean(m && mapelBoleh.some((x) => x.id === m.id));
  const nilaiMapel = (nilai.data ?? []).filter((n) => n.mapel_id === mid);
  const d = usePenilaian(rid || undefined, mid || undefined, semester?.id);
  const kunciSemester = useKunciKelas(r, semester);
  const terkunci = (s: MuridKelas) => kunciSemester || (!isAdmin && (rapor.data?.find((x) => x.siswa_id === s.id)?.status ?? "draf") !== "draf");
  const komponen = d.komponen.data ?? [];
  const rincian = useMemo(() => new Map(isi.murid.map((s) => [s.id, hitungMurid(s.id, komponen, d.nilai.data ?? [], d.bobot, hadir.data?.get(s.id))])),
    [isi.murid, komponen, d.nilai.data, d.bobot, hadir.data]);
  const teksRincian = (sid: string) => {
    const h = rincian.get(sid);
    if (!h || !komponen.length) return undefined;
    const bag = URUT_JENIS.filter((j) => h.perJenis[j] !== null).map((j) => `${SINGKAT_JENIS[j]} ${Math.round(h.perJenis[j]!)}`);
    const hd = hadir.data?.get(sid);
    if (d.bobot.kehadiran > 0 && hd !== null && hd !== undefined) bag.push(`Hadir ${hd}%`);
    return `Hitungan: ${h.akhir ?? "-"}${bag.length ? ` (${bag.join(" · ")})` : ""}`;
  };
  const terisi = isi.murid.filter((s) => nilaiMapel.find((n) => n.siswa_id === s.id && n.nilai !== null)).length;

  // tanda merah: mapel lain dari data sekelas; mapel terpilih dari data yang sedang disunting (lebih segar)
  const lengkap = useKelengkapanKelas(rid || undefined, semester?.id);
  useEffect(() => { qc.invalidateQueries({ queryKey: ["komponen_nilai", rid, semester?.id, "kelas"] }); qc.invalidateQueries({ queryKey: ["nilai_komponen", rid, semester?.id, "kelas"] });
    qc.invalidateQueries({ queryKey: ["capaian_tp", rid, semester?.id, "kelas"] }); qc.invalidateQueries({ queryKey: ["tujuan_pembelajaran", rid, semester?.id, "kelas"] }); }, [mid, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const mapelKurang = useMemo(() => new Set(lengkap.memuat ? [] : isi.murid.flatMap((s) => cekKelengkapan(s.id, isi.mapel.map((x) => x.id), lengkap, nilai.data ?? []).map((k) => k.mapelId))),
    [lengkap, isi.murid, isi.mapel, nilai.data]);
  const tpKosong = (sid: string) => (d.tp.data ?? []).filter((t) => !d.capaian.data?.some((c) => c.siswa_id === sid && c.tp_id === t.id)).map((t) => t.kode);
  const jmlNilaiKosong = isi.murid.reduce((a, s) => a + komponen.filter((k) => !(d.nilai.data ?? []).some((n) => n.komponen_id === k.id && n.siswa_id === s.id && n.nilai !== null)).length, 0);
  const jmlTpKosong = isi.murid.reduce((a, s) => a + tpKosong(s.id).length, 0);
  const merah: Partial<Record<Tab, number>> = { input: jmlNilaiKosong, centang: jmlTpKosong, akhir: isi.murid.length - terisi };
  const kurangMurid = (sid: string) => {
    const b: string[] = [];
    const h = rincian.get(sid);
    if (h?.kosong.length) b.push(`nilai ${h.kosong.map((j) => SINGKAT_JENIS[j]).join(", ")}`);
    const t = tpKosong(sid);
    if (t.length) b.push(`centang ${t.join(", ")}`);
    return b.length ? b.join(" · ") : undefined;
  };

  async function simpan(siswaId: string, ubah: { nilai?: number | null; capaian?: string | null }) {
    const ada = nilaiMapel.find((n) => n.siswa_id === siswaId);
    try {
      const hasil = await simpanAtauAntre("nilai_akhir",
        [{ siswa_id: siswaId, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: ada?.nilai ?? null, capaian: ada?.capaian ?? null, ...ubah }],
        "siswa_id,mapel_id,semester_id", "Nilai");
      if (hasil === "antre") kabar("Tanpa sinyal: nilai disimpan di HP dan dikirim nanti", "info");
      else qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    } catch (error) {
      kabar(pesanGalat(error), "salah");
      throw error;
    }
  }

  async function susunSemua() {
    if (!m || !kuat.trim()) return kabar("Isi dulu materi yang sudah dikuasai", "salah");
    const isiBaru = isi.murid
      .map((s) => ({ s, n: nilaiMapel.find((x) => x.siswa_id === s.id) }))
      .filter(({ n }) => n?.nilai !== null && n?.nilai !== undefined && (timpa || !n.capaian))
      .map(({ s, n }) => ({
        siswa_id: s.id, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: n!.nilai,
        capaian: susunCapaian(s, n!.nilai, m.kktpEfektif, kuat, perlu, sebutNama),
      }));
    if (!isiBaru.length) return kabar("Tidak ada murid yang perlu diisi. Isi nilai akhir dulu.", "info");
    const { error } = await supabase.from("nilai_akhir").upsert(isiBaru, { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    setBantu(false);
    kabar(`Deskripsi ${isiBaru.length} murid tersusun. Silakan baca dan sunting bila perlu.`);
  }

  async function hitungSemua() {
    if (!m || !hitung) return;
    const tp = d.tp.data ?? [];
    const baris = isi.murid.filter((s) => !terkunci(s)).map((s) => {
      const h = rincian.get(s.id)!;
      if (h.akhir === null) return null;
      const ada = nilaiMapel.find((x) => x.siswa_id === s.id);
      const centang = new Map(tp.map((tpx) => [tpx.id, d.capaian.data?.find((c) => c.siswa_id === s.id && c.tp_id === tpx.id)?.tercapai ?? usulCentang(h.perTP, tpx.id, m.kktpEfektif) ?? undefined])) as Map<string, boolean>;
      const desk = tp.length ? deskripsiTP(pglDesk(s), h.akhir, m.kktpEfektif, tp, centang, h.perTP) : "";
      return { siswa_id: s.id, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: h.akhir,
        capaian: (hitung.timpa || !ada?.capaian) && desk ? desk : ada?.capaian ?? null };
    }).filter(Boolean);
    if (!baris.length) return kabar("Belum ada nilai komponen yang bisa dihitung", "info");
    const { error } = await supabase.from("nilai_akhir").upsert(baris as object[], { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    setHitung(null);
    kabar(`Nilai akhir ${baris.length} murid dihitung${tp.length ? " dan deskripsi disusun dari centang TP" : ""}. Periksa dan sunting bila perlu.`);
  }

  /** Deskripsi dari centang TP tanpa mengubah nilai akhir (cocok untuk nilai yang diisi manual atau lewat leger). */
  function deskDariCentang(s: MuridKelas) {
    if (!m) return "";
    const tp = d.tp.data ?? [];
    const h = rincian.get(s.id);
    const peta = new Map(tp.map((t) => [t.id, d.capaian.data?.find((c) => c.siswa_id === s.id && c.tp_id === t.id)?.tercapai ?? usulCentang(h?.perTP ?? new Map(), t.id, m.kktpEfektif) ?? undefined])) as Map<string, boolean>;
    const na = nilaiMapel.find((x) => x.siswa_id === s.id)?.nilai ?? h?.akhir ?? null;
    return deskripsiTP(pglDesk(s), na, m.kktpEfektif, tp, peta, h?.perTP ?? new Map());
  }
  async function terapkanDariCentang() {
    if (!m || !dariCentang) return;
    const baris = isi.murid.filter((s) => !terkunci(s)).map((s) => {
      const ada = nilaiMapel.find((x) => x.siswa_id === s.id);
      const desk = deskDariCentang(s);
      if (!desk || (!dariCentang.timpa && ada?.capaian?.trim())) return null;
      return { siswa_id: s.id, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: ada?.nilai ?? null, capaian: desk };
    }).filter(Boolean);
    if (!baris.length) return kabar("Tidak ada deskripsi yang perlu diisi. Centang TP dulu, atau pilih Timpa.", "info");
    const { error } = await supabase.from("nilai_akhir").upsert(baris as object[], { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    setDariCentang(null);
    kabar(`Deskripsi ${baris.length} murid disusun dari centang TP. Nilai akhir tidak berubah.`, "berhasil");
  }

  async function unduh() {
    if (!m || !r) return;
    await unduhExcel(`Nilai ${m.singkatan ?? m.nama} kelas ${r.nama}`, [{
      nama: "Nilai",
      kolom: [
        { judul: "ID SIDIANRI", kunci: "id", sembunyi: true, lebar: 38 },
        { judul: "No", kunci: "no", lebar: 6 }, { judul: "Nama murid", kunci: "nama", lebar: 32 },
        { judul: "Nilai akhir", kunci: "nilai", lebar: 12 }, { judul: "Capaian kompetensi", kunci: "capaian", lebar: 90 },
      ],
      data: isi.murid.map((s) => {
        const n = nilaiMapel.find((x) => x.siswa_id === s.id);
        return { id: s.id, no: s.no_absen ?? "", nama: s.nama, nilai: n?.nilai ?? "", capaian: n?.capaian ?? "" };
      }),
    }], [
      `Mapel: ${m.nama} · Kelas ${r.nama} · Semester ${semester?.nomor} ${tahunAjaran?.nama}. KKTP ${m.kktpEfektif}.`,
      "Isi kolom Nilai akhir (0–100) dan Capaian kompetensi, lalu unggah kembali lewat tombol Unggah Excel di layar Nilai.",
      "Jangan mengubah kolom tersembunyi ID SIDIANRI. Sel kosong tidak menghapus nilai yang sudah ada.",
    ]);
  }

  /** Baca satu file Excel nilai per mapel; kembalikan jumlah nilai masuk dan baris dilewati. */
  async function bacaFileMapel(f: File, mp: MapelKelas) {
    const [l] = await bacaExcel(f);
    const iJudul = l.baris.findIndex((b) => b.some((c) => normalJudul(c) === "nilai akhir"));
    if (iJudul < 0) throw new Error(`${f.name}: kolom Nilai akhir tidak ditemukan. Pakai file dari tombol Unduh Excel.`);
    const j = l.baris[iJudul].map(normalJudul);
    const kId = j.indexOf("id sidianri"), kNama = j.indexOf("nama murid"), kNilai = j.indexOf("nilai akhir"), kCap = j.indexOf("capaian kompetensi");
    const lamaMapel = (nilai.data ?? []).filter((x) => x.mapel_id === mp.id);
    const isiBaru = [];
    let lewat = 0;
    for (const b of l.baris.slice(iJudul + 1)) {
      const s = isi.murid.find((x) => x.id === keTeks(b[kId])) ?? isi.murid.find((x) => x.nama.toLowerCase() === String(b[kNama] ?? "").trim().toLowerCase());
      if (!s) { if (b.some((c) => c !== null)) lewat++; continue; }
      const ada = lamaMapel.find((x) => x.siswa_id === s.id);
      const t = keTeks(b[kNilai]);
      const angka = t === null ? ada?.nilai ?? null : Math.round(Number(t.replace(",", ".")));
      if (angka !== null && (isNaN(angka) || angka < 0 || angka > 100)) { lewat++; continue; }
      isiBaru.push({ siswa_id: s.id, rombel_id: rid, mapel_id: mp.id, semester_id: semester!.id, nilai: angka, capaian: (kCap >= 0 ? keTeks(b[kCap]) : null) ?? ada?.capaian ?? null });
    }
    if (!isiBaru.length) throw new Error(`${f.name}: tidak ada baris yang cocok dengan murid kelas ini`);
    const { error } = await supabase.from("nilai_akhir").upsert(isiBaru, { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) throw error;
    return { masuk: isiBaru.length, lewat };
  }

  async function unggah(f?: File) {
    if (!f || !m) return;
    try {
      const h = await bacaFileMapel(f, m);
      qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
      kabar(`${h.masuk} nilai masuk${h.lewat ? `, ${h.lewat} baris dilewati` : ""}`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  /** Banyak file per mapel sekaligus: mapel dikenali dari catatan "Mapel: …" di file atau dari nama file. */
  async function unggahBanyak(daftarFile?: FileList | null) {
    if (!daftarFile?.length || !semester) return;
    const hasil: string[] = [];
    const gagal: string[] = [];
    for (const f of Array.from(daftarFile)) {
      try {
        const lembar = await bacaExcel(f);
        const catatan = lembar.flatMap((l) => l.baris.flat()).map((c) => String(c ?? "")).find((c) => c.startsWith("Mapel: ")) ?? "";
        const namaDiFile = catatan.slice(7).split(" · ")[0].trim().toLowerCase();
        const namaBerkas = f.name.toLowerCase();
        const mp = mapelBoleh.find((x) => x.nama.toLowerCase() === namaDiFile)
          ?? mapelBoleh.find((x) => namaBerkas.includes(`nilai ${(x.singkatan ?? x.nama).toLowerCase()} `))
          ?? mapelBoleh.find((x) => namaBerkas.includes(x.nama.toLowerCase()));
        if (!mp) { gagal.push(`${f.name} (mapel tidak dikenali atau bukan mapel Anda)`); continue; }
        const h = await bacaFileMapel(f, mp);
        hasil.push(`${judulMapel(mp)} ${h.masuk}`);
      } catch (e) {
        gagal.push(pesanGalat(e));
      }
    }
    qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    if (banyakRef.current) banyakRef.current.value = "";
    if (hasil.length) kabar(`Nilai masuk: ${hasil.join(", ")}${gagal.length ? `. Gagal: ${gagal.join("; ")}` : ""}`, gagal.length ? "info" : "berhasil");
    else kabar(gagal.join("; ") || "Tidak ada file yang terbaca", "salah");
  }

  /** Leger: semua mapel dalam satu tabel, urut sesuai urutan mapel rapor. */
  const judulMapel = (x: MapelKelas) => x.singkatan?.trim() || x.nama;
  async function unduhLeger() {
    if (!r) return;
    const semua = nilai.data ?? [];
    await unduhExcel(`Leger nilai akhir kelas ${r.nama} semester ${semester?.nomor}`, [{
      nama: "Leger",
      kolom: [
        { judul: "ID SIDIANRI", kunci: "id", sembunyi: true, lebar: 38 },
        { judul: "No", kunci: "no", lebar: 6 }, { judul: "NISN", kunci: "nisn", lebar: 13 }, { judul: "Nama murid", kunci: "nama", lebar: 32 },
        ...mapelLihat.map((x) => ({ judul: judulMapel(x), kunci: x.id, lebar: Math.max(8, Math.min(16, judulMapel(x).length + 2)) })),
      ],
      data: isi.murid.map((s) => ({
        id: s.id, no: s.no_absen ?? "", nisn: s.nisn ?? "", nama: s.nama,
        ...Object.fromEntries(mapelLihat.map((x) => [x.id, semua.find((n) => n.siswa_id === s.id && n.mapel_id === x.id)?.nilai ?? ""])),
      })),
    }], [
      `Leger nilai akhir · Kelas ${r.nama} · Semester ${semester?.nomor} ${tahunAjaran?.nama}. Urutan mata pelajaran mengikuti pengaturan rapor.`,
      "Isi nilai akhir 0–100 di bawah setiap mata pelajaran, lalu unggah kembali lewat tombol Unggah leger di layar Nilai. Angka desimal dibulatkan.",
      "Boleh menyalin nilai dari tabel Excel Anda sendiri. Jangan mengubah judul kolom mata pelajaran dan kolom tersembunyi ID SIDIANRI. Bila ID terhapus, murid dicocokkan dengan NISN atau nama.",
      "Sel kosong tidak menghapus nilai yang sudah ada. Deskripsi capaian tidak berubah; isi di tab Nilai akhir atau dengan tombol Hitung dari penilaian.",
      ...(mapelBoleh.length < mapelLihat.length ? [`Anda hanya dapat mengunggah nilai mapel yang Anda ampu: ${mapelBoleh.map(judulMapel).join(", ")}. Kolom lain diabaikan saat diunggah.`] : []),
      "Singkatan mapel: " + mapelLihat.map((x) => `${judulMapel(x)} = ${x.nama} (KKTP ${x.kktpEfektif})`).join("; ") + ".",
    ]);
  }

  async function unggahLeger(f?: File) {
    if (!f || !r || !semester) return;
    try {
      const lembar = await bacaExcel(f);
      const l = lembar.find((x) => x.baris.some((b) => b.some((c) => normalJudul(c) === "nama murid"))) ?? lembar[0];
      const iJudul = l.baris.findIndex((b) => b.some((c) => normalJudul(c) === "nama murid"));
      if (iJudul < 0) throw new Error("Kolom Nama murid tidak ditemukan. Pakai file dari tombol Unduh leger.");
      const j = l.baris[iJudul].map(normalJudul);
      const kId = j.indexOf("id sidianri"), kNama = j.indexOf("nama murid"), kNisn = j.indexOf("nisn");
      const lain = new Set(["id sidianri", "no", "nisn", "nama murid", "jumlah", "rata rata", "rerata", "peringkat", ""]);
      const catatan: string[] = [];
      const kolomMapel: { k: number; m: MapelKelas }[] = [];
      j.forEach((h, k) => {
        if (lain.has(h)) return;
        const cocok = mapelLihat.find((x) => normalJudul(judulMapel(x)) === h || normalJudul(x.nama) === h || normalJudul(x.singkatan) === h);
        if (!cocok) { catatan.push(`Kolom "${l.baris[iJudul][k]}" tidak dikenali sebagai mapel kelas ini`); return; }
        if (!mapelBoleh.some((x) => x.id === cocok.id)) { catatan.push(`${cocok.nama} dilewati (bukan mapel yang Anda ampu)`); return; }
        kolomMapel.push({ k, m: cocok });
      });
      if (!kolomMapel.length) throw new Error("Tidak ada kolom mata pelajaran yang bisa diunggah. Pakai file dari tombol Unduh leger.");

      const ada = nilai.data ?? [];
      const nama = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
      const isiBaru: Record<string, unknown>[] = [];
      const muridKena = new Set<string>();
      let takDikenal = 0, salah = 0, kunci = 0;
      for (const b of l.baris.slice(iJudul + 1)) {
        if (!b.some((c) => c !== null && c !== "")) continue;
        const s = isi.murid.find((x) => kId >= 0 && x.id === keTeks(b[kId]))
          ?? isi.murid.find((x) => kNisn >= 0 && x.nisn && x.nisn === keTeks(b[kNisn]))
          ?? isi.murid.find((x) => nama(x.nama) === nama(b[kNama]));
        if (!s) { takDikenal++; continue; }
        if (terkunci(s)) { kunci++; continue; }
        for (const { k, m: mp } of kolomMapel) {
          const t = keTeks(b[k]);
          if (t === null || t === "") continue;
          const angka = Math.round(Number(t.replace(",", ".")));
          if (isNaN(angka) || angka < 0 || angka > 100) { salah++; continue; }
          const lama = ada.find((n) => n.siswa_id === s.id && n.mapel_id === mp.id);
          if (lama?.nilai === angka) continue;
          isiBaru.push({ siswa_id: s.id, rombel_id: rid, mapel_id: mp.id, semester_id: semester.id, nilai: angka, capaian: lama?.capaian ?? null });
          muridKena.add(s.id);
        }
      }
      if (takDikenal) catatan.push(`${takDikenal} baris tidak cocok dengan murid kelas ini`);
      if (kunci) catatan.push(`${kunci} murid dilewati karena rapornya sudah diajukan/terkunci`);
      if (salah) catatan.push(`${salah} sel bukan angka 0–100, dilewati`);
      for (let i = 0; i < isiBaru.length; i += 500) {
        const { error } = await supabase.from("nilai_akhir").upsert(isiBaru.slice(i, i + 500), { onConflict: "siswa_id,mapel_id,semester_id" });
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester.id] });
      setHasilLeger({ masuk: isiBaru.length, mapel: new Set(isiBaru.map((x) => x.mapel_id)).size, murid: muridKena.size, catatan });
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (legerRef.current) legerRef.current.value = "";
    }
  }

  if (memuat) return <><KepalaHalaman judul="Nilai" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Nilai rapor" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} />
      <main className="isi">
        {daftar.length === 0 ? (
          <div className="kartu"><Kosong ikon={PencilLine} judul="Belum ada kelas" ket="Anda belum ditugaskan sebagai wali kelas atau guru mapel." /></div>
        ) : (
          <>
            <div className="kisi-isian dua">
              <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />
              <Pilihan label="Mata pelajaran" nilai={mid} ubah={setMid}
                pilihan={mapelLihat.map((x) => ({ nilai: x.id, label: (mapelKurang.has(x.id) ? "🔴 " : "") + x.nama + (mapelBoleh.some((y) => y.id === x.id) ? "" : " (lihat saja)") }))} />
            </div>
            <KartuBukaKunci r={r} semester={semester} bisaIsi={mapelBoleh.length > 0} />
            {r && semester && mapelBoleh.length > 0 && isi.murid.length > 0 && (
              <div className="kartu" data-tur="leger" style={{ gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: 17, display: "flex", gap: 8, alignItems: "center" }}><Table2 size={20} color="var(--biru)" /> Leger semua mapel (Excel)</h2>
                <p className="kecil-teks redup" style={{ margin: 0 }}>Satu tabel berisi nilai akhir semua mata pelajaran kelas {r.nama}, urut sesuai urutan mapel rapor. Isi atau tempel nilai dari tabel Anda, lalu unggah kembali.</p>
                <div className="baris-tombol">
                  <button className="tombol kedua kecil" onClick={unduhLeger}><Download size={18} /> Unduh leger</button>
                  <button className="tombol kedua kecil" onClick={() => legerRef.current?.click()}><FileUp size={18} /> Unggah leger</button>
                  <input ref={legerRef} type="file" accept=".xlsx" hidden onChange={(e) => unggahLeger(e.target.files?.[0])} />
                  <button className="tombol kedua kecil" onClick={() => banyakRef.current?.click()}><FileUp size={18} /> Unggah banyak file per mapel</button>
                  <input ref={banyakRef} type="file" accept=".xlsx" multiple hidden onChange={(e) => unggahBanyak(e.target.files)} />
                </div>
              </div>
            )}
            {m && r && semester && (
              <div className="pilih-chip" data-tur="tab-nilai">
                {([["akhir", "Nilai akhir"], ["tp", "Daftar TP"], ["input", "Input nilai"], ["centang", "Centang TP"], ["remedi", "Remedi"]] as [Tab, string][]).map(([k, l]) => (
                  <button key={k} className={"chip" + (tab === k ? " terpilih" : "")} onClick={() => setTab(k)}>
                    {l}{(merah[k] ?? 0) > 0 && <span className="titik-merah" aria-label={`${merah[k]} kosong`}>{merah[k]}</span>}
                  </button>
                ))}
              </div>
            )}
            {m && r && semester && tab !== "akhir" && (() => {
              const dasar = { r, m, sid: semester.id, boleh, murid: isi.murid, terkunci, d };
              if (!boleh && tab !== "remedi") return <><Pesan>Mapel ini diampu guru lain. Anda hanya dapat melihat.</Pesan>{tab === "tp" ? <TabTP {...dasar} /> : tab === "input" ? <TabInput {...dasar} /> : <TabCentang {...dasar} hadir={hadir.data} nilaiAkhir={nilai.data ?? []} />}</>;
              return tab === "tp" ? <TabTP {...dasar} /> : tab === "input" ? <TabInput {...dasar} /> : tab === "centang" ? <TabCentang {...dasar} hadir={hadir.data} nilaiAkhir={nilai.data ?? []} segarkanNilai={() => qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester.id] })} />
                : <TabRemedi r={r} m={m} sid={semester.id} boleh={boleh} murid={isi.murid} nilaiAkhir={nilai.data ?? []} remedi={remedi.data ?? []}
                    segarkan={() => qc.invalidateQueries({ queryKey: ["nilai_remedi", rid, semester.id] })} />;
            })()}
            {tab === "akhir" && (<>
            {m && r && semester && <KartuBobot r={r} m={m} sid={semester.id} boleh={boleh} murid={isi.murid} terkunci={terkunci} d={d} />}
            {m && (
              <div className="kartu" style={{ gap: 8 }}>
                <div className="kartu-judul">
                  <h2>{m.nama}</h2>
                  <span className={"lencana " + (terisi === isi.murid.length && terisi ? "hijau" : "oranye")}>{terisi} / {isi.murid.length} terisi</span>
                </div>
                <div className="progres"><div style={{ width: `${isi.murid.length ? (terisi / isi.murid.length) * 100 : 0}%` }} /></div>
                {boleh && <PilihSebutNama contoh={isi.murid[0] ? panggilan(isi.murid[0]) : "Rafa"} />}
                <p className="kecil-teks redup">KKTP {m.kktpEfektif}. Isi TP dan penilaian di tab lain, lalu tekan Hitung dari penilaian. Nilai dan deskripsi tetap bisa diubah langsung; tersimpan otomatis.</p>
                {boleh && (
                  <div className="baris-tombol">
                    <button className="tombol utama kecil" onClick={() => setHitung({ timpa: false })}><Calculator size={18} /> Hitung dari penilaian</button>
                    {(d.tp.data ?? []).length > 0 && <button className="tombol kedua kecil" onClick={() => setDariCentang({ timpa: false })}><Sparkles size={18} /> Deskripsi dari centang TP</button>}
                    <button className="tombol kedua kecil" onClick={() => setBantu(true)}><Sparkles size={18} /> Susun deskripsi manual</button>
                    <button className="tombol kedua kecil" onClick={unduh}><Download size={18} /> Unduh Excel</button>
                    <button className="tombol kedua kecil" onClick={() => fileRef.current?.click()}><FileUp size={18} /> Unggah Excel</button>
                    <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => unggah(e.target.files?.[0])} />
                  </div>
                )}
              </div>
            )}
            {!boleh && m && <Pesan>Mapel ini diampu guru lain. Anda hanya dapat melihat nilainya.</Pesan>}
            {isi.memuat || nilai.isLoading ? <Memuat /> : isi.murid.length === 0 ? (
              <Kosong ikon={PencilLine} judul="Kelas ini belum punya murid" />
            ) : (
              <div className="daftar-menu">
                {isi.murid.map((s) => (
                  <BarisNilai key={s.id + mid} s={s} n={nilaiMapel.find((x) => x.siswa_id === s.id)} kktp={m?.kktpEfektif ?? 70} boleh={boleh}
                    simpan={(u) => simpan(s.id, u)} rincian={teksRincian(s.id)}
                    kurang={kurangMurid(s.id)} />
                ))}
              </div>
            )}
            </>)}
          </>
        )}
      </main>
      {hitung && m && (
        <Lembar judul="Hitung nilai akhir" tutup={() => setHitung(null)}
          kaki={<><button className="tombol kedua" onClick={() => setHitung(null)}>Batal</button><button className="tombol utama" onClick={hitungSemua}><Calculator size={20} /> Hitung</button></>}>
          <Pesan>
            Nilai akhir dihitung dari rata-rata setiap jenis penilaian dan bobotnya. Deskripsi capaian disusun dari centang TP (atau usulan dari nilai bila belum dicentang).
            Murid yang rapornya sudah terkunci dilewati.
          </Pesan>
          <label className="saklar"><input type="checkbox" checked={hitung.timpa} onChange={(e) => setHitung({ timpa: e.target.checked })} />Timpa deskripsi yang sudah ada</label>
          {isi.murid[0] && (d.tp.data ?? []).length > 0 && rincian.get(isi.murid[0].id)?.akhir != null && (
            <Pesan jenis="berhasil">Contoh: {deskripsiTP(pglDesk(isi.murid[0]), rincian.get(isi.murid[0].id)!.akhir, m.kktpEfektif, d.tp.data ?? [],
              new Map((d.tp.data ?? []).map((tpx) => [tpx.id, d.capaian.data?.find((c) => c.siswa_id === isi.murid[0].id && c.tp_id === tpx.id)?.tercapai ?? usulCentang(rincian.get(isi.murid[0].id)!.perTP, tpx.id, m.kktpEfektif) ?? undefined])) as Map<string, boolean>,
              rincian.get(isi.murid[0].id)!.perTP)}</Pesan>
          )}
        </Lembar>
      )}
      {dariCentang && m && (
        <Lembar judul="Deskripsi dari centang TP" tutup={() => setDariCentang(null)}
          kaki={<><button className="tombol kedua" onClick={() => setDariCentang(null)}>Batal</button><button className="tombol utama" onClick={terapkanDariCentang}><Sparkles size={20} /> Susun deskripsi</button></>}>
          <Pesan>Deskripsi capaian disusun dari centang TP setiap murid (TP yang belum dicentang memakai usulan dari nilai). Nilai akhir tidak diubah. Murid yang rapornya terkunci dilewati.</Pesan>
          <label className="saklar"><input type="checkbox" checked={dariCentang.timpa} onChange={(e) => setDariCentang({ timpa: e.target.checked })} />Timpa deskripsi yang sudah ada</label>
          {isi.murid[0] && deskDariCentang(isi.murid[0]) && <Pesan jenis="berhasil">Contoh: {deskDariCentang(isi.murid[0])}</Pesan>}
        </Lembar>
      )}
      {hasilLeger && (
        <Lembar judul="Hasil unggah leger" tutup={() => setHasilLeger(null)} kaki={<button className="tombol utama" onClick={() => setHasilLeger(null)}>Selesai</button>}>
          {hasilLeger.masuk
            ? <Pesan jenis="berhasil">{hasilLeger.masuk} nilai tersimpan untuk {hasilLeger.murid} murid di {hasilLeger.mapel} mata pelajaran.</Pesan>
            : <Pesan>Tidak ada nilai yang berubah. Nilai di file sama dengan yang sudah tersimpan, atau semua sel kosong.</Pesan>}
          {hasilLeger.catatan.length > 0 && (
            <div className="kartu" style={{ gap: 4 }}>
              <strong>Catatan</strong>
              {hasilLeger.catatan.map((c, i) => <span key={i} className="kecil-teks">• {c}</span>)}
            </div>
          )}
          <p className="kecil-teks redup" style={{ margin: 0 }}>Deskripsi capaian tidak berubah. Isi lewat tab Nilai akhir: Hitung dari penilaian atau Susun deskripsi manual.</p>
        </Lembar>
      )}
      {bantu && m && (
        <Lembar judul="Bantu susun deskripsi" tutup={() => setBantu(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBantu(false)}>Batal</button><button className="tombol utama" onClick={susunSemua}>Susun deskripsi</button></>}>
          <Pesan>Kalimat disusun dari nilai akhir: 90 ke atas "sangat baik", di atas KKTP "baik", di bawah KKTP "cukup" dan "perlu bimbingan". Setelah itu deskripsi tiap murid tetap bisa disunting.</Pesan>
          <Isian label="Materi/TP yang sudah dikuasai" value={kuat} onChange={(e) => setKuat(e.target.value)} placeholder="mis. operasi hitung pecahan dan membaca diagram" />
          <Isian label="Materi/TP yang perlu ditingkatkan" value={perlu} onChange={(e) => setPerlu(e.target.value)} placeholder="mis. menyelesaikan soal cerita perbandingan" bantuan="Boleh dikosongkan" />
          <label className="saklar"><input type="checkbox" checked={timpa} onChange={(e) => setTimpa(e.target.checked)} />Timpa deskripsi yang sudah ada</label>
          {isi.murid[0] && <Pesan jenis="berhasil">Contoh: {susunCapaian(isi.murid[0], 85, m.kktpEfektif, kuat || "…", perlu, sebutNama)}</Pesan>}
        </Lembar>
      )}
    </>
  );
}
