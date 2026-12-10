// Persuratan murid: keterangan aktif, daftar nilai rapor, SKL, rekomendasi, pindah, keluar. Nomor otomatis per tahun, riwayat, QR keaslian.
import { marginSekolah, teksMargin } from "../lib/halaman";
import { useWatermark } from "../lib/watermark";
import { PengaturWatermark } from "../components/PengaturWatermark";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSignature, Printer, Ban, BookOpen } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useAnggota, useMapel, usePeriodeAktif, useRombel, useSekolah, useSemester, useSiswa, useTahunAjaran } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang, urutNama } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { dataMurid, JENIS_SURAT, kelasLengkap, labelSurat, type BarisNilai, type DataSurat, type JenisSurat, type KolomNilai, type Surat as DataSuratRow } from "../lib/surat";
import type { MuridTerlihat } from "../lib/kelas";
import { DokumenSurat } from "../cetak/DokumenSurat";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, useToast } from "../components/ui";
import "../cetak/cetak.css";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;
type Tab = "buat" | "riwayat";

export default function Surat() {
  const { isPimpinan, akses } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const { tahunAjaran } = usePeriodeAktif();
  const semuaTa = useTahunAjaran();
  const semuaSmt = useSemester();
  const rombelSemua = useRombel();
  const rombelAktif = useRombel(tahunAjaran?.id);
  const siswa = useSiswa();
  const anggota = useAnggota((rombelAktif.data ?? []).map((r) => r.id));
  const mapel = useMapel();
  const [tab, setTab] = useState<Tab>("buat");
  const [jenis, setJenis] = useState<JenisSurat>("aktif");
  const [sid, setSid] = useState("");
  const [cariM, setCariM] = useState("");
  const [tgl, setTgl] = useState(hariIni());
  const [tempat, setTempat] = useState("");
  const [isian, setIsian] = useState<Partial<DataSurat>>({});
  const [semPilih, setSemPilih] = useState<string[]>([]);
  const [lihat, setLihat] = useState<DataSuratRow | null>(null);
  const [batal, setBatal] = useState<{ s: DataSuratRow; alasan: string } | null>(null);
  const [cariR, setCariR] = useState("");
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const wm = useWatermark("surat");
  const bolehBuat = isPimpinan || (akses?.rombel_wali.length ?? 0) > 0;

  useEffect(() => { if (sekolah.data && !tempat) setTempat(sekolah.data.kabupaten ?? ""); }, [sekolah.data, tempat]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [lihat?.id]);

  // semua murid yang boleh dilihat (termasuk yang sudah pindah/keluar/lulus, untuk surat pindah/keluar/SKL)
  const murid = useMemo<MuridTerlihat[]>(() => {
    const petaR = new Map((rombelAktif.data ?? []).map((r) => [r.id, r]));
    const petaA = new Map((anggota.data ?? []).map((a) => [a.siswa_id, a]));
    return (siswa.data ?? []).map((s) => {
      const a = petaA.get(s.id);
      return { ...s, rombel: a ? petaR.get(a.rombel_id) ?? null : null, no_absen: a?.no_absen ?? null };
    }).filter((s) => isPimpinan || (s.rombel && akses?.rombel_wali.includes(s.rombel.id)))
      .sort((a, b) => (a.rombel?.tingkat ?? 9) - (b.rombel?.tingkat ?? 9) || urutNama(a, b));
  }, [siswa.data, rombelAktif.data, anggota.data, isPimpinan, akses]);
  const m = murid.find((x) => x.id === sid);
  const cocok = cariM.trim() ? murid.filter((x) => `${x.nama} ${x.nisn ?? ""}`.toLowerCase().includes(cariM.trim().toLowerCase())).slice(0, 8) : [];

  // nilai rapor murid terpilih (semua semester) untuk surat daftar nilai
  const nilaiMurid = useQuery({
    enabled: jenis === "nilai" && Boolean(sid),
    queryKey: ["nilai_akhir", "murid", sid],
    queryFn: async () => {
      const { data, error } = await supabase.from("nilai_akhir").select("mapel_id, semester_id, rombel_id, nilai").eq("siswa_id", sid).not("nilai", "is", null).limit(1000);
      if (error) throw error;
      return (data ?? []) as { mapel_id: string; semester_id: string; rombel_id: string; nilai: number }[];
    },
  });
  const semTersedia = useMemo<KolomNilai[]>(() => {
    const ids = [...new Set((nilaiMurid.data ?? []).map((n) => n.semester_id))];
    return ids.map((id) => {
      const sm = semuaSmt.data?.find((x) => x.id === id);
      const ta = semuaTa.data?.find((x) => x.id === sm?.tahun_ajaran_id);
      const rb = rombelSemua.data?.find((r) => r.id === nilaiMurid.data?.find((n) => n.semester_id === id)?.rombel_id);
      return { kunci: id, label: `Kls ${rb?.tingkat ?? "?"} Smt ${sm?.nomor ?? "?"}`, urut: `${ta?.nama ?? ""}-${sm?.nomor ?? 0}` };
    }).sort((a, b) => a.urut.localeCompare(b.urut)).map(({ kunci, label }) => ({ kunci, label }));
  }, [nilaiMurid.data, semuaSmt.data, semuaTa.data, rombelSemua.data]);
  useEffect(() => { setSemPilih(semTersedia.map((x) => x.kunci).slice(-6)); }, [semTersedia]);

  const riwayat = useQuery({
    enabled: tab === "riwayat" || Boolean(lihat),
    queryKey: ["surat"],
    queryFn: async () => {
      const { data, error } = await supabase.from("surat").select("*").order("dibuat_pada", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as DataSuratRow[];
    },
  });

  // kertas cetak
  const kertas = sekolah.data?.kertas ?? "F4";
  const margin = teksMargin(marginSekolah(sekolah.data));
  useEffect(() => {
    if (!lihat) return;
    const el = document.createElement("style");
    const [w, h] = UKURAN[kertas];
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: ${margin}; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [lihat, kertas, margin]);
  useLayoutEffect(() => {
    const hitung = () => setZoom(Math.min(1, ((wadah.current?.clientWidth ?? 800) - 32) / ((UKURAN[kertas][0] / 25.4) * 96)));
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [kertas, lihat]);

  const set = (k: keyof DataSurat, v: string) => setIsian({ ...isian, [k]: v });

  async function buat() {
    if (!m || !tahunAjaran) return kabar("Pilih murid", "salah");
    if (jenis === "pindah" && !isian.sekolah_tujuan?.trim()) return kabar("Isi sekolah tujuan", "salah");
    if (jenis === "keluar" && !isian.alasan?.trim()) return kabar("Isi alasan keluar", "salah");
    if (jenis === "rekomendasi" && !isian.keperluan?.trim()) return kabar("Isi keperluan rekomendasi", "salah");
    if (jenis === "nilai" && !semPilih.length) return kabar("Pilih minimal satu semester", "salah");
    if (jenis === "skl" && m.rombel && m.rombel.tingkat !== 6 && !(await tanya({ judul: "Murid ini bukan kelas 6", isi: "SKL biasanya untuk murid kelas 6 yang lulus. Tetap buat?", ya: "Tetap buat" }))) return;
    if (!(await tanya({ judul: `Buat ${labelSurat(jenis).toLowerCase()}?`, isi: `Untuk ${m.nama}. Surat mendapat nomor urut berikutnya dan tercatat di riwayat; nomor tidak bisa dihapus, hanya dibatalkan.`, ya: "Buat surat" }))) return;
    const data: DataSurat = { ...dataMurid(m, tahunAjaran.nama), ...Object.fromEntries(Object.entries(isian).filter(([, v]) => typeof v === "string" ? v.trim() : v)) };
    if (jenis === "nilai") {
      const kol = semTersedia.filter((k) => semPilih.includes(k.kunci));
      const per = new Map<string, BarisNilai>();
      for (const n of (nilaiMurid.data ?? []).filter((x) => semPilih.includes(x.semester_id))) {
        const mp = mapel.data?.find((x) => x.id === n.mapel_id);
        const nama = mp?.nama ?? "Mapel";
        const b = per.get(nama) ?? { mapel: nama, nilai: {} };
        b.nilai[n.semester_id] = n.nilai;
        per.set(nama, b);
      }
      const urutMapel = (nama: string) => mapel.data?.find((x) => x.nama === nama)?.urutan ?? 99;
      data.kolom = kol;
      data.baris = [...per.values()].sort((a, b) => urutMapel(a.mapel) - urutMapel(b.mapel));
    }
    const { data: hasil, error } = await supabase.rpc("buat_surat", { p_jenis: jenis, p_siswa: m.id, p_tanggal: tgl, p_data: data, p_tempat: tempat || null });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["surat"] });
    setLihat(hasil as DataSuratRow);
    setIsian({});
    kabar(`Surat nomor ${(hasil as DataSuratRow).nomor} dibuat`);
  }

  async function batalkan() {
    if (!batal) return;
    const { error } = await supabase.rpc("batalkan_surat", { p_id: batal.s.id, p_alasan: batal.alasan });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["surat"] });
    if (lihat?.id === batal.s.id) setLihat({ ...lihat, dibatalkan: true, alasan_batal: batal.alasan });
    setBatal(null);
    kabar("Surat dibatalkan; nomornya tetap tercatat");
  }

  const namaSiswa = (id: string) => siswa.data?.find((x) => x.id === id)?.nama ?? "-";
  const daftarR = (riwayat.data ?? []).filter((x) => !cariR.trim() || `${x.nomor} ${x.data?.nama ?? namaSiswa(x.siswa_id)} ${labelSurat(x.jenis)}`.toLowerCase().includes(cariR.trim().toLowerCase()));

  if (sekolah.data?.modul?.surat === false) return <><KepalaHalaman judul="Persuratan" /><main className="isi"><Pesan>Modul persuratan dimatikan di Profil sekolah.</Pesan></main></>;
  if (!bolehBuat) return <><KepalaHalaman judul="Persuratan" /><main className="isi"><Pesan>Persuratan untuk kepala sekolah, operator, dan wali kelas.</Pesan></main></>;

  return (
    <>
      <KepalaHalaman judul="Persuratan" sub={sekolah.data?.nama} />
      <main className="isi lebar">
        {lihat && sekolah.data ? (
          <>
            <div className="kartu tanpa-cetak" style={{ gap: 8 }}>
              <div className="kartu-judul"><h2>{labelSurat(lihat.jenis)}</h2>{lihat.dibatalkan && <span className="lencana merah">Dibatalkan</span>}</div>
              <div className="kecil-teks redup">Nomor {lihat.nomor} · {lihat.data?.nama} · {tanggalPanjang(lihat.tanggal)}{lihat.alasan_batal ? ` · Alasan batal: ${lihat.alasan_batal}` : ""}</div>
              <div className="baris-tombol">
                <PengaturWatermark wm={wm} nama="surat" />
                <button className="tombol utama" onClick={() => window.print()}><Printer size={20} /> Cetak / simpan PDF</button>
                <button className="tombol kedua" onClick={() => setLihat(null)}>Kembali</button>
                {isPimpinan && !lihat.dibatalkan && <button className="tombol tipis" onClick={() => setBatal({ s: lihat, alasan: "" })}><Ban size={18} /> Batalkan</button>}
              </div>
              <p className="kecil-teks redup">Kertas {kertas}. Tanda tangan dan stempel dibubuhkan setelah dicetak. QR di kiri bawah membuka halaman pemeriksaan keaslian.</p>
            </div>
            <div ref={wadah}>
              <div className="pratinjau">
                <div className={"area-cetak" + wm.kelas} style={{ zoom, ...wm.gaya, ["--lebar" as string]: `${UKURAN[kertas][0]}mm`, ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`, ["--margin" as string]: margin }}>
                  <DokumenSurat s={lihat} sekolah={sekolah.data} />
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="pilih-chip">
              {([["buat", "Buat surat"], ["riwayat", "Riwayat surat"]] as [Tab, string][]).map(([k, l]) => (
                <button key={k} className={"chip" + (tab === k ? " terpilih" : "")} onClick={() => setTab(k)}>{l}</button>
              ))}
              <Link className="chip" to="/cetak?jenis=mutasi"><BookOpen size={16} /> Buku mutasi</Link>
            </div>

            {tab === "buat" && (
              <>
                <div className="kartu" style={{ gap: 8 }}>
                  <h2>1. Jenis surat</h2>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 8 }}>
                    {JENIS_SURAT.map((j) => (
                      <button key={j.k} onClick={() => { setJenis(j.k); setIsian({}); }} aria-pressed={jenis === j.k}
                        style={{ textAlign: "left", padding: "10px 12px", borderRadius: 14, cursor: "pointer", font: "inherit", color: "var(--teks)",
                          border: `2px solid ${jenis === j.k ? "var(--biru)" : "var(--garis)"}`, background: jenis === j.k ? "var(--biru-muda)" : "#fff" }}>
                        <div style={{ fontWeight: 700 }}>{j.label}</div>
                        <div className="kecil-teks redup">{j.ket}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="kartu" style={{ gap: 8 }}>
                  <h2>2. Murid</h2>
                  {m ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div className="tebal">{m.nama}</div>
                        <div className="kecil-teks redup">NISN {m.nisn || "-"} · {m.rombel ? `Kelas ${kelasLengkap(m.rombel.tingkat, m.rombel.nama)}` : "Tidak di rombel aktif"} · {m.status}</div>
                      </div>
                      <button className="tombol tipis" onClick={() => setSid("")}>Ganti</button>
                    </div>
                  ) : (
                    <>
                      <Cari nilai={cariM} ubah={setCariM} placeholder="Ketik nama atau NISN murid…" />
                      {cocok.map((x) => (
                        <button key={x.id} className="tombol tipis" style={{ justifyContent: "flex-start" }} onClick={() => { setSid(x.id); setCariM(""); }}>
                          {x.nama} <span className="kecil-teks redup">· {x.rombel?.nama ?? x.status}</span>
                        </button>
                      ))}
                      {siswa.isLoading && <Memuat />}
                    </>
                  )}
                </div>

                <div className="kartu" style={{ gap: 8 }}>
                  <h2>3. Isi surat</h2>
                  <div className="kisi-isian dua">
                    <Isian label="Tanggal surat" type="date" value={tgl} onChange={(e) => setTgl(e.target.value || hariIni())} />
                    <Isian label="Tempat" value={tempat} onChange={(e) => setTempat(e.target.value)} />
                  </div>
                  {jenis === "aktif" && <Isian label="Keperluan (boleh kosong)" value={isian.keperluan ?? ""} onChange={(e) => set("keperluan", e.target.value)} placeholder="mis. pengajuan Program Indonesia Pintar (PIP)" />}
                  {jenis === "rekomendasi" && <>
                    <Isian label="Direkomendasikan untuk" value={isian.keperluan ?? ""} onChange={(e) => set("keperluan", e.target.value)} placeholder="mis. mengikuti seleksi Olimpiade Sains Nasional tingkat kabupaten" />
                    <Isian label="Keunggulan murid (boleh kosong)" value={isian.catatan ?? ""} onChange={(e) => set("catatan", e.target.value)} placeholder="mis. berprestasi di bidang matematika" />
                  </>}
                  {jenis === "skl" && <>
                    <div className="kisi-isian dua">
                      <Isian label="Tanggal penetapan kelulusan" type="date" value={isian.tanggal_peristiwa ?? ""} onChange={(e) => set("tanggal_peristiwa", e.target.value)} />
                      <Isian label="Rata-rata nilai (boleh kosong)" value={isian.rata ?? ""} onChange={(e) => set("rata", e.target.value)} placeholder="mis. 85,40" />
                    </div>
                    <Isian label="Nomor SK kelulusan (boleh kosong)" value={isian.nomor_sk ?? ""} onChange={(e) => set("nomor_sk", e.target.value)} />
                  </>}
                  {jenis === "pindah" && <>
                    <Isian label="Sekolah tujuan" value={isian.sekolah_tujuan ?? ""} onChange={(e) => set("sekolah_tujuan", e.target.value)} placeholder="mis. UPT SD Negeri 5 Bangkala" />
                    <Isian label="Alamat sekolah tujuan" value={isian.alamat_tujuan ?? ""} onChange={(e) => set("alamat_tujuan", e.target.value)} />
                    <div className="kisi-isian dua">
                      <Isian label="Tanggal pindah" type="date" value={isian.tanggal_peristiwa ?? ""} onChange={(e) => set("tanggal_peristiwa", e.target.value)} />
                      <Isian label="Alasan" value={isian.alasan ?? ""} onChange={(e) => set("alasan", e.target.value)} placeholder="Mengikuti orang tua" />
                    </div>
                    <p className="kecil-teks redup">Setelah surat dicetak, catat juga mutasinya di data murid (Murid → pilih murid → Pindah/keluar) agar masuk Buku mutasi.</p>
                  </>}
                  {jenis === "keluar" && <div className="kisi-isian dua">
                    <Isian label="Tanggal keluar" type="date" value={isian.tanggal_peristiwa ?? ""} onChange={(e) => set("tanggal_peristiwa", e.target.value)} />
                    <Isian label="Alasan" value={isian.alasan ?? ""} onChange={(e) => set("alasan", e.target.value)} placeholder="mis. mengundurkan diri atas permintaan orang tua" />
                  </div>}
                  {jenis === "nilai" && (m ? nilaiMurid.isLoading ? <Memuat /> : semTersedia.length === 0 ? <Pesan jenis="peringatan">Belum ada nilai rapor tersimpan untuk murid ini.</Pesan> : (
                    <div className="isian"><span>Semester yang dicantumkan</span>
                      <div className="pilih-chip">
                        {semTersedia.map((k) => (
                          <button key={k.kunci} type="button" className={"chip" + (semPilih.includes(k.kunci) ? " terpilih" : "")}
                            onClick={() => setSemPilih(semPilih.includes(k.kunci) ? semPilih.filter((x) => x !== k.kunci) : [...semPilih, k.kunci])}>{k.label}</button>
                        ))}
                      </div>
                    </div>
                  ) : <p className="kecil-teks redup">Pilih murid dulu.</p>)}
                  <button className="tombol utama" disabled={!m} onClick={buat}><FileSignature size={20} /> Buat surat dan beri nomor</button>
                  <p className="kecil-teks redup">Contoh nomor: {(sekolah.data?.format_nomor_surat ?? "{kode}/{no}/…/{bln}/{thn}").replace("{kode}", sekolah.data?.kode_surat?.[jenis] ?? "421.2").replace("{no}", "001").replace("{bln}", "XII").replace("{thn}", tgl.slice(0, 4))} · format diatur di Pengaturan → Profil sekolah.</p>
                </div>
              </>
            )}

            {tab === "riwayat" && (
              <>
                <Cari nilai={cariR} ubah={setCariR} placeholder="Cari nomor, nama murid, atau jenis…" />
                {riwayat.isLoading ? <Memuat /> : daftarR.length === 0 ? <div className="kartu"><Kosong ikon={FileSignature} judul="Belum ada surat" /></div> : (
                  <div className="daftar-menu">
                    {daftarR.map((x) => (
                      <button key={x.id} className="kartu" onClick={() => setLihat(x)} style={{ gap: 2, textAlign: "left", border: 0, cursor: "pointer", color: "var(--teks)", padding: 12, opacity: x.dibatalkan ? 0.6 : 1 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <strong style={{ flex: 1 }}>{labelSurat(x.jenis)}</strong>
                          {x.dibatalkan && <span className="lencana merah">Dibatalkan</span>}
                        </div>
                        <span>{x.data?.nama ?? namaSiswa(x.siswa_id)}</span>
                        <span className="kecil-teks redup">{x.nomor} · {tanggalPanjang(x.tanggal)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
      {batal && (
        <Lembar judul="Batalkan surat" tutup={() => setBatal(null)}
          kaki={<><button className="tombol kedua" onClick={() => setBatal(null)}>Tidak</button><button className="tombol bahaya" onClick={batalkan}>Batalkan surat</button></>}>
          <Pesan jenis="peringatan">Nomor {batal.s.nomor} tetap tercatat; surat ditandai DIBATALKAN dan pemeriksaan QR menampilkan statusnya.</Pesan>
          <Isian label="Alasan pembatalan" value={batal.alasan} onChange={(e) => setBatal({ ...batal, alasan: e.target.value })} placeholder="mis. salah tanggal lahir, diganti surat baru" />
        </Lembar>
      )}
    </>
  );
}
