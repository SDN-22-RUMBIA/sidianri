import { Link } from "react-router-dom";
import { useRef, useState } from "react";
import { BookUser, Camera, LogOut as Keluar, NotebookPen, Save, X } from "lucide-react";
import { hariIni } from "../lib/tanggal";
import { perkecilGambar, unggahDrive, useGambar } from "../lib/gambar";
import { useQueryClient } from "@tanstack/react-query";
import { supabase, pesanGalat } from "../lib/supabase";
import { rapikan } from "../lib/format";
import { AGAMA, KELOMPOK, KOLOM_SISWA, type KolomSiswa } from "../lib/kolomSiswa";
import type { Siswa } from "../lib/types";
import { IkonLabel, Isian, Lembar, Pesan, Pilihan, useToast } from "./ui";

const KOSONG: Partial<Siswa> = { nama: "", status: "aktif", jk: null };

function IsianKolom({ k, nilai, ubah, kunci }: { k: KolomSiswa; nilai: unknown; ubah: (v: unknown) => void; kunci: boolean }) {
  const v = (nilai ?? "") as string;
  if (k.tipe === "jk")
    return <Pilihan label="Jenis kelamin" nilai={v} ubah={(x) => ubah(x || null)} kosong="—" pilihan={[{ nilai: "L", label: "Laki-laki" }, { nilai: "P", label: "Perempuan" }]} />;
  if (k.tipe === "agama")
    return <Pilihan label="Agama" nilai={v} ubah={(x) => ubah(x || null)} kosong="—" pilihan={AGAMA.map((a) => ({ nilai: a, label: a }))} />;
  if (k.tipe === "status")
    return <Pilihan label="Status" nilai={v} ubah={ubah} pilihan={["aktif", "lulus", "pindah", "keluar"].map((a) => ({ nilai: a, label: a[0].toUpperCase() + a.slice(1) }))} />;
  return (
    <Isian
      label={k.label}
      type={k.tipe === "tanggal" ? "date" : k.tipe === "angka" ? "number" : "text"}
      inputMode={["nisn", "nik", "nis", "hp", "telp_ortu", "telp_wali", "rt", "rw", "kode_pos"].includes(k.kunci) ? "numeric" : undefined}
      value={v}
      readOnly={kunci}
      onChange={(e) => ubah(k.tipe === "angka" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value)}
      bantuan={k.kunci === "nisn" ? "10 angka, sesuai Dapodik" : undefined}
    />
  );
}

function FotoMurid({ siswa, boleh }: { siswa: Siswa; boleh: boolean }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(siswa.foto_path);
  const [proses, setProses] = useState(false);
  const url = useGambar(path);
  async function pilih(f?: File) {
    if (!f) return;
    setProses(true);
    try {
      setPath(await unggahDrive(await perkecilGambar(f, 900), "foto_murid", siswa.id));
      qc.invalidateQueries({ queryKey: ["siswa"] });
      kabar("Foto tersimpan di Google Drive sekolah");
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
      if (ref.current) ref.current.value = "";
    }
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 72, height: 96, borderRadius: 12, background: "var(--kartu)", border: "2px dashed var(--garis)", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        {url ? <img src={url} alt={`Foto ${siswa.nama}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Camera color="var(--teks-2)" />}
      </div>
      {boleh && (
        <div>
          <button type="button" className="tombol kedua kecil" onClick={() => ref.current?.click()} disabled={proses}>
            <Camera size={18} /> {proses ? "Mengunggah…" : url ? "Ganti foto" : "Ambil/pilih foto"}
          </button>
        </div>
      )}
      <input ref={ref} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pilih(e.target.files?.[0])} />
    </div>
  );
}

const BUKAN_KOLOM = new Set(["no_absen", "rombel", "rombel_id", "dibuat_pada", "diubah_pada", "kelas", "anggota"]);

/**
 * Formulir data induk murid. Bila `rombelId` diberi, murid baru langsung masuk rombel itu.
 * `bolehUbah` false = hanya lihat.
 */
export function MuridForm({ siswa, rombelId, bolehUbah, tutup }: { siswa?: Siswa; rombelId?: string; bolehUbah: boolean; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [d, setD] = useState<Partial<Siswa>>(siswa ?? KOSONG);
  const [bagian, setBagian] = useState<(typeof KELOMPOK)[number]>("Identitas");
  const [proses, setProses] = useState(false);
  const [pindahan, setPindahan] = useState({ aktif: false, sekolah: "", nomor: "" });
  const [keluar, setKeluar] = useState<null | { jenis: "pindah" | "keluar"; tanggal: string; sekolah: string; alasan: string; nomor: string }>(null);

  async function simpanKeluar() {
    if (!siswa || !keluar) return;
    if (keluar.jenis === "pindah" && !keluar.sekolah.trim()) return kabar("Isi sekolah tujuan", "salah");
    setProses(true);
    try {
      const m = await supabase.from("mutasi").insert({
        siswa_id: siswa.id, rombel_id: rombelId ?? null, jenis: keluar.jenis, tanggal: keluar.tanggal,
        sekolah_lain: keluar.sekolah.trim() || null, alasan: keluar.alasan.trim() || null, nomor_surat: keluar.nomor.trim() || null,
      });
      if (m.error) throw m.error;
      const u = await supabase.from("siswa").update({ status: keluar.jenis }).eq("id", siswa.id);
      if (u.error) throw u.error;
      qc.invalidateQueries({ queryKey: ["siswa"] });
      qc.invalidateQueries({ queryKey: ["mutasi"] });
      kabar(`${siswa.nama} dicatat ${keluar.jenis === "pindah" ? "pindah sekolah" : "keluar"}. Riwayatnya tetap tersimpan.`);
      tutup();
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  async function simpan() {
    if (!d.nama?.trim()) return kabar("Nama murid wajib diisi", "salah");
    if (d.nisn && !/^\d{10}$/.test(d.nisn.trim())) return kabar("NISN harus 10 angka", "salah");
    setProses(true);
    // buang kolom yang bukan milik tabel siswa (mis. no_absen/rombel dari daftar kelas, kolom waktu otomatis)
    const { id, data_dapodik: _dd, ...semua } = rapikan(d as Record<string, unknown>) as Partial<Siswa> & Record<string, unknown>;
    const isi = Object.fromEntries(Object.entries(semua).filter(([k]) => !BUKAN_KOLOM.has(k))) as Partial<Siswa>;
    try {
      if (id) {
        const { error } = await supabase.from("siswa").update(isi).eq("id", id);
        if (error) throw error;
      } else {
        const idBaru = crypto.randomUUID();
        const { error } = await supabase.from("siswa").insert({ ...isi, id: idBaru });
        if (error) throw error;
        if (rombelId) {
          const r = await supabase.from("anggota_rombel").insert({ rombel_id: rombelId, siswa_id: idBaru });
          if (r.error) throw r.error;
        }
        if (pindahan.aktif) {
          const m = await supabase.from("mutasi").insert({
            siswa_id: idBaru, rombel_id: rombelId ?? null, jenis: "masuk", tanggal: (isi.tanggal_masuk as string) || hariIni(),
            sekolah_lain: pindahan.sekolah.trim() || null, nomor_surat: pindahan.nomor.trim() || null,
          });
          if (m.error) throw m.error;
        }
      }
      qc.invalidateQueries({ queryKey: ["siswa"] });
      qc.invalidateQueries({ queryKey: ["anggota_rombel"] });
      kabar(id ? "Data murid tersimpan" : "Murid ditambahkan");
      tutup();
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  return (
    <Lembar
      judul={siswa ? siswa.nama : "Murid baru"}
      tutup={tutup}
      kaki={bolehUbah ? (
        <><button className="tombol kedua" onClick={tutup}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan} disabled={proses}><Save size={18} /> {proses ? "Menyimpan…" : "Simpan"}</button></>
      ) : (
        <button className="tombol kedua" onClick={tutup}><X size={18} /> Tutup</button>
      )}
    >
      {siswa && <FotoMurid siswa={siswa} boleh={bolehUbah} />}
      {siswa && (
        <Link to={`/buku-induk/${siswa.id}`} className="tombol kedua kecil" style={{ alignSelf: "flex-start" }}>
          <BookUser size={18} /> Buku induk dan riwayat
        </Link>
      )}
      {siswa && bolehUbah && siswa.status === "aktif" && !keluar && (
        <button type="button" className="tombol bahaya kecil" style={{ alignSelf: "flex-start" }}
          onClick={() => setKeluar({ jenis: "pindah", tanggal: hariIni(), sekolah: "", alasan: "", nomor: "" })}>
          <Keluar size={18} /> Pindah atau keluar
        </button>
      )}
      {keluar && (
        <div className="kartu" style={{ border: "2px solid #f2c6c6", gap: 10 }}>
          <h2>Mutasi keluar</h2>
          <div className="pilih-chip">
            {(["pindah", "keluar"] as const).map((j) => (
              <button key={j} type="button" className={"chip" + (keluar.jenis === j ? " terpilih" : "")} onClick={() => setKeluar({ ...keluar, jenis: j })}>
                {j === "pindah" ? "Pindah sekolah" : "Keluar / mengundurkan diri"}
              </button>
            ))}
          </div>
          <div className="kisi-isian dua">
            <Isian label="Tanggal efektif" type="date" value={keluar.tanggal} onChange={(e) => setKeluar({ ...keluar, tanggal: e.target.value })} />
            <Isian label={keluar.jenis === "pindah" ? "Sekolah tujuan" : "Sekolah tujuan (bila ada)"} value={keluar.sekolah} onChange={(e) => setKeluar({ ...keluar, sekolah: e.target.value })} />
            <Isian label="Alasan" value={keluar.alasan} onChange={(e) => setKeluar({ ...keluar, alasan: e.target.value })} placeholder="contoh: ikut orang tua pindah tugas" />
            <Isian label="Nomor surat (bila ada)" value={keluar.nomor} onChange={(e) => setKeluar({ ...keluar, nomor: e.target.value })} />
          </div>
          <Pesan>Murid tidak lagi muncul di daftar kelas aktif, tetapi seluruh riwayat nilai dan rapornya tetap tersimpan.</Pesan>
          <div className="baris-tombol">
            <button type="button" className="tombol kedua" onClick={() => setKeluar(null)}><X size={18} /> Batal</button>
            <button type="button" className="tombol hapus" onClick={simpanKeluar} disabled={proses}><NotebookPen size={18} /> Catat mutasi</button>
          </div>
        </div>
      )}
      {!siswa && bolehUbah && (
        <div className="kartu" style={{ gap: 8 }}>
          <label className="saklar"><input type="checkbox" checked={pindahan.aktif} onChange={(e) => setPindahan({ ...pindahan, aktif: e.target.checked })} />Murid pindahan dari sekolah lain</label>
          {pindahan.aktif && (
            <div className="kisi-isian dua">
              <Isian label="Sekolah asal" value={pindahan.sekolah} onChange={(e) => setPindahan({ ...pindahan, sekolah: e.target.value })} />
              <Isian label="Nomor surat pindah dari sekolah asal" value={pindahan.nomor} onChange={(e) => setPindahan({ ...pindahan, nomor: e.target.value })} />
            </div>
          )}
          {pindahan.aktif && <small className="redup">Tanggal masuk diisi di bagian Sekolah.</small>}
        </div>
      )}
      {!bolehUbah && <Pesan>Anda hanya dapat melihat data murid ini. Perubahan dilakukan wali kelas atau operator.</Pesan>}
      <div className="pilih-chip" role="tablist">
        {KELOMPOK.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={bagian === k} className={"chip" + (bagian === k ? " terpilih" : "")} onClick={() => setBagian(k)}><IkonLabel teks={k} />{k}</button>
        ))}
      </div>
      <fieldset disabled={!bolehUbah} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="kisi-isian dua">
          {KOLOM_SISWA.filter((k) => k.kelompok === bagian).map((k) => (
            <IsianKolom key={k.kunci} k={k} nilai={d[k.kunci]} kunci={!bolehUbah} ubah={(v) => setD({ ...d, [k.kunci]: v })} />
          ))}
        </div>
      </fieldset>
    </Lembar>
  );
}
