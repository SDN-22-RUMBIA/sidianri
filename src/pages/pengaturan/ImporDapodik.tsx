import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCheck, CheckCircle2, FileSpreadsheet, FileUp, RotateCcw } from "lucide-react";
import { usePeriodeAktif, useRombel, useSiswa } from "../../lib/data";
import { supabase, pesanGalat } from "../../lib/supabase";
import { bacaExcel } from "../../lib/excel";
import { KOLOM_SISWA, normalRombel, tingkatDariNama } from "../../lib/kolomSiswa";
import { cariLama, uraiBuku, type HasilUrai } from "../../lib/imporSiswa";
import type { Siswa } from "../../lib/types";
import { romawi } from "../../lib/format";
import { KepalaHalaman, Kosong, Memuat, Pesan, useToast } from "../../components/ui";

const KUNCI = ["id", ...KOLOM_SISWA.map((k) => k.kunci), "data_dapodik"] as const;

type Rencana = {
  siswa: Record<string, unknown>[];
  baru: number;
  ubah: number;
  bermasalah: number;
  keRombel: { siswa_id: string; rombel: string }[];
  catatan: Map<number, string>;
};

function potong<T>(a: T[], n: number): T[][] {
  const h: T[][] = [];
  for (let i = 0; i < a.length; i += n) h.push(a.slice(i, i + n));
  return h;
}

export default function ImporDapodik() {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const siswa = useSiswa();
  const { tahunAjaran } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string>("");
  const [urai, setUrai] = useState<HasilUrai | null>(null);
  const [membaca, setMembaca] = useState(false);
  const [aturRombel, setAturRombel] = useState(true);
  const [buatRombel, setBuatRombel] = useState(true);
  const [proses, setProses] = useState("");
  const [selesai, setSelesai] = useState<null | { baru: number; ubah: number; rombel: number }>(null);

  async function pilihFile(f?: File) {
    if (!f) return;
    setMembaca(true);
    setSelesai(null);
    try {
      const lembar = await bacaExcel(f);
      const h = uraiBuku(lembar);
      if (!h) {
        kabar("Judul kolom Nama dan NISN tidak ditemukan di file ini", "salah");
        return;
      }
      setFile(f.name);
      setUrai(h);
    } catch (e) {
      kabar("File tidak bisa dibaca: " + pesanGalat(e), "salah");
    } finally {
      setMembaca(false);
      if (ref.current) ref.current.value = "";
    }
  }

  const rencana = useMemo<Rencana | null>(() => {
    if (!urai || !siswa.data) return null;
    const lama = siswa.data;
    const dipakaiNisn = new Set<string>();
    const hasil: Rencana = { siswa: [], baru: 0, ubah: 0, bermasalah: 0, keRombel: [], catatan: new Map() };
    for (const b of urai.baris) {
      if (!b.data.nama) { hasil.bermasalah++; continue; }
      if (b.data.nisn) {
        if (dipakaiNisn.has(b.data.nisn)) { hasil.catatan.set(b.baris, "NISN ganda di file, baris dilewati"); hasil.bermasalah++; continue; }
        dipakaiNisn.add(b.data.nisn);
      }
      const ada = cariLama(b, lama);
      const gabung: Record<string, unknown> = {};
      for (const k of KUNCI) gabung[k] = ada ? (ada as unknown as Record<string, unknown>)[k] ?? null : null;
      for (const [k, v] of Object.entries(b.data)) if (v !== null && v !== undefined && v !== "") gabung[k] = v;
      gabung.id = ada?.id ?? crypto.randomUUID();
      gabung.status = gabung.status ?? "aktif";
      gabung.data_dapodik = { ...((ada?.data_dapodik as object) ?? {}), ...b.dapodik };
      hasil.siswa.push(gabung);
      if (ada) hasil.ubah++;
      else hasil.baru++;
      if (b.rombel) hasil.keRombel.push({ siswa_id: gabung.id as string, rombel: b.rombel });
    }
    return hasil;
  }, [urai, siswa.data]);

  const petaRombel = useMemo(() => new Map((rombel.data ?? []).map((r) => [normalRombel(r.nama), r])), [rombel.data]);
  const namaRombelFile = useMemo(() => [...new Set((rencana?.keRombel ?? []).map((x) => x.rombel))], [rencana]);
  const rombelBelumAda = namaRombelFile.filter((n) => !petaRombel.has(normalRombel(n)));
  const rombelBaruUnik = [...new Set(rombelBelumAda.map((n) => normalRombel(n)))];

  async function terapkan() {
    if (!rencana || !tahunAjaran) return;
    try {
      // 1. Simpan data murid
      const bagian = potong(rencana.siswa, 200);
      for (let i = 0; i < bagian.length; i++) {
        setProses(`Menyimpan murid ${Math.min((i + 1) * 200, rencana.siswa.length)} dari ${rencana.siswa.length}…`);
        const { error } = await supabase.from("siswa").upsert(bagian[i] as Partial<Siswa>[], { onConflict: "id" });
        if (error) throw error;
      }
      // 2. Rombel
      let masukRombel = 0;
      if (aturRombel && rencana.keRombel.length) {
        const peta = new Map(petaRombel);
        if (buatRombel && rombelBelumAda.length) {
          setProses("Membuat rombel baru…");
          const unik = new Map<string, { nama: string; tingkat: number; tahun_ajaran_id: string }>();
          for (const n of rombelBelumAda) {
            const kunci = normalRombel(n);
            const t = tingkatDariNama(n);
            if (!t || unik.has(kunci)) continue;
            const huruf = kunci.slice(1).toUpperCase();
            unik.set(kunci, { nama: `${romawi(t)}${huruf ? " " + huruf : ""}`, tingkat: t, tahun_ajaran_id: tahunAjaran.id });
          }
          const isi = [...unik.values()];
          if (isi.length) {
            const { data, error } = await supabase.from("rombel").insert(isi).select();
            if (error) throw error;
            (data ?? []).forEach((r) => peta.set(normalRombel(r.nama), r));
          }
        }
        const pasang = rencana.keRombel
          .map((x) => ({ siswa_id: x.siswa_id, rombel_id: peta.get(normalRombel(x.rombel))?.id }))
          .filter((x): x is { siswa_id: string; rombel_id: string } => Boolean(x.rombel_id));
        if (pasang.length) {
          setProses("Memasukkan murid ke rombel…");
          const idRombelTA = [...peta.values()].map((r) => r.id);
          // murid yang pindah rombel di tahun ajaran yang sama: lepas dari rombel lamanya
          const tujuan = new Map(pasang.map((x) => [x.siswa_id, x.rombel_id]));
          const { data: lamaAR, error: errAR } = await supabase.from("anggota_rombel").select("id, siswa_id, rombel_id").in("rombel_id", idRombelTA);
          if (errAR) throw errAR;
          const lepas = (lamaAR ?? []).filter((a) => tujuan.has(a.siswa_id) && tujuan.get(a.siswa_id) !== a.rombel_id).map((a) => a.id);
          for (const p of potong(lepas, 200)) {
            const { error } = await supabase.from("anggota_rombel").delete().in("id", p);
            if (error) throw error;
          }
          for (const p of potong(pasang, 200)) {
            const { error } = await supabase.from("anggota_rombel").upsert(p, { onConflict: "rombel_id,siswa_id", ignoreDuplicates: true });
            if (error) throw error;
          }
          masukRombel = pasang.length;
        }
      }
      qc.invalidateQueries({ queryKey: ["siswa"] });
      qc.invalidateQueries({ queryKey: ["anggota_rombel"] });
      qc.invalidateQueries({ queryKey: ["rombel"] });
      setSelesai({ baru: rencana.baru, ubah: rencana.ubah, rombel: masukRombel });
      setUrai(null);
      kabar("Impor selesai");
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses("");
    }
  }

  const bermasalah = (urai?.baris ?? [])
    .map((b) => ({ ...b, masalah: [...b.masalah, ...(rencana?.catatan.get(b.baris) ? [rencana.catatan.get(b.baris)!] : [])] }))
    .filter((b) => b.masalah.length);

  return (
    <>
      <KepalaHalaman judul="Impor data murid" sub="Dari Dapodik atau file ekspor SIDIANRI" />
      <main className="isi">
        {selesai && (
          <div className="kartu">
            <Kosong ikon={CheckCircle2} judul="Impor selesai"
              ket={`${selesai.baru} murid baru, ${selesai.ubah} murid diperbarui, ${selesai.rombel} murid ditempatkan di rombel.`} />
          </div>
        )}

        {!urai && (
          <div className="kartu">
            <h2>Langkah</h2>
            <ol style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 6 }}>
              <li>Di Dapodik, buka menu <strong>Peserta Didik</strong>, lalu unduh daftar peserta didik ke Excel.</li>
              <li>Tekan tombol di bawah dan pilih file tersebut. Data murid tidak lewat chat atau email.</li>
              <li>Periksa pratinjau, lalu tekan <strong>Terapkan</strong>.</li>
            </ol>
            <Pesan>Murid yang sudah ada dicocokkan lewat NISN, jadi impor ulang tidak membuat data ganda. Sel kosong di file tidak menghapus data di aplikasi. Kolom rekening bank tidak disimpan.</Pesan>
            <button className="tombol utama" onClick={() => ref.current?.click()} disabled={membaca}>
              <FileUp size={20} /> {membaca ? "Membaca file…" : "Pilih file Excel"}
            </button>
            <input ref={ref} type="file" accept=".xlsx,.csv" hidden onChange={(e) => pilihFile(e.target.files?.[0])} />
          </div>
        )}

        {urai && (siswa.isLoading || !rencana) && <Memuat teks="Mencocokkan dengan data yang ada…" />}

        {urai && rencana && (
          <>
            <div className="kartu">
              <div className="kartu-judul">
                <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><FileSpreadsheet color="var(--hijau)" /> {file}</h2>
                <span className="lencana biru">{urai.sumber === "dapodik" ? "Format Dapodik" : urai.sumber === "sidianri" ? "Ekspor SIDIANRI" : "Format umum"}</span>
              </div>
              <div className="ubin-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
                <div className="ubin" style={{ cursor: "default" }}><span style={{ fontSize: 30, color: "var(--hijau)" }}>{rencana.baru}</span>Murid baru</div>
                <div className="ubin" style={{ cursor: "default" }}><span style={{ fontSize: 30, color: "var(--biru)" }}>{rencana.ubah}</span>Diperbarui</div>
                <div className="ubin" style={{ cursor: "default" }}><span style={{ fontSize: 30, color: bermasalah.length ? "var(--oranye)" : "var(--teks-2)" }}>{bermasalah.length}</span>Perlu dicek</div>
              </div>
              <p className="kecil-teks redup">Kolom dikenali: {urai.kolomDikenal.join(", ")}.</p>
              {urai.kolomLain.length > 0 && <p className="kecil-teks redup">{urai.kolomLain.length} kolom Dapodik lain ikut disimpan sebagai data tambahan.</p>}
            </div>

            {namaRombelFile.length > 0 && (
              <div className="kartu">
                <h2>Rombel tahun {tahunAjaran?.nama}</h2>
                <label className="saklar"><input type="checkbox" checked={aturRombel} onChange={(e) => setAturRombel(e.target.checked)} />Tempatkan murid di rombel sesuai kolom Rombel</label>
                {aturRombel && rombelBelumAda.length > 0 && (
                  <>
                    <Pesan jenis="peringatan">Ada {rombelBaruUnik.length} rombel yang belum ada di aplikasi: {rombelBelumAda.join(", ")}.</Pesan>
                    <label className="saklar"><input type="checkbox" checked={buatRombel} onChange={(e) => setBuatRombel(e.target.checked)} />Buat rombel tersebut otomatis</label>
                  </>
                )}
              </div>
            )}

            {bermasalah.length > 0 && (
              <div className="kartu">
                <h2>Perlu dicek</h2>
                <div className="bungkus-tabel">
                  <table className="tabel">
                    <thead><tr><th>Baris</th><th>Nama</th><th>Keterangan</th></tr></thead>
                    <tbody>
                      {bermasalah.slice(0, 100).map((b) => (
                        <tr key={b.baris} className="salah"><td>{b.baris}</td><td>{b.data.nama ?? "–"}</td><td>{b.masalah.join("; ")}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="kartu">
              <h2>Pratinjau</h2>
              <div className="bungkus-tabel" style={{ maxHeight: 420 }}>
                <table className="tabel">
                  <thead><tr><th>Nama</th><th>NISN</th><th>L/P</th><th>Tgl lahir</th><th>Rombel</th><th>Ayah</th><th>Ibu</th></tr></thead>
                  <tbody>
                    {urai.baris.slice(0, 300).map((b) => (
                      <tr key={b.baris}>
                        <td>{b.data.nama}</td><td>{b.data.nisn ?? "–"}</td><td>{b.data.jk ?? "–"}</td><td>{b.data.tanggal_lahir ?? "–"}</td>
                        <td>{b.rombel ?? "–"}</td><td>{b.data.nama_ayah ?? "–"}</td><td>{b.data.nama_ibu ?? "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {proses && <Pesan>{proses}</Pesan>}
            <div className="baris-tombol">
              <button className="tombol kedua" onClick={() => setUrai(null)} disabled={Boolean(proses)}><RotateCcw size={20} /> Pilih file lain</button>
              <button className="tombol utama" onClick={terapkan} disabled={Boolean(proses) || rencana.siswa.length === 0}>
                <CheckCheck size={18} /> Terapkan ({rencana.siswa.length} murid)
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
