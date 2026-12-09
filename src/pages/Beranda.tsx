import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, Sparkles, BookOpen, HeartHandshake, HelpCircle, Megaphone, NotebookPen, Check, ClipboardCheck, FileText, PencilLine, Users, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { usePengumumanAktif, usePeriodeAktif, useRombel, useSekolah } from "../lib/data";
import { romawi, sapaan, tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { LABEL_PERAN } from "../lib/types";
import { Merek } from "../components/Logo";
import { StatusSinkron } from "../components/ui";

type Ubin = { ke: string; label: string; ikon: LucideIcon; warna: string; latar: string; segera?: boolean };

const UBIN: Ubin[] = [
  { ke: "/absensi", label: "Absensi", ikon: ClipboardCheck, warna: "#14804A", latar: "#E3F4EA" },
  { ke: "/jurnal", label: "Jurnal", ikon: BookOpen, warna: "#6D3FD6", latar: "#EDE9FE" },
  { ke: "/nilai", label: "Nilai", ikon: PencilLine, warna: "#1E5AA8", latar: "#E4EDFA" },
  { ke: "/rapor", label: "Rapor", ikon: FileText, warna: "#A85F00", latar: "#FFF1D6" },
  { ke: "/kelas", label: "Murid", ikon: Users, warna: "#B3265E", latar: "#FCE7EF" },
  { ke: "/catatan", label: "Catatan murid", ikon: NotebookPen, warna: "#0E7484", latar: "#DDF3F6" },
  { ke: "/prestasi", label: "Prestasi", ikon: Award, warna: "#A8701A", latar: "#FFF4DC" },
];
const UBIN_KOKU: Ubin = { ke: "/kokurikuler", label: "Kokurikuler", ikon: Sparkles, warna: "#14804A", latar: "#E3F4EA" };
const UBIN_BINA: Ubin = { ke: "/pembinaan", label: "Pembinaan", ikon: HeartHandshake, warna: "#C0392B", latar: "#FDE8E6" };

async function hitung(tabel: string, saring?: (q: any) => any) {
  let q = supabase.from(tabel).select("*", { count: "exact", head: true });
  if (saring) q = saring(q);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

function ChecklistAdmin() {
  const sekolah = useSekolah();
  const { tahunAjaran, semester } = usePeriodeAktif();
  const jumlah = useQuery({
    queryKey: ["ringkas-admin", tahunAjaran?.id, semester?.id],
    enabled: Boolean(tahunAjaran && semester),
    queryFn: async () => ({
      rombel: await hitung("rombel", (q) => q.eq("tahun_ajaran_id", tahunAjaran!.id)),
      murid: await hitung("siswa", (q) => q.eq("status", "aktif")),
      guru: await hitung("profil", (q) => q.eq("aktif", true)),
      pengampu: await hitung("pengampu", (q) => q.eq("semester_id", semester!.id)),
    }),
  });
  const s = sekolah.data;
  const j = jumlah.data;
  const langkah = [
    { label: "Data sekolah dan kepala sekolah", selesai: Boolean(s?.kepala_nama && s?.kepala_nip), ke: "/pengaturan/sekolah" },
    { label: "Logo sekolah dan kop", selesai: Boolean(s?.logo_path), ke: "/pengaturan/sekolah" },
    { label: "Tanggal semester aktif", selesai: Boolean(semester?.tanggal_mulai && semester?.tanggal_rapor), ke: "/pengaturan/tahun-ajaran" },
    { label: "Akun guru", selesai: (j?.guru ?? 0) > 1, ke: "/pengaturan/pengguna", isi: j ? `${j.guru} akun` : undefined },
    { label: "Rombel dan wali kelas", selesai: (j?.rombel ?? 0) > 0, ke: "/pengaturan/rombel", isi: j ? `${j.rombel} rombel` : undefined },
    { label: "Data murid", selesai: (j?.murid ?? 0) > 0, ke: "/pengaturan/murid", isi: j ? `${j.murid} murid` : undefined },
    { label: "Guru pengampu mapel", selesai: (j?.pengampu ?? 0) > 0, ke: "/pengaturan/pengampu" },
  ];
  const beres = langkah.filter((l) => l.selesai).length;
  return (
    <div className="kartu menonjol">
      <div className="kartu-judul">
        <h2>Persiapan data sekolah</h2>
        <span className="redup kecil-teks">{beres} dari {langkah.length} selesai</span>
      </div>
      <div className="progres"><div style={{ width: `${(beres / langkah.length) * 100}%` }} /></div>
      {langkah.map((l) => (
        <Link key={l.label} to={l.ke} style={{ textDecoration: "none", color: "var(--teks)", display: "flex", alignItems: "center", gap: 12, minHeight: 48 }}>
          {l.selesai ? (
            <span style={{ width: 26, height: 26, borderRadius: 999, background: "var(--hijau)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
              <Check size={16} color="#fff" strokeWidth={3} />
            </span>
          ) : (
            <span style={{ width: 26, height: 26, borderRadius: 999, border: "2px solid #C9D6EA", flex: "none" }} />
          )}
          <span style={{ flex: 1, fontSize: 16, fontWeight: 600 }}>{l.label}</span>
          <span className="kecil-teks tebal" style={{ color: l.selesai ? "var(--hijau-teks)" : "var(--oranye-teks)" }}>
            {l.isi ?? (l.selesai ? "Selesai" : "Belum")}
          </span>
          <ChevronRight size={18} color="var(--teks-2)" />
        </Link>
      ))}
    </div>
  );
}

function KelasSaya() {
  const { akses, profil } = useAuth();
  const { tahunAjaran, semester } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const waliIds = akses?.rombel_wali ?? [];
  const terkait = akses?.rombel_terkait ?? [];
  const daftar = (rombel.data ?? []).filter((r) => terkait.includes(r.id));
  const hari = hariIni();
  const laporan = useQuery({
    enabled: waliIds.length > 0,
    queryKey: ["catatan-baru", ...waliIds],
    queryFn: async () => {
      const { count } = await supabase.from("catatan_murid").select("*", { count: "exact", head: true })
        .in("rombel_id", waliIds).eq("status", "baru").eq("jenis", "laporan");
      return count ?? 0;
    },
  });
  const absen = useQuery({
    enabled: waliIds.length > 0,
    queryKey: ["absen-hari-ini", hari, ...waliIds],
    queryFn: async () => {
      const { data } = await supabase.from("absensi_harian").select("rombel_id").eq("tanggal", hari).in("rombel_id", waliIds).limit(1000);
      return new Set((data ?? []).map((x) => x.rombel_id as string));
    },
  });
  return (
    <div className="kartu menonjol">
      <div className="kartu-judul">
        <h2>Kelas saya</h2>
        {semester && <span className="redup kecil-teks">Semester {semester.nomor} · {tahunAjaran?.nama}</span>}
      </div>
      {(laporan.data ?? 0) > 0 && (
        <Link to="/catatan" className="pesan peringatan" style={{ textDecoration: "none" }}>
          <NotebookPen size={18} /> <span><strong>{laporan.data} laporan guru</strong> tentang murid Anda belum ditindaklanjuti.</span>
        </Link>
      )}
      {daftar.length === 0 ? (
        <p className="redup">
          Anda belum ditugaskan ke kelas mana pun. Operator sekolah akan mengatur kelas dan mapel {profil?.nama ? `untuk ${profil.nama}` : ""}.
        </p>
      ) : (
        daftar.map((r) => (
          <Link key={r.id} to={waliIds.includes(r.id) || akses?.rombel_pengganti?.includes(r.id) ? "/absensi" : "/nilai"} style={{ textDecoration: "none", color: "var(--teks)", display: "flex", alignItems: "center", gap: 12, minHeight: 52 }}>
            <span className="inisial">{romawi(r.tingkat)}</span>
            <span style={{ flex: 1, fontSize: 17, fontWeight: 700 }}>Kelas {r.nama}</span>
            {akses?.rombel_pengganti?.includes(r.id) && !waliIds.includes(r.id) ? <span className="lencana oranye">Guru pengganti</span>
            : waliIds.includes(r.id) ? (
              absen.data?.has(r.id) ? <span className="lencana hijau">Absensi hari ini ✓</span> : <span className="lencana oranye">Absensi belum</span>
            ) : <span className="lencana abu">Guru mapel</span>}
            <ChevronRight size={18} color="var(--teks-2)" />
          </Link>
        ))
      )}
    </div>
  );
}

function DaftarPengumuman() {
  const q = usePengumumanAktif();
  const daftar = (q.data ?? []).slice(0, 3);
  if (!daftar.length) return null;
  return (
    <div className="kartu" style={{ gap: 8 }}>
      <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><Megaphone size={20} color="#A85F00" /> Pengumuman</h2>
      {daftar.map((p) => (
        <details key={p.id} style={{ borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 32 }}>{p.judul} <span className="redup kecil-teks">· {tanggalPanjang(p.mulai)}</span></summary>
          <p style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{p.isi}</p>
        </details>
      ))}
    </div>
  );
}

export default function Beranda() {
  const { profil, isAdmin, isPimpinan, akses } = useAuth();
  const sekolah = useSekolah();
  const peranUtama = profil?.peran?.[0];
  const bina = isPimpinan || (akses?.rombel_wali?.length ?? 0) > 0 || (akses?.jumlah_asuh ?? 0) > 0;
  const wali = isAdmin || (akses?.rombel_wali?.length ?? 0) > 0;
  const dasar = [...UBIN.slice(0, 4), ...(wali ? [UBIN_KOKU] : []), ...UBIN.slice(4), ...(bina ? [UBIN_BINA] : [])];
  const ubin: Ubin[] = isPimpinan
    ? [{ ke: "/pantauan", label: "Pantauan", ikon: BarChart3, warna: "#0E2A57", latar: "#FFF1D6" }, ...dasar,
       { ke: "/pengumuman", label: "Pengumuman", ikon: Megaphone, warna: "#A85F00", latar: "#FFF1D6" }]
    : dasar;

  return (
    <>
      <header className="pahlawan">
        <div className="pahlawan-dalam">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Merek />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <StatusSinkron />
              <Link to="/panduan" className="tombol-ikon" aria-label="Panduan" style={{ width: 40, height: 40, background: "rgba(255,255,255,.12)", color: "#fff" }}><HelpCircle size={22} /></Link>
            </div>
          </div>
          <div>
            <h1>{sapaan()}, {(profil?.nama ?? "").split(",")[0].trim().split(/\s+/).slice(0, 2).join(" ")}</h1>
            <p className="sub">
              {peranUtama ? LABEL_PERAN[peranUtama] : "Pengguna"} · {tanggalPanjang(new Date(), true)}
            </p>
            {sekolah.data && <p className="sub">{sekolah.data.nama}</p>}
          </div>
        </div>
      </header>
      <main className="isi angkat">
        {isAdmin ? <ChecklistAdmin /> : <KelasSaya />}
        <DaftarPengumuman />
        <div className="ubin-grid">
          {ubin.map((u) => (
            <Link key={u.label} to={u.ke} className="ubin">
              <span className="ikon" style={{ background: u.latar }}><u.ikon size={28} color={u.warna} /></span>
              {u.label}
              {u.segera && <span className="lencana abu" style={{ fontSize: 11, padding: "1px 7px" }}>Segera</span>}
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
