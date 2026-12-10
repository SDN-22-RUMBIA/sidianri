import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Award, Ban, Download, FileCheck2, MessageCircle, Paperclip, Pencil, Plus, Printer, Save, Trash2, Trophy, X } from "lucide-react";
import { bukaWa, nomorOrtu } from "../lib/wa";
import { teksPrestasi } from "../components/KabarOrtu";
import { useAuth } from "../lib/auth";
import { useNilai, usePeriodeAktif, usePengguna, useSekolah } from "../lib/data";
import { useMuridTerlihat, type MuridTerlihat } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { unduhExcel } from "../lib/excel";
import { ambilDrive, perkecilGambar, unggahDrive } from "../lib/gambar";
import {
  LABEL_SERTIFIKAT, LABEL_TINGKAT, type JenisSertifikat, type Prestasi as DataPrestasi, type Sertifikat, type TingkatPrestasi,
} from "../lib/types";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

const PERINGKAT = ["Juara 1", "Juara 2", "Juara 3", "Harapan 1", "Harapan 2", "Harapan 3", "Finalis", "Peserta terbaik", "Peserta"];

export function predikatDari(p: Pick<DataPrestasi, "peringkat" | "nama_kegiatan" | "cabang" | "tingkat">) {
  const kegiatan = p.nama_kegiatan.trim();
  return `${p.peringkat} ${kegiatan}${p.cabang ? ` Cabang ${p.cabang}` : ""} Tingkat ${LABEL_TINGKAT[p.tingkat]}`;
}

async function bukaBukti(path: string) {
  const w = window.open("", "_blank");
  try {
    const url = path.startsWith("drive:") ? await ambilDrive(path.slice(6)) : path;
    if (w) w.location.href = url;
  } catch {
    w?.close();
    alert("Bukti tidak bisa dibuka");
  }
}

type FormPrestasi = Partial<DataPrestasi>;
type FormSertifikat = { siswa_id: string; jenis: JenisSertifikat; judul: string; predikat: string; keterangan: string; tanggal: string; tempat: string; prestasi_id?: string };

export default function Prestasi() {
  const { profil, isPimpinan, akses } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const sekolahWa = sekolah.data?.nama ?? "";
  const guru = usePengguna();
  const { murid, rombel, memuat } = useMuridTerlihat();
  const [tab, setTab] = useState<"prestasi" | "sertifikat">("prestasi");
  const [cari, setCari] = useState("");
  const [fp, setFp] = useState<FormPrestasi | null>(null);
  const [fs, setFs] = useState<FormSertifikat | null>(null);
  const [batal, setBatal] = useState<{ s: Sertifikat; alasan: string } | null>(null);
  const [pilih, setPilih] = useState<string[]>([]);
  const [unggah, setUnggah] = useState(false);

  const peta = useMemo(() => new Map(murid.map((m) => [m.id, m])), [murid]);
  const waliIds = akses?.rombel_wali ?? [];
  const bolehTerbit = (m?: MuridTerlihat) => Boolean(m && (isPimpinan || (m.rombel && waliIds.includes(m.rombel.id))));
  const muridTerbit = murid.filter((m) => bolehTerbit(m));

  const prestasi = useQuery({
    queryKey: ["prestasi"],
    queryFn: async () => {
      const { data, error } = await supabase.from("prestasi").select("*").order("tanggal", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as DataPrestasi[];
    },
  });
  const sertifikat = useQuery({
    queryKey: ["sertifikat"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sertifikat").select("*").order("tahun", { ascending: false }).order("urut", { ascending: false }).limit(1000);
      if (error) throw error;
      return (data ?? []) as Sertifikat[];
    },
  });

  const label = (id: string) => {
    const m = peta.get(id);
    return m ? `${m.nama}${m.rombel ? ` · Kelas ${m.rombel.nama}` : ""}` : "Murid";
  };
  const cocok = (siswaId: string, ...teks: (string | null | undefined)[]) =>
    !cari.trim() || [peta.get(siswaId)?.nama, ...teks].some((t) => t?.toLowerCase().includes(cari.trim().toLowerCase()));
  const daftarP = (prestasi.data ?? []).filter((p) => cocok(p.siswa_id, p.nama_kegiatan, p.cabang));
  const daftarS = (sertifikat.data ?? []).filter((s) => cocok(s.siswa_id, s.predikat, s.nomor));
  const sudahSertifikat = new Set((sertifikat.data ?? []).filter((s) => !s.dibatalkan && s.prestasi_id).map((s) => s.prestasi_id));

  async function unduhPrestasi() {
    const kolomMurid = (id: string) => { const m = peta.get(id); return { nama: m?.nama ?? "", nisn: m?.nisn ?? "", kelas: m?.rombel?.nama ?? "" }; };
    await unduhExcel(`Prestasi dan sertifikat ${sekolah.data?.nama ?? ""} ${hariIni()}`, [
      { nama: "Prestasi", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Nama murid", kunci: "nama", lebar: 28 }, { judul: "NISN", kunci: "nisn", lebar: 13 },
        { judul: "Kelas", kunci: "kelas", lebar: 8 }, { judul: "Kegiatan/lomba", kunci: "nama_kegiatan", lebar: 32 }, { judul: "Cabang", kunci: "cabang", lebar: 18 },
        { judul: "Bidang", kunci: "bidang", lebar: 14 }, { judul: "Tingkat", kunci: "tingkat", lebar: 14 }, { judul: "Peringkat", kunci: "peringkat", lebar: 14 },
        { judul: "Penyelenggara", kunci: "penyelenggara", lebar: 24 }, { judul: "Keterangan", kunci: "keterangan", lebar: 24 },
      ], data: daftarP.map((p, i) => ({ ...p, no: i + 1, ...kolomMurid(p.siswa_id), bidang: p.bidang === "akademik" ? "Akademik" : "Non-akademik", tingkat: LABEL_TINGKAT[p.tingkat] })) },
      { nama: "Sertifikat", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "Nomor", kunci: "nomor", lebar: 26 }, { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Nama murid", kunci: "nama", lebar: 28 },
        { judul: "Kelas", kunci: "kelas", lebar: 8 }, { judul: "Jenis", kunci: "jenis", lebar: 14 }, { judul: "Predikat", kunci: "predikat", lebar: 30 }, { judul: "Status", kunci: "status", lebar: 12 },
      ], data: daftarS.map((x, i) => ({ ...x, no: i + 1, ...kolomMurid(x.siswa_id), kelas: x.kelas ?? kolomMurid(x.siswa_id).kelas, status: x.dibatalkan ? "Dibatalkan" : "Berlaku" })) },
    ], [`Data prestasi dan sertifikat ${sekolah.data?.nama ?? ""}, diunduh ${tanggalPanjang(hariIni())}.`]);
  }

  async function simpanPrestasi() {
    if (!fp?.siswa_id || !fp.nama_kegiatan?.trim() || !fp.tingkat || !fp.peringkat?.trim() || !fp.tanggal)
      return kabar("Lengkapi murid, nama lomba, tingkat, peringkat, dan tanggal", "salah");
    const isi = {
      siswa_id: fp.siswa_id, nama_kegiatan: fp.nama_kegiatan.trim(), bidang: fp.bidang ?? "akademik", cabang: fp.cabang?.trim() || null,
      tingkat: fp.tingkat, peringkat: fp.peringkat.trim(), penyelenggara: fp.penyelenggara?.trim() || null, tanggal: fp.tanggal,
      bukti_path: fp.bukti_path ?? null, keterangan: fp.keterangan?.trim() || null,
    };
    const { error } = fp.id ? await supabase.from("prestasi").update(isi).eq("id", fp.id) : await supabase.from("prestasi").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["prestasi"] });
    setFp(null);
    kabar("Prestasi tersimpan");
  }

  async function hapusPrestasi(p: FormPrestasi) {
    if (!(await tanya({ judul: "Hapus prestasi?", isi: "Data prestasi ini dihapus. Sertifikat yang sudah terbit tetap ada.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("prestasi").delete().eq("id", p.id!);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["prestasi"] });
    setFp(null);
  }

  async function pilihBukti(file?: File) {
    if (!file || !fp?.siswa_id) return kabar("Pilih murid terlebih dahulu", "salah");
    setUnggah(true);
    try {
      const path = await unggahDrive(await perkecilGambar(file, 1600), "dokumen", fp.siswa_id, "prestasi");
      setFp((f) => (f ? { ...f, bukti_path: path } : f));
      kabar("Bukti tersimpan di Drive sekolah");
    } catch (e) {
      kabar(e instanceof Error ? e.message : "Gagal mengunggah", "salah");
    } finally {
      setUnggah(false);
    }
  }

  function bukaTerbit(p?: DataPrestasi) {
    setFs({
      siswa_id: p?.siswa_id ?? "", jenis: p ? "prestasi" : "teladan", judul: "PIAGAM PENGHARGAAN",
      predikat: p ? predikatDari(p) : "", keterangan: "", tanggal: hariIni(), tempat: sekolah.data?.kabupaten ?? "", prestasi_id: p?.id,
    });
  }

  async function terbitkan() {
    if (!fs?.siswa_id || !fs.predikat.trim()) return kabar("Pilih murid dan isi predikatnya", "salah");
    const m = peta.get(fs.siswa_id);
    const { data, error } = await supabase.rpc("terbitkan_sertifikat", {
      p_siswa: fs.siswa_id, p_jenis: fs.jenis, p_predikat: fs.predikat, p_tanggal: fs.tanggal, p_judul: fs.judul,
      p_keterangan: fs.keterangan || null, p_tempat: fs.tempat || null, p_prestasi: fs.prestasi_id ?? null, p_kelas: m?.rombel?.nama ?? null,
    });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["sertifikat"] });
    setFs(null);
    setTab("sertifikat");
    kabar(`Sertifikat terbit, nomor ${(data as Sertifikat).nomor}`);
  }

  async function batalkan() {
    if (!batal?.alasan.trim()) return kabar("Tulis alasan pembatalan", "salah");
    const { error } = await supabase.from("sertifikat").update({ dibatalkan: true, alasan_batal: batal.alasan.trim() }).eq("id", batal.s.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["sertifikat"] });
    setBatal(null);
    kabar("Sertifikat dibatalkan. Saat dipindai, QR-nya akan menunjukkan status dibatalkan.");
  }

  const contohNomor = (sekolah.data?.format_nomor_sertifikat ?? "{no}").replace("{no}", "001").replace("{bln}", "XII").replace("{thn}", String(new Date().getFullYear()));
  const pilihanMurid = (daftar: MuridTerlihat[]) => daftar.map((m) => ({ nilai: m.id, label: `${m.nama}${m.rombel ? ` · ${m.rombel.nama}` : ""}` }));

  if (memuat) return <><KepalaHalaman judul="Prestasi & penghargaan" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Prestasi & penghargaan" />
      <main className="isi">
        <div className="pilih-chip">
          <button className={"chip" + (tab === "prestasi" ? " terpilih" : "")} onClick={() => setTab("prestasi")}>Prestasi murid</button>
          <button className={"chip" + (tab === "sertifikat" ? " terpilih" : "")} onClick={() => setTab("sertifikat")}>Sertifikat / piagam</button>
        </div>
        <Cari nilai={cari} ubah={setCari} placeholder="Cari nama murid atau lomba…" />
        {(daftarP.length > 0 || daftarS.length > 0) && <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={unduhPrestasi}><Download size={18} /> Unduh Excel (prestasi & sertifikat)</button>}

        {tab === "prestasi" ? (
          <>
            <button className="tombol utama" onClick={() => setFp({ tanggal: hariIni(), bidang: "akademik", tingkat: "kecamatan", peringkat: "Juara 1" })} disabled={!murid.length}>
              <Plus size={20} /> Catat prestasi
            </button>
            {!murid.length && <Pesan>Belum ada murid yang terhubung dengan akun Anda.</Pesan>}
            {prestasi.isLoading ? <Memuat /> : daftarP.length === 0 ? <Kosong ikon={Trophy} judul="Belum ada prestasi" ket="Catat lomba atau kejuaraan yang diikuti murid, lengkap dengan buktinya." /> : (
              <div className="daftar-menu">
                {daftarP.map((p) => {
                  const m = peta.get(p.siswa_id);
                  const bolehUbah = isPimpinan || p.dicatat_oleh === profil?.id || Boolean(m?.rombel && waliIds.includes(m.rombel.id));
                  return (
                    <div key={p.id} className="kartu" style={{ gap: 6 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <Trophy size={20} color="#C08A1E" />
                        <strong style={{ fontSize: 17 }}>{p.peringkat}</strong>
                        <span className="lencana biru">{LABEL_TINGKAT[p.tingkat]}</span>
                        <span className="lencana abu">{p.bidang === "akademik" ? "Akademik" : "Non-akademik"}</span>
                      </div>
                      <div style={{ fontWeight: 600 }}>{p.nama_kegiatan}{p.cabang ? ` · ${p.cabang}` : ""}</div>
                      <div className="kecil-teks redup">{label(p.siswa_id)} · {tanggalPanjang(p.tanggal)}{p.penyelenggara ? ` · ${p.penyelenggara}` : ""}</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {p.bukti_path && <button className="tombol kedua kecil" onClick={() => bukaBukti(p.bukti_path!)}><Paperclip size={16} /> Bukti</button>}
                        {bolehTerbit(m) && (sudahSertifikat.has(p.id)
                          ? <span className="lencana hijau">Sertifikat sudah terbit</span>
                          : <button className="tombol kedua kecil" onClick={() => bukaTerbit(p)}><Award size={16} /> Buat sertifikat</button>)}
                        {bolehUbah && <button className="tombol kedua kecil" onClick={() => setFp(p)}><Pencil size={18} /> Ubah</button>}
                        {m && <button className="tombol wa kecil" onClick={() => bukaWa(teksPrestasi(m.nama_panggilan || m.nama,
                          `meraih ${p.peringkat} ${p.nama_kegiatan}${p.cabang ? ` (${p.cabang})` : ""} tingkat ${LABEL_TINGKAT[p.tingkat].toLowerCase()}`,
                          sekolahWa), nomorOrtu(m))}><MessageCircle size={16} /> Kabari ortu</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {muridTerbit.length > 0 && (
              <button className="tombol utama" onClick={() => bukaTerbit()}><Award size={20} /> Terbitkan sertifikat</button>
            )}
            <Pesan>
              Nomor sertifikat diberikan otomatis berurutan (mis. {contohNomor}) dan tidak dapat diubah. Setiap sertifikat memiliki QR
              yang bisa dipindai siapa saja untuk memeriksa keasliannya.
            </Pesan>
            {pilih.length > 0 && (
              <Link className="tombol utama" to={`/sertifikat/cetak?id=${pilih.join(",")}`}><Printer size={20} /> Cetak {pilih.length} sertifikat terpilih</Link>
            )}
            {sertifikat.isLoading ? <Memuat /> : daftarS.length === 0 ? <Kosong ikon={Award} judul="Belum ada sertifikat" /> : (
              <div className="daftar-menu">
                {daftarS.map((s) => (
                  <div key={s.id} className="kartu" style={{ gap: 6, opacity: s.dibatalkan ? 0.7 : 1 }}>
                    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
                      <input type="checkbox" style={{ width: 22, height: 22, marginTop: 2 }} checked={pilih.includes(s.id)}
                        onChange={(e) => setPilih((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))} />
                      <span style={{ flex: 1 }}>
                        <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          <strong>{s.nomor}</strong>
                          <span className="lencana abu">{LABEL_SERTIFIKAT[s.jenis]}</span>
                          {s.dibatalkan && <span className="lencana merah">Dibatalkan</span>}
                        </span>
                        <span style={{ display: "block", fontWeight: 600, marginTop: 4 }}>{peta.get(s.siswa_id)?.nama ?? "Murid"}{s.kelas ? ` · Kelas ${s.kelas}` : ""}</span>
                        <span className="kecil-teks redup" style={{ display: "block" }}>{s.predikat} · {tanggalPanjang(s.tanggal)}</span>
                        {s.dibatalkan && s.alasan_batal && <span className="kecil-teks" style={{ display: "block" }}>Alasan batal: {s.alasan_batal}</span>}
                      </span>
                    </label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Link className="tombol kedua kecil" to={`/sertifikat/cetak?id=${s.id}`}><Printer size={16} /> Cetak</Link>
                      <a className="tombol kedua kecil" href={`/v/${s.kode}`} target="_blank" rel="noreferrer"><FileCheck2 size={16} /> Cek keaslian</a>
                      {!s.dibatalkan && (isPimpinan || s.dibuat_oleh === profil?.id) && (
                        <button className="tombol kedua kecil" onClick={() => setBatal({ s, alasan: "" })}><Ban size={18} /> Batalkan</button>
                      )}
                    </div>
                    <div className="kecil-teks redup">Diterbitkan oleh {guru.data?.find((g) => g.id === s.dibuat_oleh)?.nama ?? "-"}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {fp && (
        <Lembar judul={fp.id ? "Ubah prestasi" : "Catat prestasi"} tutup={() => setFp(null)}
          kaki={<>
            {fp.id && <button className="tombol bahaya" onClick={() => hapusPrestasi(fp)}><Trash2 size={18} /> Hapus</button>}
            <button className="tombol kedua" onClick={() => setFp(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={simpanPrestasi} disabled={unggah}><Save size={18} /> Simpan</button>
          </>}>
          <Pilihan label="Murid" nilai={fp.siswa_id ?? ""} ubah={(v) => setFp({ ...fp, siswa_id: v })} kosong="— Pilih murid —" pilihan={pilihanMurid(murid)} />
          <Isian label="Nama lomba / kegiatan" value={fp.nama_kegiatan ?? ""} onChange={(e) => setFp({ ...fp, nama_kegiatan: e.target.value })} placeholder="contoh: FLS2N, O2SN, Lomba Pidato HUT RI" />
          <Isian label="Cabang / mata lomba (bila ada)" value={fp.cabang ?? ""} onChange={(e) => setFp({ ...fp, cabang: e.target.value })} placeholder="contoh: Matematika, Menyanyi Solo, Atletik" />
          <div className="isian"><span>Bidang</span>
            <div className="pilih-chip">
              {([["akademik", "Akademik"], ["non_akademik", "Non-akademik"]] as const).map(([k, l]) => (
                <button key={k} type="button" className={"chip" + (fp.bidang === k ? " terpilih" : "")} onClick={() => setFp({ ...fp, bidang: k })}>{l}</button>
              ))}
            </div>
          </div>
          <div className="isian"><span>Tingkat</span>
            <div className="pilih-chip">
              {(Object.keys(LABEL_TINGKAT) as TingkatPrestasi[]).map((k) => (
                <button key={k} type="button" className={"chip" + (fp.tingkat === k ? " terpilih" : "")} onClick={() => setFp({ ...fp, tingkat: k })}>{LABEL_TINGKAT[k]}</button>
              ))}
            </div>
          </div>
          <div className="isian"><span>Peringkat</span>
            <div className="pilih-chip">
              {PERINGKAT.map((k) => (
                <button key={k} type="button" className={"chip" + (fp.peringkat === k ? " terpilih" : "")} onClick={() => setFp({ ...fp, peringkat: k })}>{k}</button>
              ))}
            </div>
            <input value={fp.peringkat ?? ""} onChange={(e) => setFp({ ...fp, peringkat: e.target.value })} placeholder="atau tulis sendiri, mis. Juara Umum" />
          </div>
          <Isian label="Penyelenggara" value={fp.penyelenggara ?? ""} onChange={(e) => setFp({ ...fp, penyelenggara: e.target.value })} placeholder="contoh: Dinas Pendidikan Kab. Jeneponto" />
          <Isian label="Tanggal" type="date" value={fp.tanggal ?? ""} max={hariIni()} onChange={(e) => setFp({ ...fp, tanggal: e.target.value })} />
          <label className="isian"><span>Keterangan</span>
            <textarea rows={2} value={fp.keterangan ?? ""} onChange={(e) => setFp({ ...fp, keterangan: e.target.value })} /></label>
          <div className="isian">
            <span>Bukti (foto piagam/medali atau PDF)</span>
            {fp.bukti_path && <button type="button" className="tombol kedua kecil" onClick={() => bukaBukti(fp.bukti_path!)}><Paperclip size={16} /> Lihat bukti tersimpan</button>}
            <input type="file" accept="image/*,application/pdf" disabled={unggah || !fp.siswa_id} onChange={(e) => pilihBukti(e.target.files?.[0])} />
            <small className="redup">{unggah ? "Mengunggah ke Drive sekolah…" : !fp.siswa_id ? "Pilih murid dulu." : "Maksimal 6 MB. Disimpan di Google Drive sekolah."}</small>
          </div>
        </Lembar>
      )}

      {fs && (
        <Lembar judul="Terbitkan sertifikat" tutup={() => setFs(null)}
          kaki={<>
            <button className="tombol kedua" onClick={() => setFs(null)}><X size={18} /> Batal</button>
            <button className="tombol utama" onClick={terbitkan}><Award size={20} /> Terbitkan</button>
          </>}>
          <Pilihan label="Murid" nilai={fs.siswa_id} ubah={(v) => setFs({ ...fs, siswa_id: v })} kosong="— Pilih murid —" pilihan={pilihanMurid(muridTerbit)} />
          <div className="isian"><span>Jenis</span>
            <div className="pilih-chip">
              {(Object.keys(LABEL_SERTIFIKAT) as JenisSertifikat[]).map((k) => (
                <button key={k} type="button" className={"chip" + (fs.jenis === k ? " terpilih" : "")} onClick={() => setFs({ ...fs, jenis: k })}>{LABEL_SERTIFIKAT[k]}</button>
              ))}
            </div>
          </div>
          {fs.jenis === "peringkat" && <UsulanPeringkat rombel={rombel.filter((r) => isPimpinan || waliIds.includes(r.id))} murid={murid} pakai={(id, teks) => setFs({ ...fs, siswa_id: id, predikat: teks })} />}
          <Isian label="Judul" value={fs.judul} onChange={(e) => setFs({ ...fs, judul: e.target.value })} />
          <label className="isian"><span>Predikat / prestasi</span>
            <textarea rows={2} value={fs.predikat} onChange={(e) => setFs({ ...fs, predikat: e.target.value })}
              placeholder={fs.jenis === "teladan" ? "contoh: Murid Teladan Semester 1 Tahun Pelajaran 2026/2027" : "contoh: Juara 1 Lomba Pidato Tingkat Kecamatan"} /></label>
          <label className="isian"><span>Kalimat tambahan (boleh kosong)</span>
            <textarea rows={2} value={fs.keterangan} onChange={(e) => setFs({ ...fs, keterangan: e.target.value })}
              placeholder="contoh: Semoga menjadi teladan dan terus berprestasi." /></label>
          <div className="kisi-isian dua">
            <Isian label="Tempat" value={fs.tempat} onChange={(e) => setFs({ ...fs, tempat: e.target.value })} />
            <Isian label="Tanggal" type="date" value={fs.tanggal} onChange={(e) => setFs({ ...fs, tanggal: e.target.value })} />
          </div>
          {!sekolah.data?.kepala_nama && <Pesan jenis="peringatan">Nama kepala sekolah belum diisi di Profil sekolah; tanda tangan akan kosong.</Pesan>}
        </Lembar>
      )}

      {batal && (
        <Lembar judul="Batalkan sertifikat" tutup={() => setBatal(null)}
          kaki={<>
            <button className="tombol kedua" onClick={() => setBatal(null)}><ArrowLeft size={18} /> Kembali</button>
            <button className="tombol bahaya" onClick={batalkan}><Ban size={18} /> Batalkan sertifikat</button>
          </>}>
          <p>Sertifikat <strong>{batal.s.nomor}</strong> akan ditandai dibatalkan. Nomornya tidak dipakai ulang.</p>
          <label className="isian"><span>Alasan</span>
            <textarea rows={2} value={batal.alasan} onChange={(e) => setBatal({ ...batal, alasan: e.target.value })} placeholder="contoh: salah ketik nama lomba" /></label>
        </Lembar>
      )}
    </>
  );
}

/** Tiga murid dengan rata-rata nilai akhir tertinggi di kelas (semester aktif). */
function UsulanPeringkat({ rombel, murid, pakai }: { rombel: { id: string; nama: string }[]; murid: MuridTerlihat[]; pakai: (id: string, teks: string) => void }) {
  const { semester, tahunAjaran } = usePeriodeAktif();
  const [rid, setRid] = useState(rombel[0]?.id ?? "");
  const nilai = useNilai(rid, semester?.id);
  const urutan = useMemo(() => {
    const jumlah = new Map<string, { total: number; n: number }>();
    for (const x of nilai.data ?? []) {
      if (x.nilai == null) continue;
      const j = jumlah.get(x.siswa_id) ?? { total: 0, n: 0 };
      j.total += x.nilai;
      j.n += 1;
      jumlah.set(x.siswa_id, j);
    }
    return [...jumlah.entries()].map(([id, j]) => ({ id, rata: j.total / j.n }))
      .filter((x) => murid.some((m) => m.id === x.id)).sort((a, b) => b.rata - a.rata).slice(0, 3);
  }, [nilai.data, murid]);
  if (!rombel.length) return null;
  const nama = rombel.find((r) => r.id === rid)?.nama ?? "";
  return (
    <div className="kartu" style={{ background: "var(--latar)", gap: 8 }}>
      <strong>Usulan dari nilai rapor</strong>
      <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={rombel.map((r) => ({ nilai: r.id, label: "Kelas " + r.nama }))} />
      {nilai.isLoading ? <Memuat /> : urutan.length === 0 ? <p className="kecil-teks redup">Nilai akhir kelas ini belum diisi.</p> : urutan.map((u, i) => (
        <button key={u.id} type="button" className="tombol kedua" style={{ justifyContent: "space-between" }}
          onClick={() => pakai(u.id, `Peringkat ${i + 1} Kelas ${nama} Semester ${semester?.nomor ?? ""} Tahun Pelajaran ${tahunAjaran?.nama ?? ""}`)}>
          <span>{i + 1}. {murid.find((m) => m.id === u.id)?.nama}</span><span className="redup">{u.rata.toFixed(1)}</span>
        </button>
      ))}
    </div>
  );
}
