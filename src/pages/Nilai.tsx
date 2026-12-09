import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, PencilLine, Sparkles } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useNilai } from "../lib/data";
import { useIsiKelas, useKelasSaya, type MapelKelas, type MuridKelas } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { simpanAtauAntre } from "../lib/antrean";
import { bacaExcel, keTeks, normalJudul, unduhExcel } from "../lib/excel";
import type { NilaiAkhir } from "../lib/types";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

function panggilan(s: MuridKelas) {
  const p = s.nama_panggilan?.trim();
  if (p) return p;
  const k = s.nama.trim().split(/\s+/);
  const lewati = ["muh", "muh.", "muhammad", "moh", "moh.", "andi", "a.", "nur", "st", "st.", "sitti", "siti"];
  const kata = k.find((x) => !lewati.includes(x.toLowerCase())) ?? k[0];
  return kata.charAt(0).toUpperCase() + kata.slice(1).toLowerCase();
}

/** Kalimat capaian sesuai pola blueprint. */
export function susunCapaian(s: MuridKelas, nilai: number | null, kktp: number, kuat: string, perlu: string) {
  const n = nilai ?? 0;
  const tingkat = n >= 90 ? "sangat baik" : n >= kktp ? "baik" : "cukup";
  const bagian = [`Ananda ${panggilan(s)} menunjukkan penguasaan yang ${tingkat} dalam ${kuat.trim()}.`];
  if (perlu.trim()) bagian.push(`Perlu ${n < kktp ? "bimbingan" : "peningkatan"} dalam ${perlu.trim()}.`);
  return bagian.join(" ");
}

function BarisNilai({
  s, n, kktp, boleh, simpan,
}: { s: MuridKelas; n?: NilaiAkhir; kktp: number; boleh: boolean; simpan: (ubah: { nilai?: number | null; capaian?: string | null }) => Promise<void> }) {
  const [nilai, setNilai] = useState<string>(n?.nilai?.toString() ?? "");
  const [capaian, setCapaian] = useState(n?.capaian ?? "");
  const [status, setStatus] = useState<"" | "simpan" | "ok" | "gagal">("");
  useEffect(() => { setNilai(n?.nilai?.toString() ?? ""); setCapaian(n?.capaian ?? ""); }, [n?.nilai, n?.capaian]);

  async function kirim(ubah: { nilai?: number | null; capaian?: string | null }) {
    setStatus("simpan");
    try {
      await simpan(ubah);
      setStatus("ok");
    } catch {
      setStatus("gagal");
    }
  }
  const angka = nilai === "" ? null : Number(nilai);
  const salah = angka !== null && (isNaN(angka) || angka < 0 || angka > 100);
  const bawah = angka !== null && !salah && angka < kktp;

  return (
    <div className="kartu" style={{ gap: 8, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className={"inisial" + (s.jk === "P" ? " p" : "")}>{s.no_absen ?? "–"}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="tebal" style={{ fontSize: 17 }}>{s.nama}</div>
          <div className="kecil-teks redup">
            {status === "simpan" ? "Menyimpan…" : status === "ok" ? "Tersimpan" : status === "gagal" ? "Gagal tersimpan, coba lagi" : bawah ? `Di bawah KKTP ${kktp}` : ""}
          </div>
        </div>
        <input
          aria-label={`Nilai akhir ${s.nama}`} inputMode="numeric" value={nilai} disabled={!boleh}
          onChange={(e) => setNilai(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
          onBlur={() => { if (!salah && angka !== (n?.nilai ?? null)) kirim({ nilai: angka }); }}
          style={{
            width: 84, minHeight: 56, fontSize: 24, fontWeight: 800, textAlign: "center", borderRadius: 14,
            border: `2px solid ${salah ? "var(--merah)" : bawah ? "var(--oranye)" : "var(--garis)"}`, background: "#fff",
          }}
        />
      </div>
      <textarea
        aria-label={`Capaian kompetensi ${s.nama}`} value={capaian} disabled={!boleh} rows={3}
        placeholder="Capaian kompetensi (deskripsi rapor)"
        onChange={(e) => setCapaian(e.target.value)}
        onBlur={() => { if (capaian !== (n?.capaian ?? "")) kirim({ capaian: capaian.trim() || null }); }}
        style={{ width: "100%", minHeight: 80, padding: 12, borderRadius: 12, border: "2px solid var(--garis)", fontSize: 16, resize: "vertical", fontFamily: "inherit" }}
      />
    </div>
  );
}

export default function Nilai() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const { daftar, semester, tahunAjaran, memuat, isWali, mapelDiampu } = useKelasSaya();
  const [rid, setRid] = useState("");
  const [mid, setMid] = useState("");
  const [bantu, setBantu] = useState(false);
  const [kuat, setKuat] = useState("");
  const [perlu, setPerlu] = useState("");
  const [timpa, setTimpa] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (!rid && daftar.length) setRid(daftar[0].id); }, [daftar, rid]);
  const r = daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const nilai = useNilai(rid, semester?.id);

  const mapelBoleh = useMemo<MapelKelas[]>(() => {
    if (!r) return [];
    if (isAdmin || isWali(r)) return isi.mapel;
    const milik = mapelDiampu(r.id);
    return isi.mapel.filter((m) => milik.includes(m.id));
  }, [r, isi.mapel, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps
  const mapelLihat = isi.mapel;
  useEffect(() => { if (mapelLihat.length && !mapelLihat.some((m) => m.id === mid)) setMid((mapelBoleh[0] ?? mapelLihat[0]).id); }, [mapelLihat, mapelBoleh, mid]);
  const m = mapelLihat.find((x) => x.id === mid);
  const boleh = Boolean(m && mapelBoleh.some((x) => x.id === m.id));
  const nilaiMapel = (nilai.data ?? []).filter((n) => n.mapel_id === mid);
  const terisi = isi.murid.filter((s) => nilaiMapel.find((n) => n.siswa_id === s.id && n.nilai !== null)).length;

  async function simpan(siswaId: string, ubah: { nilai?: number | null; capaian?: string | null }) {
    const ada = nilaiMapel.find((n) => n.siswa_id === siswaId);
    try {
      const hasil = await simpanAtauAntre("nilai_akhir",
        [{ siswa_id: siswaId, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: ada?.nilai ?? null, capaian: ada?.capaian ?? null, ...ubah }],
        "siswa_id,mapel_id,semester_id", "Nilai");
      if (hasil === "antre") kabar("Tanpa sinyal: nilai disimpan di HP dan dikirim nanti", "info");
      else qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    } catch (error) {
      kabar(pesanGalat(error), "salah");
      throw error;
    }
  }

  async function susunSemua() {
    if (!m || !kuat.trim()) return kabar("Isi dulu materi yang sudah dikuasai", "salah");
    const isiBaru = isi.murid
      .map((s) => ({ s, n: nilaiMapel.find((x) => x.siswa_id === s.id) }))
      .filter(({ n }) => n?.nilai !== null && n?.nilai !== undefined && (timpa || !n.capaian))
      .map(({ s, n }) => ({
        siswa_id: s.id, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: n!.nilai,
        capaian: susunCapaian(s, n!.nilai, m.kktpEfektif, kuat, perlu),
      }));
    if (!isiBaru.length) return kabar("Tidak ada murid yang perlu diisi. Isi nilai akhir dulu.", "info");
    const { error } = await supabase.from("nilai_akhir").upsert(isiBaru, { onConflict: "siswa_id,mapel_id,semester_id" });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
    setBantu(false);
    kabar(`Deskripsi ${isiBaru.length} murid tersusun. Silakan baca dan sunting bila perlu.`);
  }

  async function unduh() {
    if (!m || !r) return;
    await unduhExcel(`Nilai ${m.singkatan ?? m.nama} kelas ${r.nama}`, [{
      nama: "Nilai",
      kolom: [
        { judul: "ID SIDIANRI", kunci: "id", sembunyi: true, lebar: 38 },
        { judul: "No", kunci: "no", lebar: 6 }, { judul: "Nama murid", kunci: "nama", lebar: 32 },
        { judul: "Nilai akhir", kunci: "nilai", lebar: 12 }, { judul: "Capaian kompetensi", kunci: "capaian", lebar: 90 },
      ],
      data: isi.murid.map((s) => {
        const n = nilaiMapel.find((x) => x.siswa_id === s.id);
        return { id: s.id, no: s.no_absen ?? "", nama: s.nama, nilai: n?.nilai ?? "", capaian: n?.capaian ?? "" };
      }),
    }], [
      `Mapel: ${m.nama} · Kelas ${r.nama} · Semester ${semester?.nomor} ${tahunAjaran?.nama}. KKTP ${m.kktpEfektif}.`,
      "Isi kolom Nilai akhir (0–100) dan Capaian kompetensi, lalu unggah kembali lewat tombol Unggah Excel di layar Nilai.",
      "Jangan mengubah kolom tersembunyi ID SIDIANRI. Sel kosong tidak menghapus nilai yang sudah ada.",
    ]);
  }

  async function unggah(f?: File) {
    if (!f || !m) return;
    try {
      const [l] = await bacaExcel(f);
      const iJudul = l.baris.findIndex((b) => b.some((c) => normalJudul(c) === "nilai akhir"));
      if (iJudul < 0) throw new Error("Kolom Nilai akhir tidak ditemukan. Pakai file dari tombol Unduh Excel.");
      const j = l.baris[iJudul].map(normalJudul);
      const kId = j.indexOf("id sidianri"), kNama = j.indexOf("nama murid"), kNilai = j.indexOf("nilai akhir"), kCap = j.indexOf("capaian kompetensi");
      const isiBaru = [];
      let lewat = 0;
      for (const b of l.baris.slice(iJudul + 1)) {
        const s = isi.murid.find((x) => x.id === keTeks(b[kId])) ?? isi.murid.find((x) => x.nama.toLowerCase() === String(b[kNama] ?? "").trim().toLowerCase());
        if (!s) { if (b.some((c) => c !== null)) lewat++; continue; }
        const ada = nilaiMapel.find((x) => x.siswa_id === s.id);
        const t = keTeks(b[kNilai]);
        const angka = t === null ? ada?.nilai ?? null : Math.round(Number(t.replace(",", ".")));
        if (angka !== null && (isNaN(angka) || angka < 0 || angka > 100)) { lewat++; continue; }
        isiBaru.push({ siswa_id: s.id, rombel_id: rid, mapel_id: mid, semester_id: semester!.id, nilai: angka, capaian: keTeks(b[kCap]) ?? ada?.capaian ?? null });
      }
      if (!isiBaru.length) throw new Error("Tidak ada baris yang cocok dengan murid kelas ini");
      const { error } = await supabase.from("nilai_akhir").upsert(isiBaru, { onConflict: "siswa_id,mapel_id,semester_id" });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["nilai_akhir", rid, semester?.id] });
      kabar(`${isiBaru.length} nilai masuk${lewat ? `, ${lewat} baris dilewati` : ""}`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (memuat) return <><KepalaHalaman judul="Nilai" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul="Nilai rapor" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} />
      <main className="isi">
        {daftar.length === 0 ? (
          <div className="kartu"><Kosong ikon={PencilLine} judul="Belum ada kelas" ket="Anda belum ditugaskan sebagai wali kelas atau guru mapel." /></div>
        ) : (
          <>
            <div className="kisi-isian dua">
              <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />
              <Pilihan label="Mata pelajaran" nilai={mid} ubah={setMid}
                pilihan={mapelLihat.map((x) => ({ nilai: x.id, label: x.nama + (mapelBoleh.some((y) => y.id === x.id) ? "" : " (lihat saja)") }))} />
            </div>
            {m && (
              <div className="kartu" style={{ gap: 8 }}>
                <div className="kartu-judul">
                  <h2>{m.nama}</h2>
                  <span className={"lencana " + (terisi === isi.murid.length && terisi ? "hijau" : "oranye")}>{terisi} / {isi.murid.length} terisi</span>
                </div>
                <div className="progres"><div style={{ width: `${isi.murid.length ? (terisi / isi.murid.length) * 100 : 0}%` }} /></div>
                <p className="kecil-teks redup">KKTP {m.kktpEfektif}. Nilai dan deskripsi tersimpan otomatis setiap selesai mengetik.</p>
                {boleh && (
                  <div className="baris-tombol">
                    <button className="tombol kedua kecil" onClick={() => setBantu(true)}><Sparkles size={18} /> Bantu susun deskripsi</button>
                    <button className="tombol kedua kecil" onClick={unduh}><Download size={18} /> Unduh Excel</button>
                    <button className="tombol kedua kecil" onClick={() => fileRef.current?.click()}><FileUp size={18} /> Unggah Excel</button>
                    <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => unggah(e.target.files?.[0])} />
                  </div>
                )}
              </div>
            )}
            {!boleh && m && <Pesan>Mapel ini diampu guru lain. Anda hanya dapat melihat nilainya.</Pesan>}
            {isi.memuat || nilai.isLoading ? <Memuat /> : isi.murid.length === 0 ? (
              <Kosong ikon={PencilLine} judul="Kelas ini belum punya murid" />
            ) : (
              <div className="daftar-menu">
                {isi.murid.map((s) => (
                  <BarisNilai key={s.id + mid} s={s} n={nilaiMapel.find((x) => x.siswa_id === s.id)} kktp={m?.kktpEfektif ?? 70} boleh={boleh}
                    simpan={(u) => simpan(s.id, u)} />
                ))}
              </div>
            )}
          </>
        )}
      </main>
      {bantu && m && (
        <Lembar judul="Bantu susun deskripsi" tutup={() => setBantu(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBantu(false)}>Batal</button><button className="tombol utama" onClick={susunSemua}>Susun deskripsi</button></>}>
          <Pesan>Kalimat disusun dari nilai akhir: 90 ke atas "sangat baik", di atas KKTP "baik", di bawah KKTP "cukup" dan "perlu bimbingan". Setelah itu deskripsi tiap murid tetap bisa disunting.</Pesan>
          <Isian label="Materi/TP yang sudah dikuasai" value={kuat} onChange={(e) => setKuat(e.target.value)} placeholder="mis. operasi hitung pecahan dan membaca diagram" />
          <Isian label="Materi/TP yang perlu ditingkatkan" value={perlu} onChange={(e) => setPerlu(e.target.value)} placeholder="mis. menyelesaikan soal cerita perbandingan" bantuan="Boleh dikosongkan" />
          <label className="saklar"><input type="checkbox" checked={timpa} onChange={(e) => setTimpa(e.target.checked)} />Timpa deskripsi yang sudah ada</label>
          {isi.murid[0] && <Pesan jenis="berhasil">Contoh: {susunCapaian(isi.murid[0], 85, m.kktpEfektif, kuat || "…", perlu)}</Pesan>}
        </Lembar>
      )}
    </>
  );
}
