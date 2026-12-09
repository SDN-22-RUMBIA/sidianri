import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlarmClock, ArrowRight, Check, ChevronRight, HelpCircle, NotebookPen, Search, Star, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { usePengumumanAktif, usePeriodeAktif, useRombel, useSekolah, useSiswa } from "../lib/data";
import { romawi, sapaan, tanggalPanjang } from "../lib/format";
import { hariIni, keDate } from "../lib/tanggal";
import { daftarMenu, type ItemMenu } from "../lib/menu";
import { useFokusSekolah } from "../lib/raporPendidikan";
import { LABEL_PERAN } from "../lib/types";
import { Merek } from "../components/Logo";
import { IkonWarna, type NamaIkon } from "../components/IkonWarna";
import { Lembar, Pesan, StatusSinkron } from "../components/ui";
import { MasukkanKodePengganti } from "../components/GuruPengganti";
import { usePendaftaranMenunggu } from "../components/PendaftaranAkun";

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
      <MasukkanKodePengganti />
    </div>
  );
}

/** Sisa hari sampai data semester terkunci otomatis (null bila tidak diatur atau sudah lewat). */
function useSisaKunci() {
  const { semester } = usePeriodeAktif();
  const k = semester?.kunci_otomatis;
  if (!k) return { sisa: null, tanggal: null };
  const sisa = Math.round((keDate(k).getTime() - keDate(hariIni()).getTime()) / 86400000);
  return { sisa: sisa >= 0 ? sisa : null, tanggal: k };
}

const teksSisa = (sisa: number) => (sisa === 0 ? "Hari ini hari terakhir" : sisa === 1 ? "Besok hari terakhir" : `${sisa} hari lagi`);

/** Pengingat batas input: tampil 7 hari terakhir; muncul sebagai jendela sekali pada H-7 dan H-1. */
function PengingatKunci() {
  const { sisa, tanggal } = useSisaKunci();
  const { isPimpinan } = useAuth();
  const kunciLokal = tanggal && (sisa === 7 || sisa === 1) ? `sidianri-pengingat-${tanggal}-${sisa}` : null;
  const [jendela, setJendela] = useState(false);
  useEffect(() => {
    try { if (kunciLokal && !localStorage.getItem(kunciLokal)) setJendela(true); } catch { /* abaikan */ }
  }, [kunciLokal]);
  if (sisa === null || sisa > 7) return null;
  const mendesak = sisa <= 1;
  const tutup = () => { try { if (kunciLokal) localStorage.setItem(kunciLokal, "1"); } catch { /* abaikan */ } setJendela(false); };
  const isi = isPimpinan
    ? "Pastikan semua guru sudah melengkapi nilai, centang TP, dan rapor. Pantau progres di menu Pantauan."
    : "Lengkapi nilai, centang TP, kokurikuler, dan catatan wali kelas. Setelah tanggal ini data semester terkunci dan hanya bisa dibuka kepala sekolah.";
  return (
    <>
      <Link to={isPimpinan ? "/pantauan" : "/nilai"} className={"pesan " + (mendesak ? "salah" : "peringatan")}
        style={{ textDecoration: "none", alignItems: "center", fontSize: 16 }}>
        <AlarmClock size={26} style={{ flex: "none" }} />
        <span style={{ flex: 1 }}>
          <strong>Batas input: {teksSisa(sisa)}</strong> ({tanggalPanjang(tanggal)}).<br />
          <span className="kecil-teks">{isi}</span>
        </span>
        <ChevronRight size={20} style={{ flex: "none" }} />
      </Link>
      {jendela && (
        <Lembar judul={sisa === 1 ? "Besok data semester terkunci" : "Seminggu lagi data semester terkunci"} tutup={tutup}
          kaki={<><button className="tombol kedua" onClick={tutup}>Nanti saja</button><Link className="tombol utama" to={isPimpinan ? "/pantauan" : "/nilai"} onClick={tutup}>{isPimpinan ? "Buka Pantauan" : "Buka Nilai"}</Link></>}>
          <Pesan jenis={mendesak ? "salah" : "peringatan"}>Kunci otomatis: {tanggalPanjang(tanggal)}.</Pesan>
          <p>{isi}</p>
        </Lembar>
      )}
    </>
  );
}

/** Kepala sekolah/operator: jumlah permintaan buka kunci yang menunggu keputusan. */
function PermintaanMenunggu() {
  const { isPimpinan } = useAuth();
  const { semester } = usePeriodeAktif();
  const n = useQuery({
    enabled: isPimpinan && Boolean(semester),
    queryKey: ["permintaan_buka_kunci", "jumlah", semester?.id],
    queryFn: async () => {
      const { count } = await supabase.from("permintaan_buka_kunci").select("*", { count: "exact", head: true }).eq("semester_id", semester!.id).eq("status", "menunggu");
      return count ?? 0;
    },
  });
  if (!n.data) return null;
  return (
    <Link to="/pantauan" className="pesan salah" style={{ textDecoration: "none", alignItems: "center" }}>
      <span style={{ flex: 1 }}><strong>{n.data} permintaan buka kunci</strong> menunggu keputusan Anda.</span>
      <ChevronRight size={20} />
    </Link>
  );
}

/** Operator: pendaftaran akun guru yang menunggu persetujuan. */
function PendaftaranBaru() {
  const { isAdmin } = useAuth();
  const q = usePendaftaranMenunggu(isAdmin);
  const n = q.data?.length ?? 0;
  if (!isAdmin || !n) return null;
  return (
    <Link to="/pengaturan/pengguna" className="pesan peringatan" style={{ textDecoration: "none", alignItems: "center" }}>
      <span style={{ flex: 1 }}><strong>{n} pendaftaran akun guru</strong> menunggu persetujuan Anda.</span>
      <ChevronRight size={20} />
    </Link>
  );
}

/** Pengguna yang masih memakai kata sandi sementara dari admin. */
function SandiSementara() {
  const { profil } = useAuth();
  if (!profil?.sandi_sementara) return null;
  return (
    <Link to="/akun" className="pesan salah" style={{ textDecoration: "none", alignItems: "center" }}>
      <span style={{ flex: 1 }}><strong>Anda masih memakai kata sandi sementara.</strong> Ganti sekarang di menu Akun agar akun Anda aman.</span>
      <ChevronRight size={20} />
    </Link>
  );
}

/** Operator: laporan guru (saran/masalah) yang belum ditanggapi. */
function LaporanBaru() {
  const { isAdmin } = useAuth();
  const n = useQuery({
    enabled: isAdmin,
    queryKey: ["umpan_balik", "baru"],
    queryFn: async () => {
      const { count } = await supabase.from("umpan_balik").select("*", { count: "exact", head: true }).eq("status", "baru");
      return count ?? 0;
    },
  });
  if (!n.data) return null;
  return (
    <Link to="/saran" className="pesan peringatan" style={{ textDecoration: "none", alignItems: "center" }}>
      <span style={{ flex: 1 }}><strong>{n.data} laporan guru</strong> (saran atau masalah) belum ditanggapi.</span>
      <ChevronRight size={20} />
    </Link>
  );
}

/** true di tablet/desktop (lebar ≥ 768 px): menu utama ditampilkan semua. */
function useLayarLebar() {
  const kueri = "(min-width: 768px)";
  const [lebar, setLebar] = useState(() => typeof window !== "undefined" && window.matchMedia(kueri).matches);
  useEffect(() => {
    const m = window.matchMedia(kueri);
    const ubah = () => setLebar(m.matches);
    m.addEventListener("change", ubah);
    return () => m.removeEventListener("change", ubah);
  }, []);
  return lebar;
}

type Slide = { id: string; tanggal: string; judul: string; isi: string; ikon: NamaIkon; ke?: string; detail?: string };

/** Spanduk geser: pengumuman aktif dan pengingat jadwal rapor. */
function Spanduk() {
  const pengumuman = usePengumumanAktif();
  const { semester } = usePeriodeAktif();
  const sekolah = useSekolah();
  const fokus = useFokusSekolah(sekolah.data?.modul?.rapor_pendidikan !== false);
  const nav = useNavigate();
  const wadah = useRef<HTMLDivElement>(null);
  const [ke, setKe] = useState(0);
  const [buka, setBuka] = useState<Slide | null>(null);

  const slide = useMemo<Slide[]>(() => {
    const d: Slide[] = (pengumuman.data ?? []).slice(0, 4).map((p) => ({
      id: p.id, tanggal: tanggalPanjang(p.mulai, true), judul: p.judul, isi: p.isi, ikon: "pengumuman" as const, detail: p.isi,
    }));
    for (const f of (fokus.data ?? []).slice(0, 2)) d.push({
      id: "fokus-" + f.id, tanggal: "Fokus penguatan sekolah", judul: f.indikator, ikon: "mutu", ke: "/rapor-pendidikan",
      isi: (f.langkah_guru || f.inspirasi || f.kegiatan || "Lihat langkah yang bisa dilakukan di kelas.").replace(/\s+/g, " ").slice(0, 160),
    });
    const tr = semester?.tanggal_rapor;
    if (tr && tr >= hariIni()) {
      const sisa = Math.round((new Date(tr).getTime() - new Date(hariIni()).getTime()) / 86400000);
      d.push({
        id: "rapor", tanggal: tanggalPanjang(tr, true), judul: `Pembagian rapor semester ${semester!.nomor}`, ikon: "rapor", ke: "/rapor",
        isi: sisa === 0 ? "Hari ini. Pastikan semua rapor sudah final." : `${sisa} hari lagi. Lengkapi nilai, kokurikuler, dan catatan wali kelas.`,
      });
    }
    if (!d.length) d.push({ id: "sapa", tanggal: tanggalPanjang(new Date(), true), judul: "Selamat datang di SIDIANRI", ikon: "kalender", ke: "/panduan",
      isi: "Absensi, jurnal, nilai, dan rapor dalam satu aplikasi. Buka panduan bila baru pertama kali." });
    return d;
  }, [pengumuman.data, semester, fokus.data]);

  useEffect(() => {
    if (slide.length < 2) return;
    const t = setInterval(() => {
      const el = wadah.current;
      if (!el) return;
      const i = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slide.length;
      el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    }, 6000);
    return () => clearInterval(t);
  }, [slide.length]);

  return (
    <div className="spanduk-wadah">
      <div className="spanduk" ref={wadah} onScroll={(e) => setKe(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {slide.map((s) => (
          <div key={s.id} className="slide">
            <div className="slide-teks">
              <div className="slide-tanggal"><IkonWarna nama="kalender" ukuran={22} bayangan={false} /> {s.tanggal}</div>
              <h2>{s.judul}</h2>
              <p>{s.isi}</p>
            </div>
            <div className="slide-gambar"><IkonWarna nama={s.ikon} ukuran={66} /></div>
          </div>
        ))}
      </div>
      <svg className="spanduk-gelombang" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 18 C120 54 240 0 400 26 V60 H0Z" fill="#FFB52E" opacity=".22" />
        <path d="M0 36 C130 60 260 20 400 42 V60 H0Z" fill="#1E5AA8" opacity=".14" />
      </svg>
      <div className="spanduk-kaki">
        <div className="titik-titik">
          {slide.map((s, i) => (
            <button key={s.id} aria-label={`Spanduk ${i + 1}`} className={i === ke ? "aktif" : ""}
              onClick={() => wadah.current?.scrollTo({ left: i * wadah.current.clientWidth, behavior: "smooth" })} />
          ))}
        </div>
        <button className="tombol-spanduk" onClick={() => { const s = slide[ke] ?? slide[0]; if (s.detail) setBuka(s); else if (s.ke) nav(s.ke); }}>
          Lihat detail <ArrowRight size={18} />
        </button>
      </div>
      {buka && (
        <Lembar judul={buka.judul} tutup={() => setBuka(null)} kaki={<button className="tombol utama" onClick={() => setBuka(null)}>Tutup</button>}>
          <div className="kecil-teks redup">{buka.tanggal}</div>
          <p style={{ whiteSpace: "pre-wrap" }}>{buka.detail}</p>
        </Lembar>
      )}
    </div>
  );
}

function KisiMenu({ menu }: { menu: ItemMenu[] }) {
  return (
    <div className="menu-grid">
      {menu.map((m) => (
        <Link key={m.ke} to={m.ke} className="menu-item">
          <IkonWarna nama={m.ikon} ukuran={54} />
          <span>{m.label}</span>
        </Link>
      ))}
    </div>
  );
}

function HasilCari({ q, menu }: { q: string; menu: ItemMenu[] }) {
  const siswa = useSiswa();
  const k = q.trim().toLowerCase();
  const cocokMenu = menu.filter((m) => `${m.label} ${m.kata ?? ""}`.toLowerCase().includes(k));
  const cocokMurid = k.length < 2 ? [] : (siswa.data ?? []).filter((s) => s.nama.toLowerCase().includes(k) || s.nisn?.includes(k)).slice(0, 8);
  return (
    <div className="kartu menonjol">
      <h2>Hasil pencarian</h2>
      {cocokMenu.length > 0 && <KisiMenu menu={cocokMenu} />}
      {cocokMurid.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div className="kecil-teks redup tebal" style={{ marginBottom: 4 }}>Murid</div>
          {cocokMurid.map((s) => (
            <Link key={s.id} to={`/buku-induk/${s.id}`} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 52, textDecoration: "none", color: "var(--teks)", borderTop: "1px solid var(--garis)" }}>
              <IkonWarna nama="bukuInduk" ukuran={32} bayangan={false} />
              <span style={{ flex: 1, fontWeight: 600 }}>{s.nama}</span>
              <span className="kecil-teks redup">{s.nisn ?? ""}</span>
              <ChevronRight size={18} color="var(--teks-2)" />
            </Link>
          ))}
        </div>
      )}
      {!cocokMenu.length && !cocokMurid.length && <p className="redup">Tidak ada menu atau murid yang cocok dengan "{q}".</p>}
    </div>
  );
}

export default function Beranda() {
  const { profil, isAdmin, isPimpinan, akses } = useAuth();
  const sekolah = useSekolah();
  const [q, setQ] = useState("");
  const [semua, setSemua] = useState(false);
  const peranUtama = profil?.peran?.[0];
  const wali = (akses?.rombel_wali?.length ?? 0) > 0;
  const bina = isPimpinan || wali || (akses?.jumlah_asuh ?? 0) > 0;
  const p5 = sekolah.data?.modul?.p5 !== false && (isAdmin || wali || (profil?.izin ?? []).includes("koordinator_p5"));
  const menu = daftarMenu({ isAdmin, isPimpinan, wali, bina, p5, sertifikat: sekolah.data?.modul?.sertifikat, raporPendidikan: sekolah.data?.modul?.rapor_pendidikan, surat: sekolah.data?.modul?.surat });
  const layarLebar = useLayarLebar();
  const tampil = semua || layarLebar ? menu : menu.slice(0, 8);

  return (
    <>
      <header className="pahlawan">
        <div className="pahlawan-dalam">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Merek />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span data-tur="sinkron"><StatusSinkron /></span>
              <Link to="/panduan" data-tur="bantuan" className="tombol-ikon" aria-label="Panduan" style={{ width: 40, height: 40, background: "rgba(255,255,255,.12)", color: "#fff" }}><HelpCircle size={22} /></Link>
            </div>
          </div>
          <div>
            <h1>{sapaan()}, {(profil?.nama ?? "").split(",")[0].trim().split(/\s+/).slice(0, 2).join(" ")}</h1>
            <p className="sub">{peranUtama ? LABEL_PERAN[peranUtama] : "Pengguna"}{sekolah.data ? ` · ${sekolah.data.nama}` : ""}</p>
          </div>
          <label className="cari-pahlawan" data-tur="cari">
            <Search size={22} color="#4A5D80" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu atau nama murid…" aria-label="Cari menu atau nama murid" />
            {q && <button className="tombol-ikon" style={{ width: 36, height: 36, minHeight: 36 }} onClick={() => setQ("")} aria-label="Hapus pencarian"><X size={18} /></button>}
          </label>
        </div>
      </header>
      <main className="isi angkat">
        {q.trim() ? <HasilCari q={q} menu={menu} /> : (
          <>
            <SandiSementara />
            <PermintaanMenunggu />
            <PendaftaranBaru />
            <LaporanBaru />
            <PengingatKunci />
            <Spanduk />
            <div className="kartu menonjol" data-tur="menu">
              <div className="kartu-judul">
                <h2 style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="lencana-bintang"><Star size={18} fill="#fff" color="#fff" /></span> Menu utama
                </h2>
                {menu.length > 8 && !layarLebar && (
                  <button className="tombol tipis" onClick={() => setSemua(!semua)}>{semua ? "Lebih sedikit" : "Lihat semua"} <ChevronRight size={18} style={{ transform: semua ? "rotate(-90deg)" : undefined }} /></button>
                )}
              </div>
              <KisiMenu menu={tampil} />
            </div>
            {isAdmin ? <ChecklistAdmin /> : <KelasSaya />}
          </>
        )}
      </main>
    </>
  );
}
