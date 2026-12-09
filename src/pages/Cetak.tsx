import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { useEkskul, useNilai, useNilaiEkskul, useRaporKelas, useSekolah } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { Grafik, HasilBelajar, Identitas, Leger, Sampul, type KonteksRapor } from "../cetak/DokumenRapor";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan } from "../components/ui";
import "../cetak/cetak.css";

type Bagian = "sampul" | "identitas" | "hasil" | "grafik";
const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;

export default function Cetak() {
  const [cari] = useSearchParams();
  const sekolah = useSekolah();
  const { daftar, semester, tahunAjaran, memuat } = useKelasSaya();
  const [rid, setRid] = useState(cari.get("kelas") ?? "");
  const [jenis, setJenis] = useState<"rapor" | "leger">("rapor");
  const [kertas, setKertas] = useState<"F4" | "A4">("F4");
  const [bagian, setBagian] = useState<Bagian[]>(["sampul", "identitas", "hasil", "grafik"]);
  const [muridId, setMuridId] = useState("semua");
  const [kop, setKop] = useState(false);
  const [tempat, setTempat] = useState("");
  const [tanggal, setTanggal] = useState("");
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => { if (!rid && daftar.length) setRid(daftar[0].id); }, [daftar, rid]);
  useEffect(() => {
    if (sekolah.data) {
      setKertas(sekolah.data.kertas);
      setTempat((t) => t || sekolah.data!.kabupaten || "");
    }
  }, [sekolah.data]);
  useEffect(() => { if (semester?.tanggal_rapor && !tanggal) setTanggal(semester.tanggal_rapor); }, [semester, tanggal]);

  const r = daftar.find((x) => x.id === rid);
  const isi = useIsiKelas(r);
  const nilai = useNilai(rid, semester?.id);
  const rapor = useRaporKelas(rid, semester?.id);
  const ekskul = useEkskul();
  const nilaiEkskul = useNilaiEkskul(rid, semester?.id);

  const lebar = jenis === "leger" ? UKURAN[kertas][1] : UKURAN[kertas][0];
  const margin = sekolah.data?.margin_mm ?? 20;

  useLayoutEffect(() => {
    const hitung = () => {
      const w = wadah.current?.clientWidth ?? 800;
      setZoom(Math.min(1, (w - 32) / ((lebar / 25.4) * 96)));
    };
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [lebar]);

  // ukuran kertas untuk printer
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `@page { size: ${UKURAN[kertas][0]}mm ${UKURAN[kertas][1]}mm; margin: ${margin}mm; }
      @page lanskap { size: ${UKURAN[kertas][1]}mm ${UKURAN[kertas][0]}mm; margin: ${Math.min(margin, 12)}mm; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kertas, margin]);

  const k = useMemo<KonteksRapor | null>(() => {
    if (!sekolah.data || !r || !semester || !tahunAjaran) return null;
    return {
      sekolah: sekolah.data, rombel: r, semester, tahunAjaran, mapel: isi.mapel, nilai: nilai.data ?? [], rapor: rapor.data ?? [],
      ekskul: ekskul.data ?? [], nilaiEkskul: nilaiEkskul.data ?? [], semuaMurid: isi.murid,
      wali: isi.wali ? { nama: isi.wali.nama, nip: isi.wali.nip } : null, tempat, tanggal: tanggal || null, denganKop: kop,
    };
  }, [sekolah.data, r, semester, tahunAjaran, isi.mapel, isi.murid, isi.wali, nilai.data, rapor.data, ekskul.data, nilaiEkskul.data, tempat, tanggal, kop]);

  const murid = muridId === "semua" ? isi.murid : isi.murid.filter((s) => s.id === muridId);
  const varHalaman = {
    ["--lebar" as string]: `${UKURAN[kertas][0]}mm`,
    ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`,
    ["--margin" as string]: `${margin}mm`,
    ["--margin-l" as string]: `${Math.min(margin, 12)}mm`,
  };
  const ubahBagian = (b: Bagian) => setBagian((x) => (x.includes(b) ? x.filter((y) => y !== b) : [...x, b]));
  const memuatData = memuat || isi.memuat || nilai.isLoading || rapor.isLoading || !k;

  return (
    <>
      <KepalaHalaman judul="Cetak" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} kembali={false} />
      <main className="isi lebar">
        {daftar.length === 0 && !memuat ? (
          <div className="kartu"><Kosong ikon={Printer} judul="Belum ada kelas" /></div>
        ) : (
          <>
            <div className="kartu tanpa-cetak">
              <div className="kisi-isian tiga">
                <Pilihan label="Kelas" nilai={rid} ubah={(v) => { setRid(v); setMuridId("semua"); }}
                  pilihan={daftar.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />
                <Pilihan label="Dokumen" nilai={jenis} ubah={(v) => setJenis(v as "rapor" | "leger")}
                  pilihan={[{ nilai: "rapor", label: "Rapor murid" }, { nilai: "leger", label: "Leger nilai kelas (lanskap)" }]} />
                <Pilihan label="Kertas" nilai={kertas} ubah={(v) => setKertas(v as "F4" | "A4")}
                  pilihan={[{ nilai: "F4", label: "F4 (21,5 × 33 cm)" }, { nilai: "A4", label: "A4 (21 × 29,7 cm)" }]} />
                {jenis === "rapor" && (
                  <Pilihan label="Murid" nilai={muridId} ubah={setMuridId}
                    pilihan={[{ nilai: "semua", label: `Semua murid (${isi.murid.length})` }, ...isi.murid.map((s) => ({ nilai: s.id, label: `${s.no_absen ?? ""} ${s.nama}`.trim() }))]} />
                )}
                <label className="isian"><span>Tempat tanda tangan</span><input value={tempat} onChange={(e) => setTempat(e.target.value)} /></label>
                <label className="isian"><span>Tanggal rapor</span><input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></label>
              </div>
              {jenis === "rapor" && (
                <div className="isian">
                  <span>Bagian yang dicetak</span>
                  <div className="pilih-chip">
                    {([["sampul", "Sampul"], ["identitas", "Identitas murid"], ["hasil", "Laporan hasil belajar"], ["grafik", "Grafik capaian"]] as [Bagian, string][]).map(([b, l]) => (
                      <button key={b} className={"chip" + (bagian.includes(b) ? " terpilih" : "")} onClick={() => ubahBagian(b)}>{l}</button>
                    ))}
                  </div>
                </div>
              )}
              <label className="saklar"><input type="checkbox" checked={kop} onChange={(e) => setKop(e.target.checked)} />Tampilkan kop sekolah</label>
              <button className="tombol utama" onClick={() => window.print()} disabled={memuatData}><Printer size={20} /> Cetak / simpan PDF</button>
              <p className="kecil-teks redup">
                Di jendela cetak pilih printer, atau "Simpan sebagai PDF". Ukuran kertas sudah diatur {kertas}; bila printer meminta, pilih ukuran yang sama dan skala 100%.
              </p>
            </div>
            {!semester?.tanggal_rapor && <Pesan jenis="peringatan">Tanggal rapor semester belum diatur; isi kolom Tanggal rapor di atas.</Pesan>}
            <div ref={wadah}>
              {memuatData ? <Memuat teks="Menyiapkan rapor…" /> : (
                <div className="pratinjau">
                  <div className="area-cetak" style={{ zoom, ...varHalaman }}>
                    {jenis === "leger" ? <Leger k={k!} /> : murid.map((s) => (
                      <div key={s.id}>
                        {bagian.includes("sampul") && <Sampul k={k!} s={s} />}
                        {bagian.includes("identitas") && <Identitas k={k!} s={s} />}
                        {bagian.includes("hasil") && <HasilBelajar k={k!} s={s} />}
                        {bagian.includes("grafik") && <Grafik k={k!} s={s} />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}
