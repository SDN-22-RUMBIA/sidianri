// Catatan bantuan murid (PIP/KIP, PKH, beasiswa, dll). Kepala sekolah/operator mengisi; wali kelas melihat murid kelasnya.
// Nomor rekening tidak dicatat di aplikasi.
import { useMemo, useRef, useState } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Download, FileUp, HandCoins, Hourglass, Plus, Save, Trash2, Wallet, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePeriodeAktif, useSekolah } from "../lib/data";
import { useMuridTerlihat } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { bacaExcel, keTeks, normalJudul, unduhExcel } from "../lib/excel";
import { LABEL_BANTUAN, type BantuanSiswa, type StatusBantuan } from "../lib/types";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, UbinStat, useToast } from "../components/ui";

const PROGRAM = ["PIP", "KIP", "PKH", "BAZNAS", "Beasiswa daerah", "Bantuan seragam"];
const rupiah = (n: number | null) => (n === null ? "" : "Rp" + n.toLocaleString("id-ID"));
type Form = Partial<BantuanSiswa>;

export default function Bantuan() {
  const { isPimpinan } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const sekolah = useSekolah();
  const { tahunAjaran } = usePeriodeAktif();
  const { murid, memuat } = useMuridTerlihat();
  const [cari, setCari] = useState("");
  const [program, setProgram] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const data = useQuery({
    enabled: Boolean(tahunAjaran),
    queryKey: ["bantuan_siswa", tahunAjaran?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("bantuan_siswa").select("*").eq("tahun_ajaran_id", tahunAjaran!.id).order("dibuat_pada");
      if (error) throw error;
      return (data ?? []) as BantuanSiswa[];
    },
  });
  const peta = useMemo(() => new Map(murid.map((m) => [m.id, m])), [murid]);
  const semuaProgram = [...new Set([...PROGRAM, ...(data.data ?? []).map((b) => b.program)])];
  const daftar = (data.data ?? [])
    .filter((b) => !program || b.program === program)
    .filter((b) => !cari.trim() || (peta.get(b.siswa_id)?.nama ?? "").toLowerCase().includes(cari.trim().toLowerCase()))
    .sort((a, b) => (peta.get(a.siswa_id)?.rombel?.nama ?? "").localeCompare(peta.get(b.siswa_id)?.rombel?.nama ?? "") || (peta.get(a.siswa_id)?.nama ?? "").localeCompare(peta.get(b.siswa_id)?.nama ?? "", "id"));
  const penerima = new Set((data.data ?? []).filter((b) => b.status === "penerima" || b.status === "cair").map((b) => b.siswa_id)).size;
  const totalCair = (data.data ?? []).filter((b) => b.status === "cair").reduce((s, b) => s + (b.nominal ?? 0), 0);
  const segarkan = () => qc.invalidateQueries({ queryKey: ["bantuan_siswa"] });

  async function simpan() {
    if (!form?.siswa_id || !form.program?.trim()) return kabar("Pilih murid dan program", "salah");
    const isi = {
      siswa_id: form.siswa_id, tahun_ajaran_id: tahunAjaran!.id, program: form.program.trim(), status: form.status ?? "penerima",
      nominal: form.nominal ?? null, tahap: form.tahap?.trim() || null, tanggal_cair: form.tanggal_cair || null, keterangan: form.keterangan?.trim() || null,
    };
    const { error } = form.id ? await supabase.from("bantuan_siswa").update(isi).eq("id", form.id) : await supabase.from("bantuan_siswa").insert(isi);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
    setForm(null);
    kabar("Tersimpan");
  }
  async function hapus(b: BantuanSiswa) {
    if (!(await tanya({ judul: "Hapus catatan bantuan?", isi: `${b.program} · ${peta.get(b.siswa_id)?.nama ?? ""}`, ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("bantuan_siswa").delete().eq("id", b.id);
    if (error) return kabar(pesanGalat(error), "salah");
    segarkan();
  }
  async function unduh() {
    await unduhExcel(`Bantuan murid ${tahunAjaran?.nama ?? ""}`.replace(/\//g, "-"), [{
      nama: "Bantuan", kolom: [
        { judul: "No", kunci: "no", lebar: 5 }, { judul: "NISN", kunci: "nisn", lebar: 13 }, { judul: "Nama murid", kunci: "nama", lebar: 30 }, { judul: "Kelas", kunci: "kelas", lebar: 8 },
        { judul: "Program", kunci: "program", lebar: 16 }, { judul: "Status", kunci: "status", lebar: 12 }, { judul: "Nominal", kunci: "nominal", lebar: 12 },
        { judul: "Tahap", kunci: "tahap", lebar: 10 }, { judul: "Tanggal cair", kunci: "tanggal_cair", lebar: 12 }, { judul: "Keterangan", kunci: "keterangan", lebar: 30 },
      ], data: daftar.map((b, i) => { const m = peta.get(b.siswa_id); return { ...b, no: i + 1, nisn: m?.nisn ?? "", nama: m?.nama ?? "", kelas: m?.rombel?.nama ?? "", status: LABEL_BANTUAN[b.status], nominal: b.nominal ?? "" }; }),
    }], [
      `Bantuan murid ${sekolah.data?.nama ?? ""}, tahun pelajaran ${tahunAjaran?.nama ?? ""}.`,
      "Untuk mengunggah: isi kolom NISN atau Nama murid, Program, Status (Diusulkan/Penerima/Sudah cair/Tidak layak/Dicabut), Nominal (angka), Tahap, Tanggal cair (tttt-bb-hh), Keterangan.",
      "Jangan menulis nomor rekening atau NIK; SIDIANRI tidak menyimpannya.",
    ]);
  }
  async function unggah(f?: File) {
    if (!f || !tahunAjaran) return;
    try {
      const lembar = await bacaExcel(f);
      const l = lembar.find((x) => x.baris.some((b) => b.some((c) => normalJudul(c) === "program"))) ?? lembar[0];
      const iJ = l.baris.findIndex((b) => b.some((c) => normalJudul(c) === "program"));
      if (iJ < 0) throw new Error("Kolom Program tidak ditemukan. Pakai file dari tombol Unduh Excel.");
      const j = l.baris[iJ].map(normalJudul);
      const k = (n: string) => j.indexOf(n);
      const statusDari = (t: string | null): StatusBantuan => {
        const s = (t ?? "").toLowerCase();
        return s.includes("usul") ? "usulan" : s.includes("cair") ? "cair" : s.includes("tidak") ? "tidak_layak" : s.includes("cabut") ? "dicabut" : "penerima";
      };
      const baris = [];
      let lewat = 0;
      for (const b of l.baris.slice(iJ + 1)) {
        const nisn = keTeks(b[k("nisn")]); const nm = keTeks(b[k("nama murid")]);
        const m = murid.find((x) => nisn && x.nisn === nisn) ?? murid.find((x) => nm && x.nama.toLowerCase() === nm.toLowerCase());
        const prog = keTeks(b[k("program")]);
        if (!m || !prog) { if (b.some((c) => c !== null)) lewat++; continue; }
        const nom = keTeks(b[k("nominal")]);
        const angka = nom ? Number(nom.replace(/[^0-9]/g, "")) : null;
        const tgl = keTeks(b[k("tanggal cair")]);
        baris.push({ siswa_id: m.id, tahun_ajaran_id: tahunAjaran.id, program: prog.slice(0, 60), status: statusDari(keTeks(b[k("status")])),
          nominal: angka && angka <= 100000000 ? angka : null, tahap: keTeks(b[k("tahap")])?.slice(0, 40) ?? null,
          tanggal_cair: tgl && /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : null, keterangan: keTeks(b[k("keterangan")])?.slice(0, 300) ?? null });
      }
      if (!baris.length) throw new Error("Tidak ada baris yang cocok dengan murid");
      // baris yang sama (murid + program + tahap) diganti, sisanya ditambah
      const lama = data.data ?? [];
      for (const x of baris) {
        const ada = lama.find((b) => b.siswa_id === x.siswa_id && b.program === x.program && (b.tahap ?? "") === (x.tahap ?? ""));
        const { error } = ada ? await supabase.from("bantuan_siswa").update(x).eq("id", ada.id) : await supabase.from("bantuan_siswa").insert(x);
        if (error) throw error;
      }
      segarkan();
      kabar(`${baris.length} baris masuk${lewat ? `, ${lewat} dilewati (murid tidak ditemukan)` : ""}`);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <KepalaHalaman judul="Bantuan murid (PIP)" sub={tahunAjaran ? `Tahun pelajaran ${tahunAjaran.nama}` : undefined} />
      <main className="isi">
        <div className="kisi-statistik">
          <UbinStat ikon={HandCoins} warna="hijau" nilai={penerima} label="murid penerima" />
          <UbinStat ikon={Hourglass} warna="oranye" nilai={(data.data ?? []).filter((b) => b.status === "usulan").length} label="masih diusulkan" />
          {isPimpinan && <UbinStat ikon={Wallet} warna="biru" kecil nilai={rupiah(totalCair) || "Rp0"} label="sudah cair" />}
        </div>
        {isPimpinan && (
          <div className="baris-tombol">
            <button className="tombol utama" onClick={() => setForm({ program: "PIP", status: "penerima" })} disabled={!murid.length}><Plus size={20} /> Catat bantuan</button>
            <button className="tombol kedua" onClick={unduh}><Download size={20} /> Unduh Excel</button>
            <button className="tombol kedua" onClick={() => fileRef.current?.click()}><FileUp size={20} /> Unggah Excel</button>
            <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => unggah(e.target.files?.[0])} />
          </div>
        )}
        {!isPimpinan && <Pesan>Daftar ini diisi kepala sekolah atau operator. Anda melihat murid di kelas Anda.</Pesan>}
        <Cari nilai={cari} ubah={setCari} />
        <div className="pilih-chip">
          <button className={"chip" + (!program ? " terpilih" : "")} onClick={() => setProgram("")}>Semua</button>
          {semuaProgram.filter((p) => (data.data ?? []).some((b) => b.program === p)).map((p) => (
            <button key={p} className={"chip" + (program === p ? " terpilih" : "")} onClick={() => setProgram(p)}>{p}</button>
          ))}
        </div>
        {memuat || data.isLoading ? <Memuat /> : daftar.length === 0 ? <Kosong ikon={HandCoins} judul="Belum ada catatan bantuan" ket={isPimpinan ? "Catat penerima PIP atau bantuan lain, atau unggah dari Excel." : undefined} /> : (
          <div className="daftar-menu">
            {daftar.map((b) => {
              const m = peta.get(b.siswa_id);
              return (
                <div key={b.id} className="baris-orang" style={{ cursor: isPimpinan ? "pointer" : "default", minHeight: 60 }} onClick={isPimpinan ? () => setForm(b) : undefined}>
                  <span className="teks">
                    <div className="tebal">{m?.nama ?? "Murid"}{m?.rombel ? ` · Kelas ${m.rombel.nama}` : ""}</div>
                    <div className="ket">{b.program}{b.tahap ? ` tahap ${b.tahap}` : ""} · {LABEL_BANTUAN[b.status]}{b.nominal !== null ? ` · ${rupiah(b.nominal)}` : ""}{b.tanggal_cair ? ` · cair ${tanggalPanjang(b.tanggal_cair)}` : ""}{b.keterangan ? ` · ${b.keterangan}` : ""}</div>
                  </span>
                  {isPimpinan && <button className="tombol-ikon" style={{ background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Hapus" onClick={(e) => { e.stopPropagation(); hapus(b); }}><Trash2 size={18} /></button>}
                </div>
              );
            })}
          </div>
        )}
      </main>
      {form && (
        <Lembar judul={form.id ? "Ubah bantuan" : "Catat bantuan"} tutup={() => setForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
          <Pilihan label="Murid" nilai={form.siswa_id ?? ""} kosong="Pilih murid" ubah={(v) => setForm({ ...form, siswa_id: v })}
            pilihan={murid.map((m) => ({ nilai: m.id, label: `${m.rombel ? m.rombel.nama + " · " : ""}${m.nama}` }))} />
          <label className="isian"><span>Program</span>
            <input list="daftar-program" value={form.program ?? ""} onChange={(e) => setForm({ ...form, program: e.target.value })} />
            <datalist id="daftar-program">{semuaProgram.map((p) => <option key={p} value={p} />)}</datalist>
          </label>
          <Pilihan label="Status" nilai={form.status ?? "penerima"} ubah={(v) => setForm({ ...form, status: v as StatusBantuan })}
            pilihan={Object.entries(LABEL_BANTUAN).map(([k, l]) => ({ nilai: k, label: l }))} />
          <div className="kisi-isian dua">
            <Isian label="Nominal (Rp, opsional)" inputMode="numeric" value={form.nominal ?? ""} onChange={(e) => { const n = e.target.value.replace(/[^0-9]/g, ""); setForm({ ...form, nominal: n ? Math.min(100000000, Number(n)) : null }); }} />
            <Isian label="Tahap (opsional)" value={form.tahap ?? ""} onChange={(e) => setForm({ ...form, tahap: e.target.value })} placeholder="contoh: 1" />
            <Isian label="Tanggal cair (opsional)" type="date" value={form.tanggal_cair ?? ""} onChange={(e) => setForm({ ...form, tanggal_cair: e.target.value })} />
          </div>
          <label className="isian"><span>Keterangan (opsional)</span><textarea rows={2} value={form.keterangan ?? ""} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} /></label>
          <small className="redup">Jangan menulis nomor rekening atau NIK di sini.</small>
        </Lembar>
      )}
    </>
  );
}
