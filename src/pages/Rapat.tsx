// Notulen rapat dan daftar hadir: dicatat guru/kepala sekolah, dicetak dengan kop, dan diunduh Excel.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, NotebookPen, Plus, Printer, Trash2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePengguna, useSekolah } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import { unduhExcel } from "../lib/excel";
import { marginSekolah, teksMargin } from "../lib/halaman";
import { LABEL_RAPAT, type JenisRapat, type Rapat as DataRapat } from "../lib/types";
import { Kop } from "../components/Kop";
import { Halaman, TandaTangan } from "../cetak/DokumenRapor";
import { pendidikAktif } from "./KehadiranGuru";
import { Cari, Isian, KepalaHalaman, Kosong, Memuat, Pilihan, useToast } from "../components/ui";
import "../cetak/cetak.css";

const UKURAN = { F4: [215, 330], A4: [210, 297] } as const;
type Form = Partial<DataRapat>;

export default function Rapat() {
  const { profil, isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const guru = usePengguna();
  const [cari, setCari] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [cetak, setCetak] = useState<DataRapat | null>(null);
  const data = useQuery({
    queryKey: ["rapat"],
    queryFn: async () => {
      const { data, error } = await supabase.from("rapat").select("*").order("tanggal", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []) as DataRapat[];
    },
  });
  const daftarGuru = pendidikAktif(guru.data ?? []);
  const daftar = (data.data ?? []).filter((x) => !cari.trim() || [x.judul, x.agenda, x.keputusan].some((t) => t?.toLowerCase().includes(cari.trim().toLowerCase())));
  const bolehUbah = (x?: Form | null) => Boolean(x && (!x.id || isPimpinan || x.dibuat_oleh === profil?.id));

  async function simpan() {
    if (!form?.tanggal || !form.judul?.trim() || form.judul.trim().length < 3) return kabar("Isi tanggal dan judul rapat", "salah");
    const isi = {
      tanggal: form.tanggal, waktu: form.waktu?.trim() || null, tempat: form.tempat?.trim() || null, judul: form.judul.trim(), jenis: form.jenis ?? "dinas",
      pimpinan_rapat: form.pimpinan_rapat?.trim() || null, notulis: form.notulis?.trim() || null, agenda: form.agenda?.trim() || null,
      pembahasan: form.pembahasan?.trim() || null, keputusan: form.keputusan?.trim() || null, tindak_lanjut: form.tindak_lanjut?.trim() || null,
      peserta: form.peserta ?? [], peserta_lain: form.peserta_lain?.trim() || null, diubah_pada: new Date().toISOString(),
    };
    const { error } = form.id ? await supabase.from("rapat").update(isi).eq("id", form.id) : await supabase.from("rapat").insert({ ...isi, dibuat_oleh: profil?.id });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rapat"] });
    setForm(null);
    kabar("Notulen tersimpan");
  }
  async function hapus(x: DataRapat) {
    if (!(await tanya({ judul: "Hapus notulen?", isi: x.judul, ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("rapat").delete().eq("id", x.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["rapat"] });
    setForm(null);
  }
  async function unduh() {
    const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "";
    await unduhExcel(`Notulen rapat ${sekolah.data?.nama ?? ""}`, [{
      nama: "Rapat", kolom: [
        { judul: "Tanggal", kunci: "tanggal", lebar: 12 }, { judul: "Jenis", kunci: "jenis", lebar: 16 }, { judul: "Judul", kunci: "judul", lebar: 34 },
        { judul: "Tempat", kunci: "tempat", lebar: 18 }, { judul: "Pimpinan rapat", kunci: "pimpinan_rapat", lebar: 22 }, { judul: "Notulis", kunci: "notulis", lebar: 20 },
        { judul: "Jumlah hadir", kunci: "hadir", lebar: 10 }, { judul: "Peserta", kunci: "peserta", lebar: 40 }, { judul: "Agenda", kunci: "agenda", lebar: 40 },
        { judul: "Keputusan", kunci: "keputusan", lebar: 50 }, { judul: "Tindak lanjut", kunci: "tindak_lanjut", lebar: 40 },
      ], data: daftar.map((x) => {
        const lain = (x.peserta_lain ?? "").split("\n").map((t) => t.trim()).filter(Boolean);
        return { ...x, jenis: LABEL_RAPAT[x.jenis], hadir: x.peserta.length + lain.length, peserta: [...x.peserta.map(nama), ...lain].join(", ") };
      }),
    }]);
  }

  if (cetak) return <CetakRapat x={cetak} kembali={() => setCetak(null)} />;

  return (
    <>
      <KepalaHalaman judul="Notulen rapat" aksi={<button className="tombol utama kecil" onClick={() => setForm({ tanggal: hariIni(), jenis: "dinas", peserta: [], pimpinan_rapat: sekolah.data?.kepala_nama ?? "", notulis: profil?.nama ?? "" })}><Plus size={18} /> Baru</button>} />
      <main className="isi">
        {form ? (
          <div className="kartu" style={{ gap: 12 }}>
            <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => setForm(null)}><ArrowLeft size={18} /> Kembali ke daftar</button>
            <h2 style={{ margin: 0 }}>{form.id ? "Ubah notulen" : "Notulen baru"}</h2>
            <div className="kisi-isian dua">
              <Isian label="Tanggal" type="date" value={form.tanggal ?? ""} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
              <Isian label="Waktu" value={form.waktu ?? ""} placeholder="mis. 10.00–12.00 WITA" onChange={(e) => setForm({ ...form, waktu: e.target.value })} />
              <Pilihan label="Jenis rapat" nilai={form.jenis ?? "dinas"} ubah={(v) => setForm({ ...form, jenis: v as JenisRapat })} pilihan={Object.entries(LABEL_RAPAT).map(([k, l]) => ({ nilai: k, label: l }))} />
              <Isian label="Tempat" value={form.tempat ?? ""} placeholder="mis. Ruang guru" onChange={(e) => setForm({ ...form, tempat: e.target.value })} />
              <Isian label="Pimpinan rapat" value={form.pimpinan_rapat ?? ""} onChange={(e) => setForm({ ...form, pimpinan_rapat: e.target.value })} />
              <Isian label="Notulis" value={form.notulis ?? ""} onChange={(e) => setForm({ ...form, notulis: e.target.value })} />
            </div>
            <Isian label="Judul / perihal rapat" value={form.judul ?? ""} placeholder="mis. Persiapan pembagian rapor semester 1" onChange={(e) => setForm({ ...form, judul: e.target.value })} />
            <Teks label="Agenda (satu per baris)" nilai={form.agenda} ubah={(v) => setForm({ ...form, agenda: v })} baris={3} />
            <Teks label="Pembahasan / jalannya rapat" nilai={form.pembahasan} ubah={(v) => setForm({ ...form, pembahasan: v })} baris={6} />
            <Teks label="Keputusan / kesepakatan (satu per baris)" nilai={form.keputusan} ubah={(v) => setForm({ ...form, keputusan: v })} baris={4} />
            <Teks label="Tindak lanjut (opsional)" nilai={form.tindak_lanjut} ubah={(v) => setForm({ ...form, tindak_lanjut: v })} baris={2} />
            <div className="isian">
              <span>Guru yang hadir ({(form.peserta ?? []).length})</span>
              <div className="pilih-chip">
                <button className="chip" onClick={() => setForm({ ...form, peserta: daftarGuru.map((g) => g.id) })}>Pilih semua</button>
                <button className="chip" onClick={() => setForm({ ...form, peserta: [] })}>Kosongkan</button>
              </div>
              <div className="pilih-chip">
                {daftarGuru.map((g) => {
                  const ada = (form.peserta ?? []).includes(g.id);
                  return <button key={g.id} className={"chip" + (ada ? " terpilih" : "")} onClick={() => setForm({ ...form, peserta: ada ? (form.peserta ?? []).filter((x) => x !== g.id) : [...(form.peserta ?? []), g.id] })}>{g.nama}</button>;
                })}
              </div>
            </div>
            <Teks label="Peserta lain (satu nama per baris, mis. komite, orang tua)" nilai={form.peserta_lain} ubah={(v) => setForm({ ...form, peserta_lain: v })} baris={3} />
            <div className="baris-tombol">
              {bolehUbah(form) && <button className="tombol utama" onClick={simpan}>Simpan</button>}
              {form.id && <button className="tombol kedua" onClick={() => setCetak(form as DataRapat)}><Printer size={20} /> Cetak notulen & daftar hadir</button>}
              {form.id && bolehUbah(form) && <button className="tombol kedua" style={{ color: "var(--merah)" }} onClick={() => hapus(form as DataRapat)}><Trash2 size={20} /> Hapus</button>}
            </div>
          </div>
        ) : (
          <>
            <div className="baris-tombol">
              <Cari nilai={cari} ubah={setCari} placeholder="Cari judul atau keputusan…" />
              {daftar.length > 0 && <button className="tombol kedua" onClick={unduh}><Download size={20} /> Excel</button>}
            </div>
            {data.isLoading ? <Memuat /> : daftar.length === 0 ? <Kosong ikon={NotebookPen} judul="Belum ada notulen" ket="Catat rapat dinas, rapat komite, atau rapat orang tua, lalu cetak notulen dan daftar hadirnya." /> : (
              <div className="daftar-menu">
                {daftar.map((x) => (
                  <button key={x.id} className="baris-orang" style={{ minHeight: 62, textAlign: "left" }} onClick={() => setForm(x)}>
                    <span className="teks">
                      <div className="tebal">{x.judul}</div>
                      <div className="ket">{LABEL_RAPAT[x.jenis]} · {tanggalPanjang(x.tanggal, true)} · {x.peserta.length + (x.peserta_lain ?? "").split("\n").filter((t) => t.trim()).length} hadir</div>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}

function Teks({ label, nilai, ubah, baris }: { label: string; nilai?: string | null; ubah: (v: string) => void; baris: number }) {
  return <label className="isian"><span>{label}</span><textarea rows={baris} value={nilai ?? ""} onChange={(e) => ubah(e.target.value)} /></label>;
}

function CetakRapat({ x, kembali }: { x: DataRapat; kembali: () => void }) {
  const sekolah = useSekolah();
  const guru = usePengguna();
  const sk = sekolah.data;
  const kertas = sk?.kertas ?? "F4";
  const margin = teksMargin(marginSekolah(sk));
  const wadah = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = document.createElement("style");
    const [w, h] = UKURAN[kertas];
    el.textContent = `@page { size: ${w}mm ${h}mm; margin: ${margin}; }`;
    document.head.appendChild(el);
    return () => el.remove();
  }, [kertas, margin]);
  useLayoutEffect(() => {
    const hitung = () => setZoom(Math.min(1, ((wadah.current?.clientWidth ?? 800) - 32) / ((UKURAN[kertas][0] / 25.4) * 96)));
    hitung();
    window.addEventListener("resize", hitung);
    return () => window.removeEventListener("resize", hitung);
  }, [kertas]);
  const peserta = [
    ...x.peserta.map((id) => guru.data?.find((g) => g.id === id)).filter(Boolean).map((g) => ({ nama: g!.nama, ket: g!.jabatan || (g!.nip ? `NIP ${g!.nip}` : "Guru") })),
    ...(x.peserta_lain ?? "").split("\n").map((t) => t.trim()).filter(Boolean).map((t) => ({ nama: t, ket: "" })),
  ];
  const daftarBaris = (t?: string | null) => (t ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  const td = { padding: "1.2mm 1mm", verticalAlign: "top" as const };
  const baris = (l: string, v?: string | null) => <tr><td style={{ ...td, width: "40mm" }}>{l}</td><td style={{ ...td, width: "4mm" }}>:</td><td style={td}>{v || "-"}</td></tr>;
  const kepsekMemimpin = Boolean(sk?.kepala_nama && x.pimpinan_rapat && x.pimpinan_rapat.trim().toLowerCase() === sk.kepala_nama.trim().toLowerCase());
  const tempatTgl = `${sk?.kabupaten ?? ""}, ${tanggalPanjang(x.tanggal)}`;
  const Bagian = ({ judul, isi, daftar }: { judul: string; isi?: string | null; daftar?: boolean }) => !isi?.trim() ? null : (
    <div style={{ marginTop: "4mm" }}>
      <div style={{ fontWeight: 700 }}>{judul}</div>
      {daftar ? <ol style={{ margin: "1mm 0 0 6mm", padding: 0 }}>{daftarBaris(isi).map((t, i) => <li key={i}>{t.replace(/^\d+[.)]\s*/, "")}</li>)}</ol>
        : <div style={{ whiteSpace: "pre-wrap", textAlign: "justify" }}>{isi}</div>}
    </div>
  );

  return (
    <>
      <KepalaHalaman judul="Cetak notulen" sub={x.judul} kembali={false} aksi={<button className="tombol kedua kecil" onClick={kembali}><ArrowLeft size={18} /> Kembali</button>} />
      <main className="isi lebar">
        <div className="kartu tanpa-cetak"><button className="tombol utama" onClick={() => window.print()} disabled={!sk}><Printer size={20} /> Cetak / simpan PDF</button></div>
        <div ref={wadah}>
          {!sk ? <Memuat /> : (
            <div className="pratinjau">
              <div className="area-cetak" style={{ zoom, ["--lebar" as string]: `${UKURAN[kertas][0]}mm`, ["--tinggi" as string]: `${UKURAN[kertas][1]}mm`, ["--margin" as string]: margin }}>
                <Halaman>
                  <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: "12pt" }}>
                    <div style={{ marginBottom: "4mm" }}><Kop sekolah={sk} skala={0.85} /></div>
                    <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", textDecoration: "underline", marginBottom: "4mm" }}>NOTULEN RAPAT</div>
                    <table style={{ width: "auto" }}><tbody>
                      {baris("Perihal", x.judul)}
                      {baris("Jenis rapat", LABEL_RAPAT[x.jenis])}
                      {baris("Hari, tanggal", tanggalPanjang(x.tanggal, true))}
                      {baris("Waktu", x.waktu)}
                      {baris("Tempat", x.tempat)}
                      {baris("Pimpinan rapat", x.pimpinan_rapat)}
                      {baris("Notulis", x.notulis)}
                      {baris("Peserta", `${peserta.length} orang (daftar hadir terlampir)`)}
                    </tbody></table>
                    <Bagian judul="A. Agenda" isi={x.agenda} daftar />
                    <Bagian judul="B. Pembahasan" isi={x.pembahasan} />
                    <Bagian judul="C. Keputusan / kesepakatan" isi={x.keputusan} daftar />
                    <Bagian judul="D. Tindak lanjut" isi={x.tindak_lanjut} daftar />
                    <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "space-between", marginTop: "8mm" }}>
                      <TandaTangan atas={" "} jabatan="Notulis," nama={x.notulis ?? ""} />
                      <TandaTangan atas={tempatTgl} jabatan={kepsekMemimpin ? "Kepala Sekolah," : "Pimpinan rapat,"} nama={x.pimpinan_rapat ?? ""} nip={kepsekMemimpin ? sk.kepala_nip : undefined} />
                    </div>
                  </div>
                </Halaman>
                <Halaman>
                  <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: "12pt" }}>
                    <div style={{ marginBottom: "4mm" }}><Kop sekolah={sk} skala={0.85} /></div>
                    <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", marginBottom: "1mm" }}>DAFTAR HADIR RAPAT</div>
                    <div style={{ textAlign: "center", marginBottom: "4mm" }}>{x.judul}<br />{tanggalPanjang(x.tanggal, true)}{x.tempat ? ` · ${x.tempat}` : ""}</div>
                    <table className="tabel-cetak">
                      <thead><tr><th style={{ width: "10mm" }}>No</th><th>Nama</th><th style={{ width: "52mm" }}>Jabatan / keterangan</th><th style={{ width: "48mm" }}>Tanda tangan</th></tr></thead>
                      <tbody>
                        {[...peserta, ...Array(Math.max(0, 5 - peserta.length)).fill({ nama: "", ket: "" })].map((p, i) => (
                          <tr key={i} style={{ height: "11mm" }}>
                            <td className="tengah">{i + 1}</td><td>{p.nama}</td><td>{p.ket}</td>
                            <td style={{ paddingLeft: i % 2 ? "20mm" : "2mm" }}>{i + 1}. ..............</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="tanpa-pecah" style={{ display: "flex", justifyContent: "flex-end", marginTop: "8mm" }}>
                      <TandaTangan atas={tempatTgl} jabatan="Kepala Sekolah," nama={sk.kepala_nama ?? ""} nip={sk.kepala_nip} />
                    </div>
                  </div>
                </Halaman>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
