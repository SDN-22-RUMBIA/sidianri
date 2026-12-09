// Grafik capaian kelas: rata-rata nilai akhir per mapel (dengan garis KKTP), sebaran nilai satu mapel,
// dan persentase murid yang mencapai tiap TP. Bahan refleksi guru dan wali kelas.
import { PilihPeriode } from "../components/PilihPeriode";
import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { useNilai } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { useKelengkapanKelas } from "../lib/penilaian";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan } from "../components/ui";

type Batang = { label: string; nilai: number | null; ket: string; bawah?: boolean };

/** Batang horizontal satu warna; garis putus-putus menandai batas (KKTP atau 100%). Nilai tertulis di ujung batang. */
export function GrafikBatang({ data, maks = 100, batas, satuan = "", judulBatas }: { data: Batang[]; maks?: number; batas?: number; satuan?: string; judulBatas?: string }) {
  const [aktif, setAktif] = useState<number | null>(null);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }} role="list">
      {data.map((d, i) => {
        const lebar = d.nilai === null ? 0 : Math.max(0, Math.min(100, (d.nilai / maks) * 100));
        return (
          <button key={d.label + i} role="listitem" onClick={() => setAktif(aktif === i ? null : i)} onMouseEnter={() => setAktif(i)} onMouseLeave={() => setAktif(null)}
            aria-label={`${d.label}: ${d.nilai === null ? "belum ada" : d.nilai + satuan}. ${d.ket}`}
            style={{ display: "grid", gridTemplateColumns: "minmax(84px, 34%) 1fr", gap: 8, alignItems: "center", background: aktif === i ? "var(--biru-muda)" : "transparent",
              border: 0, borderRadius: 10, padding: "4px 6px", cursor: "pointer", textAlign: "left", font: "inherit", color: "var(--teks)" }}>
            <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.2 }}>{d.label}</span>
            <span style={{ position: "relative", height: 26, display: "block" }}>
              <span style={{ position: "absolute", inset: "4px 0", background: "#EEF2F8", borderRadius: 4 }} />
              {d.nilai !== null && (
                <span style={{ position: "absolute", left: 0, top: 4, bottom: 4, width: `${lebar}%`, background: d.bawah ? "#E08A00" : "#1E5AA8", borderRadius: "0 4px 4px 0" }} />
              )}
              {batas !== undefined && (
                <span title={judulBatas} style={{ position: "absolute", left: `${(batas / maks) * 100}%`, top: 0, bottom: 0, borderLeft: "2px dashed #4A5D80" }} />
              )}
              <span style={{ position: "absolute", left: `calc(${lebar}% + 6px)`, top: 3, fontSize: 13, fontWeight: 800, color: "var(--teks)", whiteSpace: "nowrap",
                ...(lebar > 78 ? { left: `calc(${lebar}% - 6px)`, transform: "translateX(-100%)", color: "#fff" } : {}) }}>
                {d.nilai === null ? "–" : `${d.nilai}${satuan}`}
              </span>
            </span>
            {aktif === i && <span className="kecil-teks" style={{ gridColumn: "1 / -1", color: "var(--teks-2)" }}>{d.ket}</span>}
          </button>
        );
      })}
    </div>
  );
}

const rata = (x: number[]) => (x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null);

export default function Grafik() {
  const { daftar, semester, tahunAjaran, memuat } = useKelasSaya({ arsip: true });
  const [rid, setRid] = useState("");
  const [mid, setMid] = useState("");
  useEffect(() => { if (daftar.length && !daftar.some((x) => x.id === rid)) setRid(daftar[0].id); }, [daftar, rid]);
  const r = daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const nilai = useNilai(rid, semester?.id);
  const lengkap = useKelengkapanKelas(rid || undefined, semester?.id);
  useEffect(() => { if (isi.mapel.length && !isi.mapel.some((m) => m.id === mid)) setMid(isi.mapel[0].id); }, [isi.mapel, mid]);
  const m = isi.mapel.find((x) => x.id === mid);
  const idMurid = useMemo(() => new Set(isi.murid.map((s) => s.id)), [isi.murid]);
  const nilaiMurid = (mapelId: string) => (nilai.data ?? []).filter((n) => n.mapel_id === mapelId && n.nilai !== null && idMurid.has(n.siswa_id)).map((n) => n.nilai as number);

  const perMapel: (Batang & { n: number; bawahN: number; kktp: number })[] = isi.mapel.map((x) => {
    const v = nilaiMurid(x.id);
    const rt = rata(v);
    const bawahN = v.filter((a) => a < x.kktpEfektif).length;
    return { label: x.singkatan || x.nama, nilai: rt, bawah: rt !== null && rt < x.kktpEfektif, n: v.length, bawahN, kktp: x.kktpEfektif,
      ket: v.length ? `${x.nama}: rata-rata ${rt} dari ${v.length} murid · KKTP ${x.kktpEfektif} · ${bawahN} murid di bawah KKTP` : `${x.nama}: nilai akhir belum diisi` };
  });

  const sebaran: Batang[] = useMemo(() => {
    if (!m) return [];
    const v = nilaiMurid(m.id);
    const kelompok: [string, (a: number) => boolean][] = [["90–100", (a) => a >= 90], ["80–89", (a) => a >= 80 && a < 90], ["70–79", (a) => a >= 70 && a < 80], ["60–69", (a) => a >= 60 && a < 70], ["< 60", (a) => a < 60]];
    return kelompok.map(([label, f]) => {
      const n = v.filter(f).length;
      return { label, nilai: n, ket: `${n} dari ${v.length} murid bernilai ${label}` };
    });
  }, [m, nilai.data, idMurid]); // eslint-disable-line react-hooks/exhaustive-deps

  const perTP: Batang[] = useMemo(() => {
    if (!m) return [];
    return lengkap.tp.filter((t) => t.mapel_id === m.id).map((t) => {
      const c = lengkap.capaian.filter((x) => x.tp_id === t.id && idMurid.has(x.siswa_id));
      const ya = c.filter((x) => x.tercapai).length;
      const persen = c.length ? Math.round((ya / isi.murid.length) * 100) : null;
      return { label: t.kode, nilai: persen, bawah: persen !== null && persen < 75,
        ket: `${t.kode} ${t.ringkas || t.rumusan}: ${ya} dari ${isi.murid.length} murid tercapai${c.length < isi.murid.length ? ` (${isi.murid.length - c.length} belum dicentang)` : ""}` };
    });
  }, [m, lengkap.tp, lengkap.capaian, idMurid, isi.murid.length]);

  if (memuat) return <><KepalaHalaman judul="Grafik capaian" /><Memuat /></>;
  const terisi = perMapel.filter((p) => p.nilai !== null);
  const kktpUmum = perMapel.length ? [...perMapel.map((p) => p.kktp)].sort((a, b) => perMapel.filter((p) => p.kktp === b).length - perMapel.filter((p) => p.kktp === a).length)[0] : 70;

  return (
    <>
      <KepalaHalaman judul="Grafik capaian" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} />
      <main className="isi">
        <PilihPeriode />
        {daftar.length === 0 ? <div className="kartu"><Kosong ikon={BarChart3} judul="Belum ada kelas" /></div> : (
          <>
            {daftar.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            {nilai.isLoading || isi.memuat ? <Memuat /> : (
              <>
                <div className="kartu" style={{ gap: 10 }}>
                  <div className="kartu-judul">
                    <h2>Rata-rata nilai akhir per mapel</h2>
                    <span className="kecil-teks redup">Kelas {r?.nama} · {isi.murid.length} murid</span>
                  </div>
                  {!terisi.length ? <Pesan>Belum ada nilai akhir. Isi atau hitung di menu Nilai.</Pesan> : (
                    <>
                      <GrafikBatang data={perMapel} batas={kktpUmum} judulBatas="KKTP" />
                      <p className="kecil-teks redup">Garis putus-putus = KKTP {kktpUmum}. Batang oranye = rata-rata di bawah KKTP mapel itu. Ketuk batang untuk rinciannya.</p>
                      <div className="bungkus-tabel">
                        <table className="tabel">
                          <thead><tr><th>Mapel</th><th>Rata-rata</th><th>KKTP</th><th>Terisi</th><th>Di bawah KKTP</th></tr></thead>
                          <tbody>
                            {perMapel.map((p) => (
                              <tr key={p.label}><td>{p.label}</td><td>{p.nilai ?? "–"}</td><td>{p.kktp}</td><td>{p.n}/{isi.murid.length}</td><td>{p.bawahN}</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                <Pilihan label="Mata pelajaran" nilai={mid} ubah={setMid} pilihan={isi.mapel.map((x) => ({ nilai: x.id, label: x.nama }))} />
                {m && (
                  <>
                    <div className="kartu" style={{ gap: 10 }}>
                      <div className="kartu-judul"><h2>Sebaran nilai {m.singkatan || m.nama}</h2><span className="kecil-teks redup">jumlah murid</span></div>
                      {nilaiMurid(m.id).length ? <GrafikBatang data={sebaran} maks={Math.max(1, ...sebaran.map((x) => x.nilai ?? 0))} satuan=" murid" />
                        : <Pesan>Nilai akhir mapel ini belum diisi.</Pesan>}
                    </div>
                    <div className="kartu" style={{ gap: 10 }}>
                      <div className="kartu-judul"><h2>Ketercapaian TP {m.singkatan || m.nama}</h2><span className="kecil-teks redup">% murid tercapai</span></div>
                      {!perTP.length ? <Pesan>Daftar TP mapel ini belum diisi.</Pesan> : (
                        <>
                          <GrafikBatang data={perTP} satuan="%" batas={75} judulBatas="75% murid" />
                          <p className="kecil-teks redup">Garis putus-putus = 75% murid. TP berbatang oranye perlu diulang atau diperkuat. Ketuk batang untuk rumusan TP.</p>
                        </>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
