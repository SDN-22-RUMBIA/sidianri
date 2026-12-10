import { useMemo, useState } from "react";
import { usePeriodeLihat } from "../lib/periode";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAnggota, useMapel, usePengampu, usePengguna, useRombel } from "../lib/data";
import { geser, hariEfektif, hariIni, keDate } from "../lib/tanggal";
import { useHariLibur, useSekolah } from "../lib/data";
import { tanggalPanjang } from "../lib/format";
import type { NilaiAkhir, Rapor } from "../lib/types";
import { Isian, KepalaHalaman, Lembar, Memuat, Pesan, useToast } from "../components/ui";
import { pesanGalat } from "../lib/supabase";
import { PermintaanKunciPimpinan } from "../components/PermintaanKunciPimpinan";
import { JurnalGuruPekan } from "../components/JurnalGuruPekan";
import { MuridPerhatian, PerbandinganMapel, RincianKelas, TeladanSekolah, type DataPantauan } from "../components/PantauanRinci";
import type { Rombel } from "../lib/types";

async function semua<T>(buat: (dari: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const hasil: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await buat(i);
    if (error) throw error;
    hasil.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return hasil;
}

const persen = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function PerluPerhatian({ kelas, semesterId }: { kelas: { r: { id: string; nama: string }; status: string; cara: string | null; diketahui: boolean; tglLisan: string | null; wali: string }[]; semesterId: string }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const [kembali, setKembali] = useState<null | { id: string; nama: string; aksi: "kembalikan" | "batalkan" }>(null);
  const [catatan, setCatatan] = useState("");
  const diajukan = kelas.filter((k) => k.status === "diajukan");
  const lisan = kelas.filter((k) => k.status === "final" && k.cara === "lisan" && !k.diketahui);

  async function putuskan(id: string, aksi: string, cat?: string) {
    const { error } = await supabase.rpc("putuskan_rapor", { r: id, s: semesterId, aksi, catatan: cat ?? null });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pantauan"] });
    qc.invalidateQueries({ queryKey: ["rapor"] });
    kabar({ setujui: "Rapor disetujui", tahu: "Ditandai sudah tahu", kembalikan: "Rapor dikembalikan ke wali kelas", batalkan: "Persetujuan dibatalkan" }[aksi] ?? "Tersimpan");
  }

  if (!diajukan.length && !lisan.length) return null;
  return (
    <div className="kartu">
      <h2>Perlu perhatian Bapak/Ibu</h2>
      {lisan.map((k) => (
        <div key={k.r.id} style={{ border: "1.5px solid #FFD27A", background: "#FFFBF0", borderRadius: 16, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--oranye-teks)" }}>PERSETUJUAN LISAN</span>
          <span><b>Kelas {k.r.nama}</b> ({k.wali}) menyetujui rapor lewat pakta integritas{k.tglLisan ? `, persetujuan lisan ${tanggalPanjang(k.tglLisan)}` : ""}.</span>
          <div className="baris-tombol">
            <button className="tombol utama kecil" onClick={() => putuskan(k.r.id, "tahu")}>Tandai sudah tahu</button>
            <Link className="tombol kedua kecil" to={`/cetak?kelas=${k.r.id}`}>Lihat rapor</Link>
            <button className="tombol bahaya kecil" onClick={() => setKembali({ id: k.r.id, nama: k.r.nama, aksi: "batalkan" })}>Batalkan</button>
          </div>
        </div>
      ))}
      {diajukan.map((k) => (
        <div key={k.r.id} style={{ border: "1.5px solid var(--garis)", borderRadius: 16, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--biru)" }}>MENUNGGU PERSETUJUAN</span>
          <span><b>Kelas {k.r.nama}</b> ({k.wali}) mengajukan rapor.</span>
          <div className="baris-tombol">
            <button className="tombol kecil" style={{ background: "var(--hijau)", color: "#fff" }}
              onClick={async () => { if (await tanya({ judul: `Setujui rapor kelas ${k.r.nama}?`, isi: "Rapor terkunci dan siap dicetak dengan nama dan NIP Bapak/Ibu.", ya: "Setujui" })) putuskan(k.r.id, "setujui"); }}>
              Setujui
            </button>
            <Link className="tombol kedua kecil" to={`/cetak?kelas=${k.r.id}`}>Lihat rapor</Link>
            <button className="tombol bahaya kecil" onClick={() => setKembali({ id: k.r.id, nama: k.r.nama, aksi: "kembalikan" })}>Kembalikan</button>
          </div>
        </div>
      ))}
      {kembali && (
        <Lembar judul={`${kembali.aksi === "kembalikan" ? "Kembalikan" : "Batalkan persetujuan"} rapor kelas ${kembali.nama}`} tutup={() => setKembali(null)}
          kaki={<><button className="tombol kedua" onClick={() => setKembali(null)}>Batal</button>
            <button className="tombol hapus" onClick={() => { putuskan(kembali.id, kembali.aksi, catatan); setKembali(null); setCatatan(""); }}>Kirim ke wali kelas</button></>}>
          <Pesan>Rapor kembali menjadi draf supaya wali kelas bisa memperbaiki, lalu mengajukan lagi.</Pesan>
          <Isian label="Apa yang perlu diperbaiki?" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. catatan wali kelas nomor 5 dan 12 masih sama" />
        </Lembar>
      )}
    </div>
  );
}

/** Kepala sekolah menyalakan/mematikan gambar tanda tangan & stempel di dokumen cetak. */
function TtdDigital() {
  const sk = useSekolah();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const d = sk.data;
  if (!d || (!d.ttd_kepsek_path && !d.stempel_path)) return null;
  const ubah = async (aktif: boolean) => {
    const { error } = await supabase.rpc("atur_ttd_digital", { p_aktif: aktif });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["sekolah"] });
    kabar(aktif ? "Tanda tangan dan stempel digital ikut tercetak di dokumen" : "Tanda tangan digital dimatikan; dokumen dicetak dengan ruang tanda tangan kosong", "berhasil");
  };
  return (
    <div className="kartu" style={{ gap: 6 }}>
      <label className="saklar"><input type="checkbox" checked={Boolean(d.ttd_digital)} onChange={(e) => ubah(e.target.checked)} />
        <span><strong>Tanda tangan digital</strong> · cetak gambar tanda tangan dan stempel kepala sekolah di rapor, surat, sertifikat, dan laporan</span></label>
      <p className="kecil-teks redup" style={{ margin: 0 }}>Gambarnya diunggah operator di Pengaturan → Profil sekolah. Matikan bila dokumen akan ditandatangani basah.</p>
    </div>
  );
}

export default function Pantauan() {
  const { tahunAjaran, semester, arsip: arsipLihat } = usePeriodeLihat();
  const rombel = useRombel(tahunAjaran?.id);
  const ids = (rombel.data ?? []).map((r) => r.id);
  const anggota = useAnggota(ids);
  const mapel = useMapel();
  const pengampu = usePengampu(semester?.id);
  const guru = usePengguna();
  const hari = hariIni();
  const sekolah = useSekolah();
  const libur = useHariLibur();

  const data = useQuery({
    enabled: Boolean(semester),
    queryKey: ["pantauan", semester?.id, hari],
    queryFn: async () => {
      const nilai = await semua<NilaiAkhir>((i) => supabase.from("nilai_akhir").select("*").eq("semester_id", semester!.id).range(i, i + 999));
      const rapor = await semua<Rapor>((i) => supabase.from("rapor").select("*").eq("semester_id", semester!.id).range(i, i + 999));
      const absenHariIni = await semua<{ rombel_id: string }>((i) => supabase.from("absensi_harian").select("rombel_id").eq("tanggal", hari).range(i, i + 999));
      let hadir = 0, total = 0;
      if (semester?.tanggal_mulai) {
        const sampai = semester.tanggal_selesai ?? hari;
        const t = await supabase.from("absensi_harian").select("*", { count: "exact", head: true }).gte("tanggal", semester.tanggal_mulai).lte("tanggal", sampai);
        const h = await supabase.from("absensi_harian").select("*", { count: "exact", head: true }).gte("tanggal", semester.tanggal_mulai).lte("tanggal", sampai).eq("status", "H");
        total = t.count ?? 0;
        hadir = h.count ?? 0;
      }
      const senin = geser(hari, -((keDate(hari).getDay() + 6) % 7));
      const jurnalPekan = await semua<{ rombel_id: string; tanggal: string }>((i) =>
        supabase.from("jurnal_mengajar").select("rombel_id, tanggal").gte("tanggal", senin).lte("tanggal", hari).range(i, i + 999));
      return { nilai, rapor, absenHariIni: new Set(absenHariIni.map((a) => a.rombel_id)), hadir, total, senin,
        jurnalPekan: new Set(jurnalPekan.map((j) => `${j.rombel_id}|${j.tanggal}`)) };
    },
  });

  const kelas = useMemo(() => {
    if (!data.data) return [];
    return (rombel.data ?? []).map((r) => {
      const murid = (anggota.data ?? []).filter((a) => a.rombel_id === r.id).map((a) => a.siswa_id);
      const milik = (pengampu.data ?? []).filter((p) => p.rombel_id === r.id);
      const mp = milik.length ? milik.map((p) => p.mapel_id) : (mapel.data ?? []).filter((m) => m.aktif && m.tingkat.includes(r.tingkat)).map((m) => m.id);
      const nilai = data.data.nilai.filter((n) => n.rombel_id === r.id && n.nilai !== null && murid.includes(n.siswa_id) && mp.includes(n.mapel_id));
      const rapor = data.data.rapor.filter((x) => x.rombel_id === r.id && murid.includes(x.siswa_id));
      const rata = nilai.length ? nilai.reduce((a, b) => a + (b.nilai as number), 0) / nilai.length : 0;
      return {
        r, murid: murid.length, mapel: mp.length,
        nilaiPersen: persen(nilai.length, murid.length * mp.length),
        catatanPersen: persen(rapor.filter((x) => x.catatan_wali).length, murid.length),
        final: murid.length > 0 && rapor.filter((x) => x.status === "final").length === murid.length,
        status: murid.length > 0 && rapor.length === murid.length && rapor.every((x) => x.status === rapor[0].status) ? rapor[0].status : "draf",
        cara: rapor[0]?.cara_setuju ?? null,
        diketahui: Boolean(rapor[0]?.diketahui_pada),
        tglLisan: rapor[0]?.tanggal_lisan ?? null,
        absenHariIni: data.data.absenHariIni.has(r.id),
        rata,
        wali: guru.data?.find((g) => g.id === r.wali_kelas_id)?.nama ?? "–",
      };
    });
  }, [data.data, rombel.data, anggota.data, pengampu.data, mapel.data, guru.data]);

  // progres nilai per guru (pengampu; mapel tanpa pengampu dihitung ke wali kelas)
  const perGuru = useMemo(() => {
    if (!data.data) return [];
    const peta = new Map<string, { nama: string; isi: number; perlu: number; tugas: Set<string> }>();
    for (const k of kelas) {
      const murid = (anggota.data ?? []).filter((a) => a.rombel_id === k.r.id).map((a) => a.siswa_id);
      const milik = (pengampu.data ?? []).filter((p) => p.rombel_id === k.r.id);
      const daftar = milik.length ? milik.map((p) => ({ mapel: p.mapel_id, guru: p.guru_id ?? k.r.wali_kelas_id })) :
        (mapel.data ?? []).filter((m) => m.aktif && m.tingkat.includes(k.r.tingkat)).map((m) => ({ mapel: m.id, guru: k.r.wali_kelas_id }));
      for (const d of daftar) {
        const id = d.guru ?? "belum";
        const g = peta.get(id) ?? { nama: guru.data?.find((x) => x.id === d.guru)?.nama ?? "Belum ada guru", isi: 0, perlu: 0, tugas: new Set<string>() };
        g.perlu += murid.length;
        g.isi += data.data.nilai.filter((n) => n.rombel_id === k.r.id && n.mapel_id === d.mapel && n.nilai !== null && murid.includes(n.siswa_id)).length;
        g.tugas.add(`${mapel.data?.find((m) => m.id === d.mapel)?.singkatan ?? ""} ${k.r.nama}`);
        peta.set(id, g);
      }
    }
    return [...peta.values()].sort((a, b) => persen(a.isi, a.perlu) - persen(b.isi, b.perlu));
  }, [kelas, data.data, anggota.data, pengampu.data, mapel.data, guru.data]);

  const sisaHari = semester?.kunci_otomatis ? Math.ceil((keDate(semester.kunci_otomatis).getTime() - keDate(hari).getTime()) / 86400000) : null;
  const semuaNilai = (data.data?.nilai ?? []).filter((n) => n.nilai !== null);
  const rataSekolah = semuaNilai.length ? semuaNilai.reduce((a, b) => a + (b.nilai as number), 0) / semuaNilai.length : null;
  const hariPekan = data.data ? hariEfektif(data.data.senin, hari, sekolah.data?.hari_sekolah ?? 6, new Set((libur.data ?? []).map((l) => l.tanggal))) : [];
  const slotJurnal = hariPekan.length * kelas.length;
  const terisiJurnal = data.data ? kelas.reduce((n, k) => n + hariPekan.filter((t) => data.data!.jurnalPekan.has(`${k.r.id}|${t}`)).length, 0) : 0;
  const maks = Math.max(...kelas.map((k) => k.rata), 1);
  const [rinci, setRinci] = useState<Rombel | null>(null);
  const dRinci = useMemo<DataPantauan | null>(() => (data.data && semester ? {
    rombel: rombel.data ?? [], anggota: anggota.data ?? [], nilai: data.data.nilai, mapel: mapel.data ?? [], pengampu: pengampu.data ?? [], semesterId: semester.id,
  } : null), [data.data, semester, rombel.data, anggota.data, mapel.data, pengampu.data]);
  const terendah = kelas.filter((k) => k.rata).sort((a, b) => a.rata - b.rata)[0];

  return (
    <>
      <KepalaHalaman judul="Pantauan sekolah" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} />
      <main className="isi lebar">
        {sisaHari !== null && (
          <Pesan jenis={sisaHari <= 3 ? "salah" : "peringatan"}>
            <Lock size={16} style={{ display: "none" }} />
            <strong>Terkunci otomatis {tanggalPanjang(semester!.kunci_otomatis)}</strong> · {sisaHari > 0 ? `${sisaHari} hari lagi` : "sudah terkunci"}
          </Pesan>
        )}
        <PermintaanKunciPimpinan semester={semester} />
        <TtdDigital />
        {data.isLoading || rombel.isLoading ? <Memuat /> : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
              {[
                ["Rata-rata nilai sekolah", rataSekolah ? rataSekolah.toFixed(1).replace(".", ",") : "–"],
                ["Kehadiran murid", data.data?.total ? `${(data.data.hadir / data.data.total * 100).toFixed(1).replace(".", ",")}%` : "–"],
                ["Rapor selesai", `${kelas.filter((k) => k.final).length} dari ${kelas.length} kelas`],
                ["Absensi hari ini", `${kelas.filter((k) => k.absenHariIni).length} dari ${kelas.length} kelas`],
                ["Jurnal terisi pekan ini", slotJurnal ? `${persen(terisiJurnal, slotJurnal)}%` : "–"],
              ].map(([a, b]) => (
                <div key={a} className="kartu" style={{ gap: 2 }}>
                  <span className="redup kecil-teks">{a}</span>
                  <span style={{ fontSize: 26, fontWeight: 800 }}>{b}</span>
                </div>
              ))}
            </div>

            {semester && <PerluPerhatian kelas={kelas} semesterId={semester.id} />}
            {!arsipLihat && <JurnalGuruPekan tahunAjaranId={tahunAjaran?.id} hariPekan={hariPekan} />}

            <div className="kartu">
              <h2>Progres rapor per kelas</h2>
              <div className="bungkus-tabel">
                <table className="tabel">
                  <thead><tr><th>Kelas</th><th>Wali kelas</th><th className="angka">Murid</th><th>Nilai terisi</th><th className="angka">Catatan</th><th>Absensi hari ini</th><th>Rapor</th></tr></thead>
                  <tbody>
                    {kelas.map((k) => (
                      <tr key={k.r.id}>
                        <td><button className="tombol tipis" style={{ minHeight: 0, padding: 0 }} onClick={() => setRinci(k.r)}><strong>{k.r.nama}</strong></button></td>
                        <td>{k.wali}</td>
                        <td className="angka">{k.murid}</td>
                        <td style={{ minWidth: 140 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div className="progres" style={{ flex: 1 }}><div style={{ width: `${k.nilaiPersen}%`, background: k.nilaiPersen === 100 ? "var(--hijau)" : "var(--pelita)" }} /></div>
                            <span className="kecil-teks tebal">{k.nilaiPersen}%</span>
                          </div>
                        </td>
                        <td className="angka">{k.catatanPersen}%</td>
                        <td>{k.absenHariIni ? <span className="lencana hijau">Sudah</span> : <span className="lencana oranye">Belum</span>}</td>
                        <td>{k.status === "final" ? <span className="lencana hijau">Disetujui{k.cara === "lisan" ? " (lisan)" : ""}</span>
                          : k.status === "diajukan" ? <span className="lencana biru">Diajukan</span> : <span className="lencana abu">Draf</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {dRinci && <MuridPerhatian d={dRinci} />}
            {dRinci && <PerbandinganMapel d={dRinci} buka={setRinci} />}
            {dRinci && <TeladanSekolah d={dRinci} />}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
              <div className="kartu">
                <h2>{terendah ? `Rata-rata nilai per kelas · terendah ${terendah.r.nama}` : "Rata-rata nilai per kelas"}</h2>
                {kelas.map((k) => (
                  <div key={k.r.id} style={{ display: "grid", gridTemplateColumns: "60px 1fr 44px", alignItems: "center", gap: 10 }}>
                    <span className="tebal">{k.r.nama}</span>
                    <div style={{ height: 14, background: "#EEF3FA", borderRadius: 999 }}>
                      <div style={{ height: 14, borderRadius: 999, width: `${(k.rata / maks) * 100}%`, background: k === terendah ? "var(--pelita)" : "var(--biru)" }} />
                    </div>
                    <span className="tebal" style={{ textAlign: "right" }}>{k.rata ? k.rata.toFixed(1).replace(".", ",") : "–"}</span>
                  </div>
                ))}
              </div>
              <div className="kartu">
                <h2>Progres nilai per guru</h2>
                {perGuru.map((g) => (
                  <div key={g.nama} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span className="tebal">{g.nama}</span>
                      <span className="tebal" style={{ color: persen(g.isi, g.perlu) === 100 ? "var(--hijau-teks)" : "var(--oranye-teks)" }}>{persen(g.isi, g.perlu)}%</span>
                    </div>
                    <div className="progres"><div style={{ width: `${persen(g.isi, g.perlu)}%` }} /></div>
                    <span className="kecil-teks redup">{[...g.tugas].slice(0, 6).join(", ")}{g.tugas.size > 6 ? ", …" : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
      {rinci && dRinci && <RincianKelas r={rinci} d={dRinci} tutup={() => setRinci(null)} />}
    </>
  );
}
