import { useEffect, useMemo, useState } from "react";
import { sebutan, useSebutNama } from "../lib/sebutNama";
import { PilihSebutNama } from "../components/PilihSebutNama";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Download, FileText, Lock, Plus, Printer, Unlock, Wand2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { KartuBukaKunci, useKunciKelas } from "../components/BukaKunci";
import { useCatatanSikap, useTemplatSikap, rekapSikap } from "../lib/sikap";
import { kemiripan, susunDrafCatatan } from "../lib/catatanWali";
import { pilihanKeputusan, teksKeputusan, type Keputusan } from "../lib/keputusan";
import { panggilan } from "./Nilai";
import type { Dimensi } from "../lib/types";
import { useAuth } from "../lib/auth";
import { unduhExcel } from "../lib/excel";
import { TautanOrtu } from "../components/TautanOrtu";
import { useEkskul, useNilai, useNilaiEkskul, useRaporKelas, useSekolah } from "../lib/data";
import { useIsiKelas, useKelasSaya, type MuridKelas } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { simpanAtauAntre } from "../lib/antrean";
import type { Rapor as DataRapor } from "../lib/types";
import { cekKelengkapan, teksKurang, useKelengkapanKelas } from "../lib/penilaian";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

/** Hal yang tidak boleh ada di catatan wali kelas: angka nilai, juara/peringkat lomba, penghargaan. */
const TERLARANG_CATATAN = [/\b\d{2,3}\b/, /\bnilai(nya)?\s+(rata|akhir|ujian|ulangan|rapor|\d)/i, /\bnilainya\b/i, /\bjuara\b/i, /\bperingkat\b/i, /\branking\b/i, /\bpenghargaan\b/i, /\bmedali\b/i, /\bpiala\b/i, /\bpiagam\b/i];

type Tab = "kehadiran" | "ekskul" | "kokurikuler" | "catatan" | "keputusan" | "selesai";
const PREDIKAT = ["Sangat Baik", "Baik", "Cukup", "Perlu Bimbingan"];

function Teks({ awal, simpan, label, baris = 3, mati }: { awal: string; simpan: (v: string) => void; label: string; baris?: number; mati?: boolean }) {
  const [v, setV] = useState(awal);
  useEffect(() => setV(awal), [awal]);
  return (
    <textarea aria-label={label} value={v} rows={baris} disabled={mati} onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== awal && simpan(v)}
      style={{ width: "100%", padding: 12, borderRadius: 12, border: "2px solid var(--garis)", fontSize: 16, fontFamily: "inherit", resize: "vertical" }} />
  );
}

function Angka({ awal, simpan, label, mati }: { awal: number; simpan: (v: number) => void; label: string; mati?: boolean }) {
  const [v, setV] = useState(String(awal || ""));
  useEffect(() => setV(String(awal || "")), [awal]);
  return (
    <label style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 13, fontWeight: 700 }}>
      {label}
      <input inputMode="numeric" value={v} disabled={mati} placeholder="0" aria-label={label}
        onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={() => Number(v || 0) !== awal && simpan(Number(v || 0))}
        style={{ width: 64, minHeight: 48, textAlign: "center", fontSize: 20, fontWeight: 800, borderRadius: 12, border: "2px solid var(--garis)" }} />
    </label>
  );
}

export default function Rapor() {
  const { isAdmin, profil } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const { daftar, semester, tahunAjaran, memuat, isWali } = useKelasSaya({ arsip: true });
  const [rid, setRid] = useState("");
  const [tab, setTab] = useState<Tab>("kehadiran");
  const [ekskulId, setEkskulId] = useState("");
  const [templat, setTemplat] = useState<null | "kokurikuler" | "catatan">(null);
  const [teksTemplat, setTeksTemplat] = useState("");
  const [ekskulBaru, setEkskulBaru] = useState<string | null>(null);
  const [ekskulBaruWajib, setEkskulBaruWajib] = useState(false);
  const [pakta, setPakta] = useState(false);

  const kelasWali = daftar.filter((r) => isWali(r));
  const pilihan = isAdmin ? daftar : kelasWali.length ? kelasWali : daftar;
  useEffect(() => { if (pilihan.length && !pilihan.some((x) => x.id === rid)) setRid(pilihan[0].id); }, [pilihan, rid]);
  const r = daftar.find((x) => x.id === rid);
  const boleh = isWali(r);
  const [sebutNama] = useSebutNama();
  const isi = useIsiKelas(r);
  const rapor = useRaporKelas(rid, semester?.id);
  const nilai = useNilai(rid, semester?.id);
  const ekskul = useEkskul();
  const nilaiEkskul = useNilaiEkskul(rid, semester?.id);
  useEffect(() => { if (!ekskulId && ekskul.data?.length) setEkskulId(ekskul.data[0].id); }, [ekskul.data, ekskulId]);

  const petaRapor = useMemo(() => new Map((rapor.data ?? []).map((x) => [x.siswa_id, x])), [rapor.data]);
  const final = (rapor.data ?? []).length > 0 && isi.murid.every((s) => petaRapor.get(s.id)?.status === "final");
  const diajukan = (rapor.data ?? []).length > 0 && isi.murid.every((s) => petaRapor.get(s.id)?.status === "diajukan");
  const kunciSemester = useKunciKelas(r, semester);
  const terkunci = ((final || diajukan) && !isAdmin) || kunciSemester;
  const contoh = rapor.data?.find((x) => x.status !== "draf") ?? rapor.data?.find((x) => x.catatan_kembali);
  const [cara, setCara] = useState<"akun" | "lisan">("lisan");
  const lisanBoleh = sekolah.data?.persetujuan_lisan !== false;
  useEffect(() => { if (!lisanBoleh) setCara("akun"); }, [lisanBoleh]);
  const [tglLisan, setTglLisan] = useState(new Date().toISOString().slice(0, 10));
  const segarkan = () => qc.invalidateQueries({ queryKey: ["rapor", rid, semester?.id] });

  async function ubahRapor(siswaId: string, ubah: Partial<DataRapor>) {
    const lama = petaRapor.get(siswaId);
    try {
      const hasil = await simpanAtauAntre("rapor",
        [{ siswa_id: siswaId, rombel_id: rid, semester_id: semester!.id, sakit: lama?.sakit ?? 0, izin: lama?.izin ?? 0, alpa: lama?.alpa ?? 0,
          kokurikuler: lama?.kokurikuler ?? null, catatan_wali: lama?.catatan_wali ?? null, ...ubah }],
        "siswa_id,semester_id", "Data rapor");
      if (hasil === "antre") kabar("Tanpa sinyal: disimpan di HP dan dikirim nanti", "info");
      else segarkan();
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    }
  }

  async function ubahEkskul(s: MuridKelas, predikat: string | null, keterangan?: string) {
    const nama = ekskul.data?.find((e) => e.id === ekskulId)?.nama ?? "ekstrakurikuler";
    const lama = nilaiEkskul.data?.find((n) => n.siswa_id === s.id && n.ekskul_id === ekskulId);
    const wajib = ekskul.data?.find((e) => e.id === ekskulId)?.wajib ?? false;
    if (!predikat && !wajib) {
      // ekskul pilihan: murid tetap tercatat sebagai peserta, hanya predikatnya dikosongkan
      if (lama) await supabase.from("nilai_ekskul").update({ predikat: null }).eq("id", lama.id);
    } else if (!predikat) {
      if (lama) await supabase.from("nilai_ekskul").delete().eq("id", lama.id);
    } else {
      const ket = keterangan ?? (lama?.keterangan || `${predikat}, rutin mengikuti kegiatan ${nama}.`);
      const { error } = await supabase.from("nilai_ekskul").upsert(
        { siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, ekskul_id: ekskulId, predikat, keterangan: ket.replace(/^(Sangat Baik|Baik|Cukup|Perlu Bimbingan)\b/, predikat) },
        { onConflict: "siswa_id,semester_id,ekskul_id" },
      );
      if (error) return kabar(pesanGalat(error), "salah");
    }
    qc.invalidateQueries({ queryKey: ["nilai_ekskul", rid, semester?.id] });
  }

  /** Ikut / tidak ikut ekskul pilihan. */
  async function setPeserta(s: MuridKelas, ikut: boolean) {
    const lama = nilaiEkskul.data?.find((n) => n.siswa_id === s.id && n.ekskul_id === ekskulId);
    const { error } = ikut
      ? await supabase.from("nilai_ekskul").upsert({ siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, ekskul_id: ekskulId, predikat: null, keterangan: null }, { onConflict: "siswa_id,semester_id,ekskul_id" })
      : lama ? await supabase.from("nilai_ekskul").delete().eq("id", lama.id) : { error: null };
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_ekskul", rid, semester?.id] });
  }

  async function semuaEkskul(predikat: string) {
    const e = ekskul.data?.find((x) => x.id === ekskulId);
    const nama = e?.nama ?? "";
    const ket = `${predikat}, rutin mengikuti kegiatan ${nama}.`;
    if (e && !e.wajib) {
      // ekskul pilihan: hanya peserta yang predikatnya masih kosong
      const kosong = (nilaiEkskul.data ?? []).filter((n) => n.ekskul_id === ekskulId && !n.predikat && isi.murid.some((s) => s.id === n.siswa_id));
      if (!kosong.length) return kabar("Tidak ada peserta yang predikatnya kosong. Tandai dulu murid yang ikut.", "info");
      const { error } = await supabase.from("nilai_ekskul").upsert(kosong.map((n) => ({ siswa_id: n.siswa_id, rombel_id: rid, semester_id: semester!.id, ekskul_id: ekskulId, predikat, keterangan: n.keterangan || ket })), { onConflict: "siswa_id,semester_id,ekskul_id" });
      if (error) return kabar(pesanGalat(error), "salah");
      qc.invalidateQueries({ queryKey: ["nilai_ekskul", rid, semester?.id] });
      return kabar(`${kosong.length} peserta diisi "${predikat}"`);
    }
    const isiBaru = isi.murid
      .filter((s) => !nilaiEkskul.data?.some((n) => n.siswa_id === s.id && n.ekskul_id === ekskulId && n.predikat))
      .map((s) => ({ siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, ekskul_id: ekskulId, predikat, keterangan: ket }));
    if (!isiBaru.length) return kabar("Semua murid sudah terisi", "info");
    const { error } = await supabase.from("nilai_ekskul").upsert(isiBaru, { onConflict: "siswa_id,semester_id,ekskul_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_ekskul", rid, semester?.id] });
    kabar(`${isiBaru.length} murid diisi "${predikat}"`);
  }

  async function unduhEkskul() {
    const aktif = (ekskul.data ?? []).filter((e) => (nilaiEkskul.data ?? []).some((n) => n.ekskul_id === e.id));
    await unduhExcel(`Ekstrakurikuler kelas ${r?.nama ?? ""} semester ${semester?.nomor ?? ""}`, [
      { nama: "Rekap", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "Nama murid", kunci: "nama", lebar: 30 }, { judul: "NISN", kunci: "nisn", lebar: 13 },
        ...aktif.map((e) => ({ judul: e.nama, kunci: e.id, lebar: 14 })),
      ], data: isi.murid.map((m, i) => ({ no: m.no_absen ?? i + 1, nama: m.nama, nisn: m.nisn ?? "",
        ...Object.fromEntries(aktif.map((e) => { const n = nilaiEkskul.data?.find((x) => x.siswa_id === m.id && x.ekskul_id === e.id); return [e.id, n ? n.predikat ?? "ikut" : ""]; })) })) },
      { nama: "Keterangan", kolom: [
        { judul: "Nama murid", kunci: "nama", lebar: 30 }, { judul: "Ekstrakurikuler", kunci: "ekskul", lebar: 22 }, { judul: "Wajib/pilihan", kunci: "jenis", lebar: 12 },
        { judul: "Predikat", kunci: "predikat", lebar: 16 }, { judul: "Keterangan di rapor", kunci: "keterangan", lebar: 60 },
      ], data: (nilaiEkskul.data ?? []).map((n) => { const e = ekskul.data?.find((x) => x.id === n.ekskul_id);
        return { nama: isi.murid.find((m) => m.id === n.siswa_id)?.nama ?? "", ekskul: e?.nama ?? "", jenis: e?.wajib ? "Wajib" : "Pilihan", predikat: n.predikat ?? "", keterangan: n.keterangan ?? "" }; })
        .sort((a, b) => a.nama.localeCompare(b.nama, "id")) },
    ], [`Ekstrakurikuler kelas ${r?.nama ?? ""}, semester ${semester?.nomor ?? ""}. "ikut" = peserta, predikat belum diisi.`]);
  }

  async function tambahEkskul() {
    if (!ekskulBaru?.trim()) return;
    const { data, error } = await supabase.from("ekskul").insert({ nama: ekskulBaru.trim(), wajib: ekskulBaruWajib }).select().single();
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["ekskul"] });
    setEkskulId(data.id);
    setEkskulBaru(null);
    setEkskulBaruWajib(false);
  }

  async function ubahJenisEkskul(wajib: boolean) {
    const { error } = await supabase.from("ekskul").update({ wajib }).eq("id", ekskulId);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["ekskul"] });
    kabar(wajib ? "Ekskul ini sekarang wajib untuk semua murid" : "Ekskul ini sekarang pilihan: tandai murid yang ikut", "berhasil");
  }

  async function terapkanTemplat() {
    if (!templat || !teksTemplat.trim()) return;
    const kolom = templat === "kokurikuler" ? "kokurikuler" : "catatan_wali";
    const isiBaru = isi.murid
      .filter((s) => !petaRapor.get(s.id)?.[kolom])
      .map((s) => {
        const lama = petaRapor.get(s.id);
        const pgl = s.nama_panggilan || s.nama.split(" ")[0];
        return {
          siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, sakit: lama?.sakit ?? 0, izin: lama?.izin ?? 0, alpa: lama?.alpa ?? 0,
          kokurikuler: lama?.kokurikuler ?? null, catatan_wali: lama?.catatan_wali ?? null,
          [kolom]: teksTemplat.replace(/\{nama\}/gi, pgl),
        };
      });
    if (!isiBaru.length) return kabar("Semua murid sudah terisi; ubah satu per satu bila perlu", "info");
    const { error } = await supabase.from("rapor").upsert(isiBaru, { onConflict: "siswa_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setTemplat(null);
    setTeksTemplat("");
    kabar(`${isiBaru.length} murid terisi. Sunting supaya sesuai tiap anak.`);
  }

  async function ambilAbsensi() {
    if (!semester) return;
    const dari = semester.tanggal_mulai ?? "1900-01-01";
    const sampai = semester.tanggal_selesai ?? "2999-12-31";
    const { data, error } = await supabase.from("absensi_harian").select("siswa_id, status")
      .eq("rombel_id", rid).gte("tanggal", dari).lte("tanggal", sampai).neq("status", "H").limit(20000);
    if (error) return kabar(pesanGalat(error), "salah");
    const { count } = await supabase.from("absensi_harian").select("*", { count: "exact", head: true })
      .eq("rombel_id", rid).gte("tanggal", dari).lte("tanggal", sampai);
    if (!count) return kabar("Belum ada absensi harian untuk kelas ini di rentang semester", "info");
    const ok = await tanya({
      judul: "Ambil dari absensi harian?",
      isi: `Angka Sakit, Izin, dan Tanpa keterangan semua murid diganti dengan rekap absensi harian ${tanggalPanjang(semester.tanggal_mulai)} sampai ${tanggalPanjang(semester.tanggal_selesai)}. Angka masih bisa diubah sesudahnya.`,
      ya: "Ambil",
    });
    if (!ok) return;
    const baris = isi.murid.map((s) => {
      const milik = (data ?? []).filter((a) => a.siswa_id === s.id);
      const lama = petaRapor.get(s.id);
      return {
        siswa_id: s.id, rombel_id: rid, semester_id: semester.id,
        sakit: milik.filter((a) => a.status === "S").length, izin: milik.filter((a) => a.status === "I").length, alpa: milik.filter((a) => a.status === "A").length,
        kokurikuler: lama?.kokurikuler ?? null, catatan_wali: lama?.catatan_wali ?? null,
      };
    });
    const { error: e2 } = await supabase.from("rapor").upsert(baris, { onConflict: "siswa_id,semester_id" });
    if (e2) return kabar(pesanGalat(e2), "salah");
    segarkan();
    kabar("Kehadiran rapor diisi dari absensi harian");
  }

  // kelengkapan: nilai akhir, penilaian (komponen), centang TP, catatan wali
  const jmlMapel = isi.mapel.length;
  const lengkap = useKelengkapanKelas(rid || undefined, semester?.id);
  const namaMapel = (id: string) => { const m = isi.mapel.find((x) => x.id === id); return m?.singkatan || m?.nama || "Mapel"; };
  const kurang = useMemo(() => isi.murid.map((s) => ({
    s, mapel: cekKelengkapan(s.id, isi.mapel.map((m) => m.id), lengkap, nilai.data ?? []), catatan: Boolean(petaRapor.get(s.id)?.catatan_wali),
    keputusan: semester?.nomor !== 2 || Boolean(petaRapor.get(s.id)?.keputusan),
  })).filter((x) => x.mapel.length || !x.catatan || !x.keputusan), [isi.murid, isi.mapel, lengkap, nilai.data, petaRapor, semester?.nomor]);
  const mapelKurang = useMemo(() => {
    const per = new Map<string, number>();
    for (const x of kurang) for (const k of x.mapel) per.set(k.mapelId, (per.get(k.mapelId) ?? 0) + 1);
    return [...per.entries()];
  }, [kurang]);
  const belumSiap = !lengkap.memuat && kurang.length > 0;

  // ── bahan draf catatan wali kelas ──
  const semester2 = semester?.nomor === 2;
  const templatSikap = useTemplatSikap(rid || undefined);
  const sikap = useCatatanSikap(rid || undefined, semester?.id);
  const bahanLain = useQuery({
    enabled: Boolean(rid && semester && tab === "catatan" && isi.murid.length),
    queryKey: ["bahan-catatan", rid, semester?.id],
    queryFn: async () => {
      const ids = isi.murid.map((s) => s.id);
      let pq = supabase.from("prestasi").select("siswa_id, nama_kegiatan, peringkat, tingkat, tanggal").in("siswa_id", ids);
      if (semester?.tanggal_mulai) pq = pq.gte("tanggal", semester.tanggal_mulai);
      if (semester?.tanggal_selesai) pq = pq.lte("tanggal", semester.tanggal_selesai);
      const [pr, kk] = await Promise.all([
        pq.order("tanggal", { ascending: false }).limit(2000),
        supabase.from("nilai_kokurikuler").select("siswa_id, dimensi, capaian").eq("rombel_id", rid).eq("semester_id", semester!.id).limit(5000),
      ]);
      if (pr.error) throw pr.error;
      if (kk.error) throw kk.error;
      return { prestasi: pr.data ?? [], kokurikuler: kk.data ?? [] };
    },
  });
  function drafUntuk(s: MuridKelas) {
    const namaM = (id: string) => isi.mapel.find((m) => m.id === id)?.nama ?? "";
    const nilaiS = (nilai.data ?? []).filter((n) => n.siswa_id === s.id && n.nilai !== null && isi.mapel.some((m) => m.id === n.mapel_id));
    const urutMapel = [...nilaiS].sort((a, b) => (b.nilai ?? 0) - (a.nilai ?? 0)).map((n) => n.mapel_id);
    const tpLabel = (id: string) => { const t = lengkap.tp.find((x) => x.id === id); return t ? (t.ringkas || t.rumusan) : ""; };
    const cap = lengkap.capaian.filter((c) => c.siswa_id === s.id);
    const tpDari = (ya: boolean) => cap.filter((c) => c.tercapai === ya)
      .map((c) => ({ c, t: lengkap.tp.find((x) => x.id === c.tp_id) })).filter((x) => x.t)
      .sort((a, b) => (ya ? 1 : -1) * (urutMapel.indexOf(a.t!.mapel_id) - urutMapel.indexOf(b.t!.mapel_id)))
      .map(({ t }) => ({ mapel: namaM(t!.mapel_id), tp: tpLabel(t!.id) }));
    const rk = rekapSikap(s.id, sikap.data ?? [], templatSikap.data ?? []);
    const skor = { sangat_baik: 2, baik: 1, perlu_penguatan: 0 } as Record<string, number>;
    const dim = new Map<string, number>();
    for (const k of (bahanLain.data?.kokurikuler ?? []).filter((x) => x.siswa_id === s.id)) dim.set(k.dimensi, (dim.get(k.dimensi) ?? 0) + (skor[k.capaian] ?? 0));
    const rp = petaRapor.get(s.id);
    return susunDrafCatatan({
      pgl: sebutan(panggilan(s), sebutNama), kunci: s.id,
      nilai: nilaiS.map((n) => ({ mapel: namaM(n.mapel_id), nilai: n.nilai as number })),
      tpTercapai: tpDari(true), tpBelum: tpDari(false),
      sikapMenonjol: rk.menonjol.map((x) => x.teks), sikapDibina: rk.dibina.map((x) => x.teks),
      kokurikuler: [...dim.entries()].filter(([, v]) => v > 0).map(([d, v]) => ({ dimensi: d as Dimensi, skor: v })),
      prestasi: (bahanLain.data?.prestasi ?? []).filter((x) => x.siswa_id === s.id).map((x) => ({ nama: x.nama_kegiatan, peringkat: x.peringkat, tingkat: x.tingkat })),
      ekskul: (nilaiEkskul.data ?? []).filter((n) => n.siswa_id === s.id).map((n) => ({ nama: ekskul.data?.find((e) => e.id === n.ekskul_id)?.nama ?? "", predikat: n.predikat ?? "" })),
      absen: rp ? (rp.sakit ?? 0) + (rp.izin ?? 0) + (rp.alpa ?? 0) : null,
    });
  }
  async function susunDraf(semua: boolean, hanya?: MuridKelas) {
    if (bahanLain.isLoading || sikap.isLoading || lengkap.memuat) return kabar("Data masih dimuat, coba lagi sebentar", "info");
    const sasaran = hanya ? [hanya] : isi.murid.filter((s) => semua || !petaRapor.get(s.id)?.catatan_wali);
    if (!sasaran.length) return kabar("Semua murid sudah punya catatan. Pakai tombol draf pada murid tertentu untuk menyusun ulang.", "info");
    if (hanya && petaRapor.get(hanya.id)?.catatan_wali && !(await tanya({ judul: "Ganti catatan?", isi: "Catatan yang sudah ditulis diganti draf baru.", ya: "Ganti" }))) return;
    const baris = sasaran.map((s) => {
      const lama = petaRapor.get(s.id);
      return { siswa_id: s.id, rombel_id: rid, semester_id: semester!.id, sakit: lama?.sakit ?? 0, izin: lama?.izin ?? 0, alpa: lama?.alpa ?? 0,
        kokurikuler: lama?.kokurikuler ?? null, catatan_wali: drafUntuk(s) };
    });
    const { error } = await supabase.from("rapor").upsert(baris, { onConflict: "siswa_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar(hanya ? "Draf tersusun. Baca dan sunting." : `Draf ${baris.length} murid tersusun. Baca dan sunting supaya sesuai tiap anak.`);
  }
  /** Peringatan catatan: sangat mirip dengan murid lain, atau tidak menyebut nama anak. */
  function peringatanCatatan(s: MuridKelas): string | null {
    const c = petaRapor.get(s.id)?.catatan_wali?.trim();
    if (!c) return null;
    const pgl = panggilan(s);
    const terlarang = TERLARANG_CATATAN.map((r) => c.match(r)?.[0]).find(Boolean);
    if (terlarang) return `Catatan wali tidak boleh menyebut nilai/angka, juara lomba, atau penghargaan (ditemukan: "${terlarang}"). Hal itu sudah tercantum di bagian lain rapor.`;
    if (sebutNama && !c.toLowerCase().includes(pgl.toLowerCase()) && !c.toLowerCase().includes(s.nama.split(" ")[0].toLowerCase())) return "Catatan belum menyebut nama anak ini. Pastikan isinya khusus tentang dia.";
    const namaSemua = isi.murid.flatMap((x) => [x.nama, panggilan(x)]);
    for (const o of isi.murid) {
      if (o.id === s.id) continue;
      const c2 = petaRapor.get(o.id)?.catatan_wali?.trim();
      if (c2 && kemiripan(c, c2, namaSemua) >= 0.6) return `Catatan ini sangat mirip dengan catatan ${o.nama}. Tambahkan hal khusus tentang ${pgl}.`;
    }
    return null;
  }

  const teksPakta = `Saya, ${profil?.nama ?? ""}, wali kelas ${r?.nama ?? ""}, menyatakan bahwa nilai dan rapor semester ini telah saya laporkan dan disetujui secara lisan oleh Kepala Sekolah pada ${tanggalPanjang(tglLisan, true)}. Saya bertanggung jawab penuh atas kebenaran pernyataan ini.`;

  async function ajukan() {
    if (cara === "lisan" && !pakta) return kabar("Centang pernyataan terlebih dahulu", "salah");
    if (lengkap.memuat) return kabar("Tunggu, kelengkapan nilai sedang diperiksa", "info");
    if (belumSiap) {
      if (!isAdmin) return kabar("Masih ada nilai, centang TP, atau catatan yang kosong. Lengkapi dulu (lihat daftar merah).", "salah");
      if (!(await tanya({ judul: "Data belum lengkap", isi: `${kurang.length} murid masih punya isian kosong. Operator tetap bisa mengajukan; yakin lanjut?`, ya: "Tetap ajukan", bahaya: true }))) return;
    }
    const s = sekolah.data;
    const tgl = semester?.tanggal_rapor ?? new Date().toISOString().slice(0, 10);
    const isiBaru = isi.murid.map((m) => {
      const lama = petaRapor.get(m.id);
      return {
        siswa_id: m.id, rombel_id: rid, semester_id: semester!.id, sakit: lama?.sakit ?? 0, izin: lama?.izin ?? 0, alpa: lama?.alpa ?? 0,
        kokurikuler: lama?.kokurikuler ?? null, catatan_wali: lama?.catatan_wali ?? null, keputusan: lama?.keputusan ?? null,
        status: cara === "lisan" ? "final" : "diajukan", cara_setuju: cara === "lisan" ? "lisan" : null,
        pakta: cara === "lisan" ? teksPakta : null, tanggal_lisan: cara === "lisan" ? tglLisan : null, catatan_kembali: null,
        wali_nama: isi.wali?.nama ?? null, wali_nip: isi.wali?.nip ?? null,
        kepsek_nama: s?.kepala_nama ?? null, kepsek_nip: s?.kepala_nip ?? null, tanggal_rapor: tgl,
        difinalkan_pada: cara === "lisan" ? new Date().toISOString() : null,
      };
    });
    const { error } = await supabase.from("rapor").upsert(isiBaru, { onConflict: "siswa_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setPakta(false);
    kabar(cara === "lisan" ? "Rapor disetujui. Kepala sekolah menerima pemberitahuan." : "Terkirim ke kepala sekolah");
  }

  async function bukaKembali() {
    if (!(await tanya({ judul: "Buka kembali rapor kelas ini?", isi: "Wali kelas bisa mengubah data rapor lagi. Perubahan tercatat di log.", ya: "Buka kembali" }))) return;
    const { error } = await supabase.rpc("putuskan_rapor", { r: rid, s: semester!.id, aksi: "batalkan", catatan: "Dibuka kembali oleh operator" });
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    kabar("Rapor dibuka kembali");
  }

  if (memuat) return <><KepalaHalaman judul="Rapor" /><Memuat /></>;

  const TAB: { k: Tab; l: string }[] = [
    { k: "kehadiran", l: "Kehadiran" }, { k: "ekskul", l: "Ekskul" }, { k: "kokurikuler", l: "Kokurikuler" },
    { k: "catatan", l: "Catatan wali" }, ...(semester2 ? [{ k: "keputusan" as Tab, l: "Keputusan" }] : []), { k: "selesai", l: "Ajukan & cetak" },
  ];

  return (
    <>
      <KepalaHalaman judul="Rapor" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined}
        aksi={r ? <Link className="tombol-ikon" to={`/cetak?kelas=${r.id}`} aria-label="Cetak rapor" style={{ background: "rgba(255,255,255,.12)", color: "#fff" }}><Printer /></Link> : undefined} />
      <main className="isi">
        {pilihan.length === 0 ? (
          <div className="kartu"><Kosong ikon={FileText} judul="Belum ada kelas" ket="Halaman ini untuk wali kelas." /></div>
        ) : (
          <>
            {pilihan.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={pilihan.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            {(final || diajukan) && tab !== "selesai" && <Pesan jenis={final ? "berhasil" : "info"}>Rapor kelas {r?.nama} {final ? "sudah disetujui" : "menunggu persetujuan kepala sekolah"} dan terkunci{isAdmin ? " (operator tetap bisa mengubah)" : ""}.</Pesan>}
            {!boleh && <Pesan>Anda bukan wali kelas ini; data hanya bisa dilihat.</Pesan>}
            <KartuBukaKunci r={r} semester={semester} bisaIsi={boleh} />
            <div className="pilih-chip" role="tablist" data-tur="tab-rapor" style={{ overflowX: "auto", flexWrap: "nowrap", paddingBottom: 4 }}>
              {TAB.map((t) => (
                <button key={t.k} role="tab" aria-selected={tab === t.k} className={"chip" + (tab === t.k ? " terpilih" : "")} onClick={() => setTab(t.k)} style={{ flex: "none" }}>{t.l}</button>
              ))}
            </div>

            {isi.memuat || rapor.isLoading ? <Memuat /> : isi.murid.length === 0 ? <Kosong ikon={FileText} judul="Kelas ini belum punya murid" /> : (
              <>
                {tab === "kehadiran" && (
                  <>
                    <Pesan>Isi jumlah hari Sakit, Izin, dan Tanpa keterangan selama semester. Kosong berarti 0 (tercetak "-").</Pesan>
                    {boleh && !terkunci && (
                      <button className="tombol kedua" onClick={ambilAbsensi}><ClipboardCheck size={20} /> Ambil dari absensi harian</button>
                    )}
                    <div className="daftar-menu">
                      {isi.murid.map((s) => {
                        const x = petaRapor.get(s.id);
                        return (
                          <div key={s.id} className="kartu" style={{ gap: 8, padding: 12 }}>
                            <div className="tebal">{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</div>
                            <div style={{ display: "flex", gap: 12 }}>
                              <Angka label="Sakit" awal={x?.sakit ?? 0} mati={!boleh || terkunci} simpan={(v) => ubahRapor(s.id, { sakit: v })} />
                              <Angka label="Izin" awal={x?.izin ?? 0} mati={!boleh || terkunci} simpan={(v) => ubahRapor(s.id, { izin: v })} />
                              <Angka label="Tanpa ket." awal={x?.alpa ?? 0} mati={!boleh || terkunci} simpan={(v) => ubahRapor(s.id, { alpa: v })} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {tab === "ekskul" && (
                  <>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                      <div style={{ flex: 1 }}>
                        <Pilihan label="Ekstrakurikuler" nilai={ekskulId} ubah={setEkskulId} pilihan={(ekskul.data ?? []).filter((e) => e.aktif).map((e) => ({ nilai: e.id, label: e.nama + (e.wajib ? " (wajib)" : "") }))} />
                      </div>
                      {boleh && <button className="tombol kedua" onClick={() => setEkskulBaru("")}><Plus size={20} /> Ekskul lain</button>}
                    </div>
                    <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={unduhEkskul} disabled={!nilaiEkskul.data?.length}><Download size={18} /> Unduh Excel ekskul kelas ini</button>
                    {(() => {
                      const e = ekskul.data?.find((x) => x.id === ekskulId);
                      const wajib = e?.wajib ?? false;
                      const peserta = (s2: MuridKelas) => nilaiEkskul.data?.find((x) => x.siswa_id === s2.id && x.ekskul_id === ekskulId);
                      const jmlPeserta = isi.murid.filter((s2) => peserta(s2)).length;
                      const urut = wajib ? isi.murid : [...isi.murid].sort((a2, b2) => Number(Boolean(peserta(b2))) - Number(Boolean(peserta(a2))));
                      return (<>
                        <Pesan>
                          {wajib
                            ? <><strong>{e?.nama}</strong> adalah ekskul <strong>wajib</strong>: semua murid mengikutinya dan tercantum di rapor.</>
                            : <><strong>{e?.nama}</strong> adalah ekskul <strong>pilihan</strong>: tandai <strong>Ikut</strong> hanya untuk murid pesertanya ({jmlPeserta} dari {isi.murid.length} murid). Murid yang tidak ikut tidak tercantum di rapor.</>}
                        </Pesan>
                        {boleh && !terkunci && (
                          <div className="baris-tombol">
                            <button className="tombol kedua kecil" onClick={() => semuaEkskul("Baik")}><Wand2 size={18} /> {wajib ? 'Isi "Baik" untuk yang kosong' : 'Isi "Baik" untuk peserta yang kosong'}</button>
                            {isAdmin && e && <button className="tombol kedua kecil" onClick={() => ubahJenisEkskul(!wajib)}>Jadikan {wajib ? "pilihan" : "wajib"}</button>}
                          </div>
                        )}
                        <div className="daftar-menu">
                          {urut.map((s2) => {
                            const n = peserta(s2);
                            const ikut = wajib || Boolean(n);
                            return (
                              <div key={s2.id} className="kartu" style={{ gap: 8, padding: 12, opacity: ikut ? 1 : 0.75 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <div className="tebal" style={{ flex: 1 }}>{s2.no_absen ? `${s2.no_absen}. ` : ""}{s2.nama}</div>
                                  {!wajib && (
                                    <button className={"chip" + (n ? " terpilih" : "")} disabled={!boleh || terkunci}
                                      onClick={() => setPeserta(s2, !n)} aria-pressed={Boolean(n)}>{n ? "✓ Ikut" : "Tidak ikut"}</button>
                                  )}
                                </div>
                                {ikut && (
                                  <div className="pilih-chip">
                                    {PREDIKAT.map((p) => (
                                      <button key={p} className={"chip" + (n?.predikat === p ? " terpilih" : "")} disabled={!boleh || terkunci}
                                        onClick={() => ubahEkskul(s2, n?.predikat === p ? null : p)}>{p}</button>
                                    ))}
                                  </div>
                                )}
                                {n?.predikat && <Teks label={`Keterangan ekskul ${s2.nama}`} baris={2} awal={n.keterangan ?? ""} mati={!boleh || terkunci} simpan={(v) => ubahEkskul(s2, n.predikat, v)} />}
                              </div>
                            );
                          })}
                        </div>
                      </>);
                    })()}
                  </>
                )}

                {(tab === "kokurikuler" || tab === "catatan") && (
                  <>
                    <Pesan>
                      {tab === "kokurikuler"
                        ? "Satu paragraf tentang capaian murid pada kegiatan kokurikuler semester ini (dimensi profil lulusan)."
                        : "Catatan menyebut kekuatan nyata anak, bukti capaiannya, lalu satu harapan yang membangun. Hindari kalimat yang sama untuk semua murid."}
                    </Pesan>
                    {boleh && !terkunci && tab === "kokurikuler" && (
                      <Link className="tombol utama" to="/kokurikuler"><Wand2 size={20} /> Nilai kegiatan kokurikuler dan susun otomatis</Link>
                    )}
                    {boleh && !terkunci && tab === "catatan" && (
                      <button className="tombol utama" onClick={() => susunDraf(false)}><Wand2 size={20} /> Susun draf dari data anak (yang masih kosong)</button>
                    )}
                    {boleh && !terkunci && tab === "kokurikuler" && (
                      <button className="tombol kedua" onClick={() => setTemplat("kokurikuler")}><Wand2 size={20} /> Isi yang kosong dengan templat</button>
                    )}
                    {tab === "catatan" && <>
                      <p className="kecil-teks redup">Draf disusun dari TP yang dikuasai, sikap menonjol, kokurikuler, ekskul, dan kehadiran tiap anak: kekuatan + bukti + satu harapan. Draf tidak menyebut angka nilai, juara lomba, atau penghargaan. Wajib dibaca dan disunting.</p>
                      {boleh && <PilihSebutNama contoh={isi.murid[0] ? panggilan(isi.murid[0]) : "Rafa"} />}
                    </>}
                    <div className="daftar-menu">
                      {isi.murid.map((s) => {
                        const x = petaRapor.get(s.id);
                        const kolom = tab === "kokurikuler" ? "kokurikuler" : "catatan_wali";
                        const peringatan = tab === "catatan" ? peringatanCatatan(s) : null;
                        return (
                          <div key={s.id} className="kartu" style={{ gap: 8, padding: 12 }}>
                            <div className="tebal">{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</div>
                            <Teks label={`${tab} ${s.nama}`} awal={(x?.[kolom] as string) ?? ""} baris={4} mati={!boleh || terkunci}
                              simpan={(v) => ubahRapor(s.id, { [kolom]: v.trim() || null })} />
                            {peringatan && <span className="lencana oranye" style={{ whiteSpace: "normal" }}>{peringatan}</span>}
                            {tab === "catatan" && boleh && !terkunci && (
                              <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => susunDraf(true, s)}><Wand2 size={16} /> {x?.catatan_wali ? "Susun ulang draf" : "Susun draf"}</button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {tab === "keputusan" && r && (
                  <>
                    <Pesan>Keputusan tercetak di rapor semester 2 setelah catatan wali kelas, ikut disetujui kepala sekolah bersama rapor, dan menjadi dasar Proses Kenaikan kelas.</Pesan>
                    {boleh && !terkunci && (
                      <button className="tombol kedua" onClick={async () => {
                        const k: Keputusan = r.tingkat >= 6 ? "lulus" : "naik";
                        const kosong = isi.murid.filter((s) => !petaRapor.get(s.id)?.keputusan);
                        if (!kosong.length) return kabar("Semua murid sudah punya keputusan", "info");
                        for (const s of kosong) await ubahRapor(s.id, { keputusan: k });
                        kabar(`${kosong.length} murid diisi "${teksKeputusan(k, r.tingkat)}"`);
                      }}><Wand2 size={20} /> Isi "{teksKeputusan(r.tingkat >= 6 ? "lulus" : "naik", r.tingkat)}" untuk yang kosong</button>
                    )}
                    <div className="daftar-menu">
                      {isi.murid.map((s) => {
                        const kp = petaRapor.get(s.id)?.keputusan ?? null;
                        return (
                          <div key={s.id} className="kartu" style={{ gap: 8, padding: 12 }}>
                            <div className="tebal">{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</div>
                            <div className="pilih-chip">
                              {pilihanKeputusan(r.tingkat).map((k) => (
                                <button key={k} className={"chip" + (kp === k ? " terpilih" : "")} disabled={!boleh || terkunci}
                                  onClick={() => ubahRapor(s.id, { keputusan: kp === k ? null : k })}>{teksKeputusan(k, r.tingkat)}</button>
                              ))}
                            </div>
                            {!kp && <span className="kecil-teks" style={{ color: "var(--merah)", fontWeight: 600 }}>Belum diisi</span>}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {tab === "selesai" && (
                  <>
                    <div className="kartu">
                      <h2>Kelengkapan kelas {r?.nama}</h2>
                      <p>{isi.murid.length} murid · {jmlMapel} mapel · tanggal rapor {tanggalPanjang(semester?.tanggal_rapor)}</p>
                      {!semester?.tanggal_rapor && <Pesan jenis="peringatan">Tanggal rapor belum diatur operator (Pengaturan → Tahun ajaran). Bila tetap diselesaikan, tanggal hari ini yang dipakai.</Pesan>}
                      {lengkap.memuat ? <Memuat /> : kurang.length === 0 ? (
                        <Pesan jenis="berhasil">Semua nilai akhir, penilaian, centang TP, dan catatan wali kelas sudah terisi. Rapor siap diajukan.</Pesan>
                      ) : (
                        <>
                          <Pesan jenis="salah">
                            Rapor belum bisa diajukan: {kurang.length} murid masih punya isian kosong{mapelKurang.length ? ` di ${mapelKurang.length} mapel` : ""}.
                            Minta guru mapel melengkapi di menu Nilai (tab Input nilai dan Centang TP).
                          </Pesan>
                          {mapelKurang.length > 0 && (
                            <div className="pilih-chip">
                              {mapelKurang.map(([mid, n]) => <span key={mid} className="lencana merah">{namaMapel(mid)} · {n} murid</span>)}
                            </div>
                          )}
                          <div className="bungkus-tabel">
                            <table className="tabel">
                              <thead><tr><th>Murid</th><th>Yang masih kosong</th><th>Catatan wali</th>{semester?.nomor === 2 && <th>Keputusan</th>}</tr></thead>
                              <tbody>
                                {kurang.map(({ s, mapel, catatan, keputusan }) => (
                                  <tr key={s.id}>
                                    <td>{s.nama}</td>
                                    <td style={{ color: "var(--merah)" }}>{mapel.length ? mapel.map((k) => `${namaMapel(k.mapelId)}: ${teksKurang(k)}`).join("; ") : "-"}</td>
                                    <td style={{ color: catatan ? undefined : "var(--merah)", fontWeight: catatan ? 400 : 700 }}>{catatan ? "Ada" : "Belum"}</td>
                                    {semester?.nomor === 2 && <td style={{ color: keputusan ? undefined : "var(--merah)", fontWeight: keputusan ? 400 : 700 }}>{keputusan ? "Ada" : "Belum"}</td>}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                    <Link className="tombol pelita" to={`/cetak?kelas=${rid}`}><Printer size={20} /> Pratinjau dan cetak rapor</Link>
                    {contoh?.catatan_kembali && contoh.status === "draf" && (
                      <Pesan jenis="peringatan">Dikembalikan kepala sekolah: {contoh.catatan_kembali}</Pesan>
                    )}
                    {diajukan && <Pesan>Rapor sudah diajukan dan menunggu persetujuan kepala sekolah. Data rapor dan nilai terkunci sementara.</Pesan>}
                    {final && contoh && (
                      <Pesan jenis="berhasil">
                        {contoh.cara_setuju === "lisan"
                          ? `Disetujui lewat pakta integritas (persetujuan lisan ${tanggalPanjang(contoh.tanggal_lisan)}). ${contoh.diketahui_pada ? "Kepala sekolah sudah menandai tahu." : "Menunggu kepala sekolah menandai tahu."}`
                          : `Disetujui kepala sekolah ${tanggalPanjang(contoh.difinalkan_pada?.slice(0, 10))}.`}
                      </Pesan>
                    )}
                    {boleh && !final && !diajukan && (
                      <div className="kartu">
                        <h2>Ajukan rapor</h2>
                        <p>Pilih cara persetujuan. Setelah disetujui, data rapor terkunci dan nama serta NIP wali kelas dan kepala sekolah disimpan pada rapor semester ini.</p>
                        {([["akun", "Kirim ke akun kepala sekolah", "Kepala sekolah menyetujui lewat aplikasi"], ["lisan", "Sudah disetujui secara lisan", "Saya isi pakta integritas, rapor langsung disetujui"]] as const).filter(([k]) => k === "akun" || lisanBoleh).map(([k, judul, ket]) => (
                          <button key={k} onClick={() => setCara(k)} aria-pressed={cara === k}
                            style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, textAlign: "left", minHeight: 72, padding: "12px 14px", borderRadius: 18, cursor: "pointer",
                              border: `2px solid ${cara === k ? "var(--biru)" : "var(--garis)"}`, background: cara === k ? "var(--biru-muda)" : "#fff", color: "var(--teks)" }}>
                            <span style={{ fontSize: 16, fontWeight: 700 }}>{judul}</span>
                            <span className="kecil-teks redup">{ket}</span>
                          </button>
                        ))}
                        {cara === "lisan" && (
                          <div style={{ display: "flex", flexDirection: "column", gap: 10, background: "var(--latar)", borderRadius: 16, padding: 14 }}>
                            <Isian label="Tanggal persetujuan lisan" type="date" value={tglLisan} onChange={(e) => setTglLisan(e.target.value)} />
                            <p style={{ fontSize: 15, lineHeight: 1.55 }}>{teksPakta}</p>
                            <label className="saklar"><input type="checkbox" checked={pakta} onChange={(e) => setPakta(e.target.checked)} />Saya menyatakan pernyataan di atas benar</label>
                            <span className="kecil-teks redup">Pemberitahuan otomatis masuk ke akun kepala sekolah, dan tercatat di log.</span>
                          </div>
                        )}
                        {belumSiap && <Pesan jenis="salah">Tombol terkunci sampai semua isian di atas lengkap{isAdmin ? " (operator tetap bisa mengajukan)" : ""}.</Pesan>}
                        <button className="tombol utama" onClick={ajukan} disabled={(cara === "lisan" && !pakta) || lengkap.memuat || (belumSiap && !isAdmin)}>
                          <Lock size={20} /> {cara === "akun" ? "Kirim ke Kepala Sekolah" : "Setujui dengan Pakta Integritas"}
                        </button>
                      </div>
                    )}
                    {final && (boleh || isAdmin) && r && semester && isi.murid.length > 0 && <TautanOrtu r={r} semester={semester} murid={isi.murid} sekolahNama={sekolah.data?.nama ?? ""} />}
                    {(final || diajukan) && isAdmin && <button className="tombol kedua" onClick={bukaKembali}><Unlock size={20} /> Buka kembali (operator)</button>}
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
      {templat && (
        <Lembar judul={templat === "kokurikuler" ? "Templat kokurikuler" : "Templat catatan wali kelas"} tutup={() => setTemplat(null)}
          kaki={<><button className="tombol kedua" onClick={() => setTemplat(null)}>Batal</button><button className="tombol utama" onClick={terapkanTemplat}>Isi yang kosong</button></>}>
          <Pesan>Tulis {"{nama}"} untuk nama panggilan murid. Hanya murid yang belum terisi yang diisi; sesudahnya sunting supaya tiap anak berbeda.</Pesan>
          <label className="isian">
            <span>Teks</span>
            <textarea rows={5} value={teksTemplat} onChange={(e) => setTeksTemplat(e.target.value)}
              placeholder={templat === "kokurikuler"
                ? "Ananda {nama} aktif dalam kegiatan Gerakan Sekolah Bersih, menunjukkan kolaborasi dan kemandirian yang baik dalam menjaga kebersihan kelas."
                : "Ananda {nama} …"} />
          </label>
        </Lembar>
      )}
      {ekskulBaru !== null && (
        <Lembar judul="Tambah ekstrakurikuler" tutup={() => setEkskulBaru(null)}
          kaki={<><button className="tombol kedua" onClick={() => setEkskulBaru(null)}>Batal</button><button className="tombol utama" onClick={tambahEkskul}>Tambah</button></>}>
          <Isian label="Nama ekskul" value={ekskulBaru} onChange={(e) => setEkskulBaru(e.target.value)} placeholder="mis. Tari daerah, Tahfiz, Sepak bola" />
          <div className="isian">
            <span>Jenis</span>
            <div className="pilih-chip">
              <button type="button" className={"chip" + (!ekskulBaruWajib ? " terpilih" : "")} onClick={() => setEkskulBaruWajib(false)}>Pilihan (hanya peserta)</button>
              <button type="button" className={"chip" + (ekskulBaruWajib ? " terpilih" : "")} onClick={() => setEkskulBaruWajib(true)}>Wajib (semua murid)</button>
            </div>
            <small>Ekskul pilihan hanya tercantum di rapor murid yang ditandai Ikut.</small>
          </div>
        </Lembar>
      )}
    </>
  );
}
