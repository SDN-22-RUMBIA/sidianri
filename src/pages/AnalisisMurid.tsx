// Analisis satu murid: tren rata-rata nilai dan kehadiran tiap semester sejak kelas 1, dibanding rata-rata kelasnya,
// serta nilai per mapel pada semester yang dipilih. Tidak memeringkat murid.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookUser, TrendingUp } from "lucide-react";
import { useSiswa } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { KepalaHalaman, Kosong, Memuat, Pesan } from "../components/ui";
import { GrafikBatang } from "./Grafik";

type Smt = { id: string; nomor: number; ta: string; kelas: string; tingkat: number; rata_murid: number | null; rata_kelas: number | null; hari: number; hadir: number; hadir_kelas: number | null };
type Mp = { semester_id: string; mapel_id: string; mapel: string; nilai: number; rata_kelas: number | null; kktp: number };

const BIRU = "#1E5AA8";
const ABU = "#8A97AD";
const fmt = (n: number | null | undefined, d = 1) => (n === null || n === undefined ? "–" : n.toFixed(d).replace(".", ","));

/** Garis dua seri (murid vs rata-rata kelas), satu sumbu 0–100. Titik bisa disentuh untuk melihat angkanya. */
function GarisTren({ data, satuan = "" }: { data: { label: string; murid: number | null; kelas: number | null }[]; satuan?: string }) {
  const [aktif, setAktif] = useState<number | null>(null);
  const L = 380, T = 210, kiri = 30, kanan = 52, atas = 12, bawah = 30;
  const nilai = data.flatMap((d) => [d.murid, d.kelas]).filter((x): x is number => x !== null);
  const min = Math.max(0, Math.floor((Math.min(...nilai, 100) - 5) / 10) * 10);
  const maks = Math.min(100, Math.ceil((Math.max(...nilai, 0) + 2) / 10) * 10);
  const x = (i: number) => kiri + (data.length === 1 ? (L - kiri - kanan) / 2 : (i * (L - kiri - kanan)) / (data.length - 1));
  const y = (v: number) => atas + (1 - (v - min) / Math.max(1, maks - min)) * (T - atas - bawah);
  const jalur = (k: "murid" | "kelas") => data.map((d, i) => (d[k] === null ? null : `${x(i)},${y(d[k] as number)}`)).filter(Boolean).join(" ");
  const akhir = [...data].reverse().find((d) => d.murid !== null);
  const ia = akhir ? data.lastIndexOf(akhir) : -1;
  const langkah = maks - min > 40 ? 20 : 10;
  const garis = Array.from({ length: Math.floor((maks - min) / langkah) + 1 }, (_, i) => min + i * langkah);
  return (
    <svg viewBox={`0 0 ${L} ${T}`} style={{ width: "100%", maxWidth: 560, height: "auto", alignSelf: "center" }} role="img" aria-label="Grafik tren murid dibanding rata-rata kelas">
      {garis.map((g) => (
        <g key={g}>
          <line x1={kiri} x2={L - kanan} y1={y(g)} y2={y(g)} stroke="#E6ECF4" />
          <text x={kiri - 6} y={y(g) + 4} fontSize="12" textAnchor="end" fill="#5B6B85">{Math.round(g)}</text>
        </g>
      ))}
      {data.map((d, i) => <text key={i} x={x(i)} y={T - 12} fontSize="12" textAnchor="middle" fill="#5B6B85">{d.label}</text>)}
      <polyline points={jalur("kelas")} fill="none" stroke={ABU} strokeWidth="2" strokeDasharray="5 4" />
      <polyline points={jalur("murid")} fill="none" stroke={BIRU} strokeWidth="2" />
      {data.map((d, i) => (
        <g key={"t" + i} onMouseEnter={() => setAktif(i)} onMouseLeave={() => setAktif(null)} onClick={() => setAktif(aktif === i ? null : i)} style={{ cursor: "pointer" }}>
          <rect x={x(i) - 18} y={atas} width={36} height={T - atas - bawah} fill="transparent" />
          {d.kelas !== null && <circle cx={x(i)} cy={y(d.kelas)} r="4" fill="#fff" stroke={ABU} strokeWidth="2" />}
          {d.murid !== null && <circle cx={x(i)} cy={y(d.murid)} r="5" fill={BIRU} stroke="#fff" strokeWidth="2" />}
        </g>
      ))}
      {akhir && akhir.murid !== null && <text x={x(ia) + 10} y={y(akhir.murid) + 4} fontSize="13" fontWeight="700" fill="#1B2A44">Murid</text>}
      {akhir && akhir.kelas !== null && <text x={x(ia) + 10} y={y(akhir.kelas) + 4} fontSize="13" fill="#5B6B85">Kelas</text>}
      {aktif !== null && (
        <g pointerEvents="none">
          <rect x={Math.max(0, Math.min(x(aktif) - 75, L - 150))} y={atas} width="150" height="46" rx="8" fill="#1B2A44" />
          <text x={Math.max(0, Math.min(x(aktif) - 75, L - 150)) + 10} y={atas + 19} fontSize="13" fill="#fff">Murid: {fmt(data[aktif].murid)}{satuan}</text>
          <text x={Math.max(0, Math.min(x(aktif) - 75, L - 150)) + 10} y={atas + 36} fontSize="13" fill="#C9D3E3">Rata kelas: {fmt(data[aktif].kelas)}{satuan}</text>
        </g>
      )}
    </svg>
  );
}

export default function AnalisisMurid() {
  const { id = "" } = useParams();
  const siswa = useSiswa();
  const s = siswa.data?.find((x) => x.id === id);
  const q = useQuery({
    queryKey: ["analisis_murid", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analisis_murid", { p_siswa: id });
      if (error) throw error;
      return data as { semester: Smt[]; mapel: Mp[] };
    },
  });
  const smt = useMemo(() => (q.data?.semester ?? []).filter((x) => x.rata_murid !== null || x.hari > 0), [q.data]);
  const [pilih, setPilih] = useState("");
  useEffect(() => { if (smt.length && !smt.some((x) => x.id === pilih)) setPilih(smt[smt.length - 1].id); }, [smt, pilih]);
  const label = (x: Smt) => `${x.tingkat}·${x.nomor}`;
  const terakhir = [...smt].reverse().find((x) => x.rata_murid !== null);
  const selisih = terakhir && terakhir.rata_kelas !== null && terakhir.rata_murid !== null ? terakhir.rata_murid - terakhir.rata_kelas : null;
  const mapelPilih = (q.data?.mapel ?? []).filter((m) => m.semester_id === pilih);
  const pgl = s?.nama_panggilan || s?.nama.split(" ")[0] || "murid";

  return (
    <>
      <KepalaHalaman judul="Analisis murid" sub={s?.nama} kembali={`/buku-induk/${id}`} />
      <main className="isi">
        {q.isLoading ? <Memuat /> : q.error ? <Pesan jenis="salah">{pesanGalat(q.error)}</Pesan> : !smt.length ? (
          <div className="kartu"><Kosong ikon={TrendingUp} judul="Belum ada data" ket="Nilai akhir dan absensi murid ini belum tercatat." /></div>
        ) : (
          <>
            {terakhir && (
              <Pesan jenis={selisih !== null && selisih < -5 ? "peringatan" : "info"}>
                Semester terakhir ({terakhir.ta} semester {terakhir.nomor}, kelas {terakhir.kelas}) rata-rata nilai {pgl} <strong>{fmt(terakhir.rata_murid)}</strong>
                {selisih !== null && <>, {Math.abs(selisih) < 1 ? "setara dengan" : selisih > 0 ? `${fmt(selisih)} poin di atas` : `${fmt(-selisih)} poin di bawah`} rata-rata kelas ({fmt(terakhir.rata_kelas)})</>}.
              </Pesan>
            )}
            <div className="kartu" style={{ gap: 8 }}>
              <div className="kartu-judul"><h2>Tren rata-rata nilai</h2><span className="kecil-teks redup">kelas·semester</span></div>
              <GarisTren data={smt.map((x) => ({ label: label(x), murid: x.rata_murid, kelas: x.rata_kelas }))} />
              <p className="kecil-teks redup">Garis biru = rata-rata nilai akhir murid; garis abu putus-putus = rata-rata kelasnya pada semester itu.</p>
            </div>
            <div className="kartu" style={{ gap: 8 }}>
              <div className="kartu-judul"><h2>Tren kehadiran</h2><span className="kecil-teks redup">% hadir</span></div>
              <GarisTren satuan="%" data={smt.map((x) => ({ label: label(x), murid: x.hari ? Math.round((x.hadir / x.hari) * 1000) / 10 : null, kelas: x.hadir_kelas }))} />
            </div>
            <div className="kartu" style={{ gap: 8 }}>
              <h2>Rincian per semester</h2>
              <div className="bungkus-tabel">
                <table className="tabel">
                  <thead><tr><th>Tahun</th><th>Kelas</th><th>Smt</th><th className="angka">Rata murid</th><th className="angka">Rata kelas</th><th className="angka">Hadir</th></tr></thead>
                  <tbody>{smt.map((x) => (
                    <tr key={x.id}><td>{x.ta}</td><td>{x.kelas}</td><td>{x.nomor}</td><td className="angka">{fmt(x.rata_murid)}</td><td className="angka">{fmt(x.rata_kelas)}</td>
                      <td className="angka">{x.hari ? `${x.hadir}/${x.hari} (${fmt((x.hadir / x.hari) * 100)}%)` : "–"}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
            <div className="kartu" style={{ gap: 8 }}>
              <h2>Nilai per mata pelajaran</h2>
              <div className="pilih-chip">
                {smt.filter((x) => x.rata_murid !== null).map((x) => (
                  <button key={x.id} className={"chip" + (x.id === pilih ? " terpilih" : "")} onClick={() => setPilih(x.id)}>Kelas {x.tingkat} smt {x.nomor}</button>
                ))}
              </div>
              {mapelPilih.length ? (
                <>
                  <GrafikBatang data={mapelPilih.map((m) => ({
                    label: m.mapel.length > 22 ? m.mapel.slice(0, 20) + "…" : m.mapel, nilai: m.nilai, bawah: m.nilai < m.kktp,
                    ket: `${m.mapel}: ${m.nilai} · rata-rata kelas ${fmt(m.rata_kelas)} · KKTP ${m.kktp}`,
                  }))} />
                  <p className="kecil-teks redup">Batang oranye = di bawah KKTP. Ketuk batang untuk melihat rata-rata kelas.</p>
                </>
              ) : <Pesan>Belum ada nilai akhir pada semester ini.</Pesan>}
            </div>
            <Link to={`/buku-induk/${id}`} className="tombol kedua"><BookUser size={20} /> Buku induk</Link>
          </>
        )}
      </main>
    </>
  );
}
