import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase, pesanGalat } from "../lib/supabase";
import { rapikan } from "../lib/format";
import { AGAMA, KELOMPOK, KOLOM_SISWA, type KolomSiswa } from "../lib/kolomSiswa";
import type { Siswa } from "../lib/types";
import { Isian, Lembar, Pesan, Pilihan, useToast } from "./ui";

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

  async function simpan() {
    if (!d.nama?.trim()) return kabar("Nama murid wajib diisi", "salah");
    if (d.nisn && !/^\d{10}$/.test(d.nisn.trim())) return kabar("NISN harus 10 angka", "salah");
    setProses(true);
    const { id, data_dapodik: _dd, ...isi } = rapikan(d as Record<string, unknown>) as Partial<Siswa>;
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
        <><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol utama" onClick={simpan} disabled={proses}>{proses ? "Menyimpan…" : "Simpan"}</button></>
      ) : (
        <button className="tombol kedua" onClick={tutup}>Tutup</button>
      )}
    >
      {!bolehUbah && <Pesan>Anda hanya dapat melihat data murid ini. Perubahan dilakukan wali kelas atau operator.</Pesan>}
      <div className="pilih-chip" role="tablist">
        {KELOMPOK.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={bagian === k} className={"chip" + (bagian === k ? " terpilih" : "")} onClick={() => setBagian(k)}>{k}</button>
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
