// Log aktivitas: siapa mengubah apa dan kapan (dicatat otomatis oleh basis data). Untuk kepala sekolah dan operator.
import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { CalendarRange, History, RefreshCw } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { usePengguna } from "../../lib/data";
import { supabase } from "../../lib/supabase";
import { hariIni, geser } from "../../lib/tanggal";
import { Isian, KepalaHalaman, Kosong, Memuat, Pesan, Pilihan } from "../../components/ui";

type Log = { id: number; waktu: string; pengguna_id: string | null; tabel: string; aksi: "insert" | "update" | "delete"; baris_id: string | null; data_lama: Record<string, unknown> | null; data_baru: Record<string, unknown> | null };

const NAMA_TABEL: Record<string, string> = {
  sekolah: "Profil sekolah", profil: "Akun pengguna", tahun_ajaran: "Tahun ajaran", semester: "Semester", rombel: "Rombel", siswa: "Data murid",
  anggota_rombel: "Anggota rombel", mapel: "Mata pelajaran", pengampu: "Pengampu", nilai_akhir: "Nilai akhir", rapor: "Rapor", jurnal_mengajar: "Jurnal",
  pengumuman: "Pengumuman", mutasi: "Mutasi", pembinaan: "Pembinaan", prestasi: "Prestasi", sertifikat: "Sertifikat", surat: "Surat",
  permintaan_buka_kunci: "Buka kunci semester", kode_pengganti: "Kode guru pengganti", akses_pengganti: "Guru pengganti", templat_sikap: "Daftar sikap",
  rencana_pembinaan: "Rencana pembinaan", tujuan_pembelajaran: "Daftar TP", komponen_nilai: "Komponen nilai", rapor_pendidikan: "Rapor Pendidikan",
};
const AKSI: Record<Log["aksi"], [string, string]> = { insert: ["Tambah", "hijau"], update: ["Ubah", "biru"], delete: ["Hapus", "merah"] };
const ABAIKAN = new Set(["diubah_pada", "dibuat_pada", "diubah_oleh", "updated_at"]);
const label = (d: Record<string, unknown> | null) =>
  d ? String(d.nama ?? d.judul ?? d.topik ?? d.nomor ?? d.teks ?? d.alasan ?? d.kode ?? d.tanggal ?? "") : "";
const pendek = (v: unknown) => {
  const t = v === null || v === undefined ? "–" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return t.length > 60 ? t.slice(0, 57) + "…" : t;
};

function Perubahan({ l }: { l: Log }) {
  if (l.aksi !== "update" || !l.data_lama || !l.data_baru) return null;
  const beda = Object.keys(l.data_baru).filter((k) => !ABAIKAN.has(k) && JSON.stringify(l.data_lama![k]) !== JSON.stringify(l.data_baru![k]));
  if (!beda.length) return <span className="kecil-teks redup">Tanpa perubahan isi</span>;
  return (
    <div className="kecil-teks" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {beda.slice(0, 6).map((k) => (
        <span key={k}><strong>{k}</strong>: <s className="redup">{pendek(l.data_lama![k])}</s> → {pendek(l.data_baru![k])}</span>
      ))}
      {beda.length > 6 && <span className="redup">+{beda.length - 6} kolom lain</span>}
    </div>
  );
}

export default function LogAktivitas() {
  const { isPimpinan } = useAuth();
  const guru = usePengguna();
  const [tabel, setTabel] = useState("");
  const [pengguna, setPengguna] = useState("");
  const [dari, setDari] = useState(geser(hariIni(), -6));
  const [sampai, setSampai] = useState(hariIni());
  const [buka, setBuka] = useState<number | null>(null);

  const q = useInfiniteQuery({
    enabled: isPimpinan,
    queryKey: ["log_aktivitas", tabel, pengguna, dari, sampai],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let x = supabase.from("log_aktivitas").select("*").gte("waktu", `${dari}T00:00:00+08:00`).lte("waktu", `${sampai}T23:59:59+08:00`)
        .order("waktu", { ascending: false }).range(pageParam, pageParam + 49);
      if (tabel) x = x.eq("tabel", tabel);
      if (pengguna) x = pengguna === "sistem" ? x.is("pengguna_id", null) : x.eq("pengguna_id", pengguna);
      const { data, error } = await x;
      if (error) throw error;
      return (data ?? []) as Log[];
    },
    getNextPageParam: (akhir, semua) => (akhir.length === 50 ? semua.length * 50 : undefined),
  });
  const baris = useMemo(() => (q.data?.pages ?? []).flat(), [q.data]);
  const nama = (id: string | null) => (id ? guru.data?.find((g) => g.id === id)?.nama ?? "Pengguna lain" : "Sistem / jadwal");

  if (!isPimpinan) return <><KepalaHalaman judul="Log aktivitas" /><main className="isi"><Pesan>Log aktivitas untuk kepala sekolah dan operator.</Pesan></main></>;
  return (
    <>
      <KepalaHalaman judul="Log aktivitas" sub="Siapa mengubah apa dan kapan · disimpan 3 bulan" />
      <main className="isi lebar">
        <div className="kartu" style={{ gap: 8 }}>
          <div className="kisi-isian dua">
            <Pilihan label="Data" nilai={tabel} ubah={setTabel} kosong="Semua data" pilihan={Object.entries(NAMA_TABEL).map(([k, v]) => ({ nilai: k, label: v }))} />
            <Pilihan label="Pengguna" nilai={pengguna} ubah={setPengguna} kosong="Semua pengguna"
              pilihan={[...(guru.data ?? []).map((g) => ({ nilai: g.id, label: g.nama })), { nilai: "sistem", label: "Sistem / jadwal" }]} />
            <Isian label="Dari" type="date" value={dari} onChange={(e) => setDari(e.target.value || dari)} />
            <Isian label="Sampai" type="date" value={sampai} onChange={(e) => setSampai(e.target.value || sampai)} />
          </div>
          <div className="pilih-chip">
            {([[6, "7 hari terakhir"], [29, "30 hari terakhir"], [89, "3 bulan"]] as [number, string][]).map(([n, l]) => (
              <button key={n} className={"chip" + (dari === geser(hariIni(), -n) && sampai === hariIni() ? " terpilih" : "")}
                onClick={() => { setDari(geser(hariIni(), -n)); setSampai(hariIni()); }}><CalendarRange size={16} /> {l}</button>
            ))}
          </div>
        </div>
        {q.isLoading ? <Memuat /> : !baris.length ? <div className="kartu"><Kosong ikon={History} judul="Tidak ada aktivitas" ket="Coba ubah rentang tanggal atau saringan." /></div> : (
          <div className="daftar-menu">
            {baris.map((l) => {
              const [a, w] = AKSI[l.aksi] ?? ["?", "abu"];
              return (
                <button key={l.id} className="kartu" onClick={() => setBuka(buka === l.id ? null : l.id)}
                  style={{ gap: 4, padding: 12, textAlign: "left", border: 0, cursor: "pointer", color: "var(--teks)", font: "inherit" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={"lencana " + w}>{a}</span>
                    <strong style={{ flex: 1 }}>{NAMA_TABEL[l.tabel] ?? l.tabel}{label(l.data_baru ?? l.data_lama) ? ` · ${pendek(label(l.data_baru ?? l.data_lama))}` : ""}</strong>
                  </div>
                  <span className="kecil-teks redup">{new Date(l.waktu).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} · {nama(l.pengguna_id)}</span>
                  <Perubahan l={l} />
                  {buka === l.id && (
                    <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "var(--permukaan-2)", borderRadius: 10, padding: 8, margin: 0, maxHeight: 280, overflow: "auto" }}>
                      {JSON.stringify(l.aksi === "delete" ? l.data_lama : l.data_baru, null, 2)}
                    </pre>
                  )}
                </button>
              );
            })}
            {q.hasNextPage && <button className="tombol kedua" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}><RefreshCw size={18} /> {q.isFetchingNextPage ? "Memuat…" : "Muat lebih banyak"}</button>}
          </div>
        )}
      </main>
    </>
  );
}
