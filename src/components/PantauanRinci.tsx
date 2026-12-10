import { Printer, X } from "lucide-react";
// Bagian rinci dasbor kepala sekolah: murid perlu perhatian, perbandingan antarkelas per mapel, rincian nilai satu kelas, calon murid teladan.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useSiswa } from "../lib/data";
import { hariIni } from "../lib/tanggal";
import { calonTeladan, useCatatanSikapSemester } from "../lib/sikap";
import type { Mapel, NilaiAkhir, Pengampu, Rombel } from "../lib/types";
import { Lembar, Pesan } from "./ui";

type Anggota = { rombel_id: string; siswa_id: string; no_absen: number | null };
export type DataPantauan = { rombel: Rombel[]; anggota: Anggota[]; nilai: NilaiAkhir[]; mapel: Mapel[]; pengampu: Pengampu[]; semesterId: string };

const fmt = (n: number | null) => (n === null ? "–" : n.toFixed(1).replace(".", ","));
const rata = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

/** Mapel yang dipakai satu kelas beserta KKTP efektif (pengampu mengalahkan master). */
function mapelKelas(r: Rombel, d: DataPantauan) {
  const milik = d.pengampu.filter((p) => p.rombel_id === r.id);
  const dipakai = milik.length ? d.mapel.filter((m) => milik.some((p) => p.mapel_id === m.id)) : d.mapel.filter((m) => m.aktif && m.tingkat.includes(r.tingkat));
  return dipakai.map((m) => ({ ...m, kktpEfektif: milik.find((p) => p.mapel_id === m.id)?.kktp ?? m.kktp })).sort((a, b) => a.urutan - b.urutan);
}

export function MuridPerhatian({ d }: { d: DataPantauan }) {
  const siswa = useSiswa();
  const hadir = useQuery({
    queryKey: ["rekap_kehadiran_semester", d.semesterId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("rekap_kehadiran_semester", { p_semester: d.semesterId });
      if (error) throw error;
      return (data ?? []) as { siswa_id: string; rombel_id: string; hadir: number; sakit: number; izin: number; alpa: number; total: number }[];
    },
  });
  const nama = (id: string) => siswa.data?.find((s) => s.id === id)?.nama ?? "-";
  const kelas = (id: string) => d.rombel.find((r) => r.id === id)?.nama ?? "";
  const aktif = new Set(d.anggota.map((a) => a.siswa_id));

  const rendahHadir = (hadir.data ?? []).filter((h) => aktif.has(h.siswa_id) && h.total >= 10 && h.hadir / h.total < 0.9)
    .sort((a, b) => a.hadir / a.total - b.hadir / b.total).slice(0, 15);
  const bawahKktp = useMemo(() => {
    const hasil: { siswa_id: string; rombel_id: string; mapel: string[] }[] = [];
    for (const r of d.rombel) {
      const mp = mapelKelas(r, d);
      for (const a of d.anggota.filter((x) => x.rombel_id === r.id)) {
        const kurang = mp.filter((m) => {
          const n = d.nilai.find((x) => x.siswa_id === a.siswa_id && x.mapel_id === m.id && x.nilai !== null);
          return n && (n.nilai as number) < m.kktpEfektif;
        }).map((m) => m.singkatan || m.nama);
        if (kurang.length) hasil.push({ siswa_id: a.siswa_id, rombel_id: r.id, mapel: kurang });
      }
    }
    return hasil.sort((a, b) => b.mapel.length - a.mapel.length).slice(0, 15);
  }, [d]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
      <div className="kartu" style={{ gap: 6 }}>
        <h2>Kehadiran di bawah 90%</h2>
        {hadir.isLoading ? <span className="kecil-teks redup">Memuat…</span> : !rendahHadir.length ? <span className="kecil-teks redup">Tidak ada murid dengan kehadiran di bawah 90% (minimal 10 hari tercatat).</span> :
          rendahHadir.map((h) => (
            <Link key={h.siswa_id} to={`/murid/${h.siswa_id}/analisis`} style={{ display: "flex", gap: 8, alignItems: "center", textDecoration: "none", color: "var(--teks)" }}>
              <span style={{ flex: 1 }}><strong>{nama(h.siswa_id)}</strong> <span className="kecil-teks redup">· {kelas(h.rombel_id)}</span></span>
              <span className="kecil-teks">S {h.sakit} · I {h.izin} · A {h.alpa}</span>
              <span className={"lencana " + (h.hadir / h.total < 0.8 ? "merah" : "oranye")}>{Math.round((h.hadir / h.total) * 100)}%</span>
            </Link>
          ))}
      </div>
      <div className="kartu" style={{ gap: 6 }}>
        <h2>Nilai di bawah KKTP</h2>
        {!bawahKktp.length ? <span className="kecil-teks redup">Belum ada murid dengan nilai akhir di bawah KKTP.</span> :
          bawahKktp.map((b) => (
            <Link key={b.siswa_id} to={`/murid/${b.siswa_id}/analisis`} style={{ display: "flex", gap: 8, alignItems: "center", textDecoration: "none", color: "var(--teks)" }}>
              <span style={{ flex: 1 }}><strong>{nama(b.siswa_id)}</strong> <span className="kecil-teks redup">· {kelas(b.rombel_id)}</span></span>
              <span className="kecil-teks" style={{ textAlign: "right" }}>{b.mapel.join(", ")}</span>
              <span className="lencana oranye">{b.mapel.length}</span>
            </Link>
          ))}
        <span className="kecil-teks redup">Ketuk nama untuk melihat analisis perkembangannya. Cetak Format remedi dari menu Cetak.</span>
      </div>
    </div>
  );
}

/** Tabel mapel × kelas berisi rata-rata nilai akhir; angka oranye = di bawah KKTP kelas itu. */
export function PerbandinganMapel({ d, buka }: { d: DataPantauan; buka: (r: Rombel) => void }) {
  const urutMapel = [...new Map(d.rombel.flatMap((r) => mapelKelas(r, d)).map((m) => [m.id, m])).values()].sort((a, b) => a.urutan - b.urutan);
  const sel = (r: Rombel, mid: string) => {
    const m = mapelKelas(r, d).find((x) => x.id === mid);
    if (!m) return null;
    const ids = new Set(d.anggota.filter((a) => a.rombel_id === r.id).map((a) => a.siswa_id));
    const v = d.nilai.filter((n) => n.rombel_id === r.id && n.mapel_id === mid && n.nilai !== null && ids.has(n.siswa_id)).map((n) => n.nilai as number);
    return { rata: rata(v), kktp: m.kktpEfektif, n: v.length };
  };
  return (
    <div className="kartu">
      <h2>Perbandingan antarkelas per mapel</h2>
      <div className="bungkus-tabel">
        <table className="tabel">
          <thead><tr><th>Mapel</th>{d.rombel.map((r) => <th key={r.id} className="angka"><button className="tombol tipis" style={{ minHeight: 0, padding: 0 }} onClick={() => buka(r)}>{r.nama}</button></th>)}</tr></thead>
          <tbody>
            {urutMapel.map((m) => (
              <tr key={m.id}>
                <td>{m.singkatan || m.nama}</td>
                {d.rombel.map((r) => {
                  const c = sel(r, m.id);
                  return <td key={r.id} className="angka" style={{ color: c?.rata !== null && c && c.rata !== null && c.rata < c.kktp ? "var(--oranye-teks)" : undefined, fontWeight: c?.rata !== null && c && c.rata !== null && c.rata < c.kktp ? 800 : 400 }}
                    title={c ? `${c.n} nilai · KKTP ${c.kktp}` : "Tidak diajarkan"}>{c ? fmt(c.rata) : ""}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="kecil-teks redup">Angka oranye = rata-rata kelas di bawah KKTP.</p>
    </div>
  );
}

/** Rincian nilai akhir satu kelas: murid × mapel. */
export function RincianKelas({ r, d, tutup }: { r: Rombel; d: DataPantauan; tutup: () => void }) {
  const siswa = useSiswa();
  const mp = mapelKelas(r, d);
  const murid = d.anggota.filter((a) => a.rombel_id === r.id).sort((a, b) => (a.no_absen ?? 999) - (b.no_absen ?? 999));
  const nilai = (sid: string, mid: string) => d.nilai.find((n) => n.siswa_id === sid && n.mapel_id === mid)?.nilai ?? null;
  return (
    <Lembar judul={`Rincian nilai kelas ${r.nama}`} tutup={tutup} kaki={<><Link className="tombol kedua" to={`/cetak?kelas=${r.id}&jenis=leger`}><Printer size={18} /> Cetak leger</Link><button className="tombol utama" onClick={tutup}><X size={18} /> Tutup</button></>}>
      <div className="bungkus-tabel">
        <table className="tabel" style={{ fontSize: 13 }}>
          <thead><tr><th>Murid</th>{mp.map((m) => <th key={m.id} className="angka" title={m.nama}>{m.singkatan || m.nama.slice(0, 6)}</th>)}<th className="angka">Rata</th></tr></thead>
          <tbody>
            {murid.map((a) => {
              const v = mp.map((m) => nilai(a.siswa_id, m.id));
              return (
                <tr key={a.siswa_id}>
                  <td><Link to={`/murid/${a.siswa_id}/analisis`}>{siswa.data?.find((s) => s.id === a.siswa_id)?.nama ?? "-"}</Link></td>
                  {v.map((x, i) => <td key={mp[i].id} className="angka" style={{ color: x !== null && x < mp[i].kktpEfektif ? "var(--oranye-teks)" : undefined, fontWeight: x !== null && x < mp[i].kktpEfektif ? 800 : 400 }}>{x ?? "·"}</td>)}
                  <td className="angka tebal">{fmt(rata(v.filter((x): x is number => x !== null)))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="kecil-teks redup">Titik = nilai akhir belum diisi. Angka oranye = di bawah KKTP.</p>
    </Lembar>
  );
}

/** Calon murid teladan tiap kelas dari catatan sikap semester ini. */
export function TeladanSekolah({ d }: { d: DataPantauan }) {
  const siswa = useSiswa();
  const sikap = useCatatanSikapSemester(d.semesterId);
  if (sikap.isLoading) return null;
  const per = d.rombel.map((r) => ({ r, calon: calonTeladan(d.anggota.filter((a) => a.rombel_id === r.id).map((a) => a.siswa_id), (sikap.data ?? []).filter((c) => c.rombel_id === r.id), hariIni(), 1) }));
  if (!(sikap.data ?? []).length) return <Pesan>Calon murid teladan akan muncul setelah wali kelas mencatat sikap dan perilaku murid (menu Sikap).</Pesan>;
  return (
    <div className="kartu" style={{ gap: 6, border: "2px solid #FFD27A" }}>
      <h2>🏅 Calon murid teladan per kelas</h2>
      {per.map(({ r, calon }) => (
        <div key={r.id} style={{ display: "flex", gap: 8 }}>
          <span className="tebal" style={{ width: 60 }}>{r.nama}</span>
          {calon[0] ? <span>{siswa.data?.find((s) => s.id === calon[0].id)?.nama} <span className="kecil-teks redup">· {calon[0].menonjol}× menonjol, {calon[0].ragam} sikap</span></span>
            : <span className="kecil-teks redup">Belum memenuhi syarat</span>}
        </div>
      ))}
      <span className="kecil-teks redup">Usulan dari catatan sikap (minimal 3 centang menonjol, tanpa perlu dibina dua minggu terakhir). Keputusan tetap bersama wali kelas.</span>
    </div>
  );
}
