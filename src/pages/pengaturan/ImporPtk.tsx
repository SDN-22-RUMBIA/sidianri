// Impor data guru dari Excel "Daftar PTK" Dapodik: mengisi data kepegawaian akun guru yang sudah ada
// (jenis kelamin, tanggal lahir, NIP, NUPTK, status, pendidikan, golongan, sertifikasi, nomor HP).
// NIK, nomor KK, dan rekening bank di file Dapodik diabaikan dan tidak pernah disimpan.
import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileUp, Save, UserCog } from "lucide-react";
import { Link } from "react-router-dom";
import { usePengguna } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { bacaExcel, keTanggal, keTeks, normalJudul, type Sel } from "../../lib/excel";
import type { Profil } from "../../lib/types";
import { KepalaHalaman, Kosong, Memuat, Pesan, useToast } from "../../components/ui";

type Baris = {
  no: number; nama: string; nip: string | null; nuptk: string | null; jk: "L" | "P" | null; tanggal_lahir: string | null;
  status_pegawai: Profil["status_pegawai"]; pendidikan: Profil["pendidikan"]; golongan: string | null; sertifikasi: boolean | null; no_wa: string | null;
};

const angka = (s: string | null) => (s ? s.replace(/\D/g, "") : "");
const namaInti = (s: string) => s.toLowerCase().split(",")[0].replace(/\b(drs?|hj?|ir)\.?\s/g, "").replace(/[^a-z]/g, "");

function statusDari(s: string | null): Profil["status_pegawai"] {
  const t = (s ?? "").toLowerCase();
  if (!t) return null;
  if (/pppk|p3k/.test(t)) return "PPPK";
  if (/pns|cpns/.test(t)) return "PNS";
  if (/gtt|ptt|tidak tetap/.test(t)) return "GTT";
  if (/honor|gty|pty|kontrak/.test(t)) return "Honorer";
  return "Lainnya";
}
function pendidikanDari(s: string | null): Profil["pendidikan"] {
  const t = (s ?? "").toUpperCase().replace(/\s/g, "");
  for (const p of ["S3", "S2", "S1", "D4", "D3", "D2", "D1"] as const) if (t.includes(p)) return p;
  if (/SMA|SMK|SLTA|MA|SPG|SGO|PGA/.test(t)) return "SMA";
  return null;
}

/** Cari baris judul (berisi Nama dan NIP/NUPTK) lalu baca tiap baris PTK. */
function urai(lembar: { baris: Sel[][] }[]): Baris[] | null {
  for (const l of lembar) {
    const i = l.baris.findIndex((b) => { const j = b.map(normalJudul); return j.includes("nama") && (j.includes("nuptk") || j.includes("nip")); });
    if (i < 0) continue;
    // judul Dapodik kadang dua baris (gabungan sel): gabungkan baris berikutnya bila baris itu juga berisi judul
    const j1 = l.baris[i].map(normalJudul);
    const j2 = (l.baris[i + 1] ?? []).map(normalJudul);
    const judul = j1.map((x, k) => x || j2[k] || "");
    const mulai = j2.some((x) => /^(nip|nuptk|tanggal|jk|l p)$/.test(x)) || j2.filter(Boolean).length > 3 && !j2.some((x) => /^\d+$/.test(x)) ? i + 2 : i + 1;
    const cari = (...pola: RegExp[]) => judul.findIndex((x) => pola.some((p) => p.test(x)));
    const k = {
      nama: judul.indexOf("nama"), nip: cari(/^nip$/), nuptk: cari(/^nuptk$/), jk: cari(/^jk$/, /^l p$/, /jenis kelamin/),
      lahir: cari(/^tanggal lahir$/, /^tgl lahir$/), status: cari(/status kepegawaian/, /^status pegawai$/), pendidikan: cari(/^pendidikan/, /jenjang pendidikan/, /tingkat pendidikan/),
      golongan: cari(/golongan/), sertifikasi: cari(/^sertifikasi/, /jenis sertifikasi/, /^nrg$/), hp: cari(/^hp$/, /no hp/, /nomor hp/, /telepon/, /^telp/),
    };
    const hasil: Baris[] = [];
    l.baris.slice(mulai).forEach((b, n) => {
      const nama = keTeks(b[k.nama]);
      if (!nama || nama.length < 3) return;
      const jk = (keTeks(b[k.jk]) ?? "").toUpperCase();
      const sert = k.sertifikasi >= 0 ? keTeks(b[k.sertifikasi]) : null;
      const nuptk = angka(keTeks(b[k.nuptk]));
      const nip = angka(keTeks(b[k.nip]));
      hasil.push({
        no: n + 1, nama, nip: nip.length >= 18 ? nip : null, nuptk: nuptk.length === 16 ? nuptk : null,
        jk: jk.startsWith("L") ? "L" : jk.startsWith("P") ? "P" : null, tanggal_lahir: k.lahir >= 0 ? keTanggal(b[k.lahir]) : null,
        status_pegawai: statusDari(keTeks(b[k.status])), pendidikan: pendidikanDari(keTeks(b[k.pendidikan])),
        golongan: k.golongan >= 0 ? (keTeks(b[k.golongan])?.replace(/^(pembina|penata|pengatur|juru)[^,]*,\s*/i, "").slice(0, 12) ?? null) : null,
        sertifikasi: k.sertifikasi < 0 ? null : Boolean(sert && !/^(tidak|belum|-|0)$/i.test(sert)),
        no_wa: k.hp >= 0 ? (angka(keTeks(b[k.hp])) || null) : null,
      });
    });
    return hasil;
  }
  return null;
}

export default function ImporPtk() {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const guru = usePengguna();
  const ref = useRef<HTMLInputElement>(null);
  const [baris, setBaris] = useState<Baris[] | null>(null);
  const [nama, setNama] = useState("");
  const [timpa, setTimpa] = useState(false);
  const [proses, setProses] = useState(false);
  const [selesai, setSelesai] = useState<number | null>(null);

  async function pilih(f?: File) {
    if (!f) return;
    try {
      const h = urai(await bacaExcel(f));
      if (!h || !h.length) return kabar("Judul kolom Nama dan NIP/NUPTK tidak ditemukan. Pakai file Daftar PTK dari Dapodik.", "salah");
      setBaris(h); setNama(f.name); setSelesai(null);
    } catch (e) {
      kabar("File tidak bisa dibaca: " + pesanGalat(e), "salah");
    } finally {
      if (ref.current) ref.current.value = "";
    }
  }

  const cocok = useMemo(() => (baris ?? []).map((b) => {
    const daftar = guru.data ?? [];
    const p = (b.nip && daftar.find((g) => angka(g.nip) === b.nip)) || (b.nuptk && daftar.find((g) => g.nuptk === b.nuptk))
      || daftar.find((g) => namaInti(g.nama) === namaInti(b.nama)) || null;
    const isi: Partial<Profil> = {};
    if (p) {
      const pasang = <K extends keyof Profil>(kunci: K, v: Profil[K] | null | undefined) => {
        if (v === null || v === undefined) return;
        const lama = p[kunci];
        if (timpa || lama === null || lama === undefined || lama === "" || (kunci === "sertifikasi" && lama === false)) if (lama !== v) isi[kunci] = v as Profil[K];
      };
      pasang("jk", b.jk); pasang("tanggal_lahir", b.tanggal_lahir); pasang("nip", b.nip); pasang("nuptk", b.nuptk);
      pasang("status_pegawai", b.status_pegawai); pasang("pendidikan", b.pendidikan); pasang("golongan", b.golongan);
      pasang("sertifikasi", b.sertifikasi ?? undefined); pasang("no_wa", b.no_wa);
    }
    return { b, p, isi };
  }), [baris, guru.data, timpa]);
  const akanUbah = cocok.filter((c) => c.p && Object.keys(c.isi).length);
  const tanpaAkun = cocok.filter((c) => !c.p);

  async function terapkan() {
    setProses(true);
    let n = 0;
    for (const c of akanUbah) {
      const { error } = await supabase.from("profil").update(c.isi).eq("id", c.p!.id);
      if (error) { setProses(false); return kabar(`${c.b.nama}: ${pesanGalat(error)}`, "salah"); }
      n++;
    }
    setProses(false);
    qc.invalidateQueries({ queryKey: ["profil"] });
    setSelesai(n);
    kabar(`${n} data guru diperbarui`);
  }

  const LABEL: Record<string, string> = { jk: "JK", tanggal_lahir: "Tgl lahir", nip: "NIP", nuptk: "NUPTK", status_pegawai: "Status", pendidikan: "Pendidikan", golongan: "Golongan", sertifikasi: "Sertifikasi", no_wa: "No. HP" };

  return (
    <>
      <KepalaHalaman judul="Impor data guru (PTK Dapodik)" kembali="/pengaturan" />
      <main className="isi">
        <Pesan>Unduh <strong>Daftar PTK</strong> dari Dapodik (Excel), lalu pilih di sini. SIDIANRI hanya mengisi data kepegawaian akun guru yang sudah ada. NIK, nomor KK, dan rekening bank di file diabaikan dan tidak disimpan.</Pesan>
        <button className="tombol utama" onClick={() => ref.current?.click()}><FileUp size={20} /> Pilih file Excel PTK</button>
        <input ref={ref} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => pilih(e.target.files?.[0])} />
        {guru.isLoading ? <Memuat /> : !baris ? <Kosong ikon={UserCog} judul="Belum ada file" ket="Data yang diisi: jenis kelamin, tanggal lahir, NIP, NUPTK, status kepegawaian, pendidikan, golongan, sertifikasi, nomor HP." /> : (
          <>
            <div className="kartu" style={{ gap: 6 }}>
              <strong>{nama}</strong>
              <span>{baris.length} PTK terbaca · {cocok.length - tanpaAkun.length} cocok dengan akun · {akanUbah.length} akan diperbarui</span>
              <label className="saklar"><input type="checkbox" checked={timpa} onChange={(e) => setTimpa(e.target.checked)} />Timpa data yang sudah terisi (bila tidak dicentang, hanya isian kosong yang diisi)</label>
              {selesai !== null ? <Pesan jenis="berhasil"><CheckCircle2 size={16} style={{ verticalAlign: "-3px" }} /> {selesai} data guru diperbarui. Lihat hasilnya di Statistik sekolah.</Pesan> : (
                <button className="tombol utama" disabled={!akanUbah.length || proses} onClick={terapkan}><Save size={18} /> {proses ? "Menyimpan…" : `Perbarui ${akanUbah.length} guru`}</button>
              )}
            </div>
            <div className="daftar-menu">
              {cocok.map((c, i) => (
                <div key={i} className="baris-orang" style={{ cursor: "default", minHeight: 56 }}>
                  <span className="teks">
                    <div className="tebal">{c.b.nama}</div>
                    <div className="ket">{!c.p ? "Belum punya akun SIDIANRI" : Object.keys(c.isi).length ? `→ ${c.p.nama}: ${Object.keys(c.isi).map((k) => LABEL[k]).join(", ")}` : `→ ${c.p.nama}: sudah lengkap`}</div>
                  </span>
                </div>
              ))}
            </div>
            {tanpaAkun.length > 0 && <Pesan>{tanpaAkun.length} PTK belum punya akun. Buat akunnya di <Link to="/pengaturan/pengguna">Akun guru dan peran</Link>, lalu impor file ini lagi.</Pesan>}
          </>
        )}
      </main>
    </>
  );
}
