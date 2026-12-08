import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { useSekolah } from "../../lib/data";
import { supabase, pesanGalat, urlAset } from "../../lib/supabase";
import { rapikan } from "../../lib/format";
import type { Sekolah } from "../../lib/types";
import { Isian, KepalaHalaman, Memuat, Pesan, Pilihan, useToast } from "../../components/ui";

function UnggahLogo({ label, path, ubah }: { label: string; path: string | null; ubah: (p: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const { kabar } = useToast();
  const [proses, setProses] = useState(false);
  const url = urlAset(path);

  async function pilih(f?: File) {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return kabar("Ukuran gambar maksimal 2 MB", "salah");
    setProses(true);
    const ext = f.name.split(".").pop()?.toLowerCase() || "png";
    const nama = `logo/${label.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("aset-sekolah").upload(nama, f, { upsert: true, contentType: f.type });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    ubah(nama);
  }

  return (
    <div className="isian">
      <span>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 88, height: 88, borderRadius: 16, border: "2px dashed var(--garis)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flex: "none" }}>
          {url ? <img src={url} alt={label} style={{ maxWidth: "100%", maxHeight: "100%" }} /> : <ImagePlus color="var(--teks-2)" />}
        </div>
        <div className="baris-tombol">
          <button type="button" className="tombol kedua kecil" onClick={() => ref.current?.click()} disabled={proses}>
            <ImagePlus size={18} /> {proses ? "Mengunggah…" : url ? "Ganti" : "Pilih gambar"}
          </button>
          {url && <button type="button" className="tombol bahaya kecil" onClick={() => ubah(null)}><Trash2 size={18} /> Hapus</button>}
        </div>
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => pilih(e.target.files?.[0])} />
      </div>
      <small>PNG berlatar transparan paling bagus, maksimal 2 MB.</small>
    </div>
  );
}

export default function SekolahHal() {
  const q = useSekolah();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [d, setD] = useState<Sekolah | null>(null);
  const [proses, setProses] = useState(false);
  useEffect(() => { if (q.data) setD(q.data); }, [q.data]);

  if (!d) return <><KepalaHalaman judul="Profil sekolah" /><Memuat /></>;
  const set = <K extends keyof Sekolah>(k: K, v: Sekolah[K]) => setD({ ...d, [k]: v });
  const teks = (k: keyof Sekolah) => ({ value: (d[k] as string) ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value as never) });

  async function simpan() {
    setProses(true);
    const { id: _id, ...isi } = rapikan(d as unknown as Record<string, unknown>);
    const { error } = await supabase.from("sekolah").update(isi).eq("id", 1);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["sekolah"] });
    kabar("Data sekolah tersimpan");
  }

  return (
    <>
      <KepalaHalaman judul="Profil sekolah" sub="Dipakai di kop surat dan rapor" />
      <main className="isi">
        <div className="kartu">
          <h2>Identitas sekolah</h2>
          <div className="kisi-isian dua">
            <Isian label="Nama sekolah" {...teks("nama")} />
            <Isian label="NPSN" inputMode="numeric" {...teks("npsn")} />
            <Isian label="NSS" {...teks("nss")} bantuan="Bila ada" />
            <Isian label="Akreditasi" {...teks("akreditasi")} />
            <Isian label="Alamat (jalan)" {...teks("alamat")} />
            <Isian label="Desa/kelurahan" {...teks("desa")} />
            <Isian label="Kecamatan" {...teks("kecamatan")} />
            <Isian label="Kabupaten" {...teks("kabupaten")} />
            <Isian label="Provinsi" {...teks("provinsi")} />
            <Isian label="Kode pos" inputMode="numeric" {...teks("kode_pos")} />
            <Isian label="Telepon" inputMode="tel" {...teks("telepon")} />
            <Isian label="Email" type="email" {...teks("email")} />
            <Isian label="Situs web" {...teks("website")} />
          </div>
        </div>

        <div className="kartu">
          <h2>Kepala sekolah</h2>
          <Pesan>Nama dan NIP ini disalin ke setiap rapor saat rapor disetujui. Mengganti kepala sekolah nanti tidak mengubah rapor lama.</Pesan>
          <div className="kisi-isian dua">
            <Isian label="Nama lengkap dan gelar" {...teks("kepala_nama")} />
            <Isian label="NIP" inputMode="numeric" {...teks("kepala_nip")} />
          </div>
        </div>

        <div className="kartu">
          <h2>Kop dan logo</h2>
          <div className="kisi-isian dua">
            <UnggahLogo label="Logo Pemkab Jeneponto (kiri)" path={d.logo_pemda_path} ubah={(p) => set("logo_pemda_path", p)} />
            <UnggahLogo label="Logo sekolah (kanan)" path={d.logo_path} ubah={(p) => set("logo_path", p)} />
          </div>
          <Isian label="Kop baris 1" {...teks("kop_baris1")} />
          <Isian label="Kop baris 2" {...teks("kop_baris2")} />
          <Isian label="Kop baris 3 (nama sekolah)" {...teks("kop_baris3")} />
        </div>

        <div className="kartu">
          <h2>Kertas cetak bawaan</h2>
          <div className="kisi-isian dua">
            <Pilihan label="Ukuran kertas" nilai={d.kertas} ubah={(v) => set("kertas", v as "A4" | "F4")}
              pilihan={[{ nilai: "F4", label: "F4 (21,5 × 33 cm)" }, { nilai: "A4", label: "A4 (21 × 29,7 cm)" }]} />
            <Isian label="Margin (mm)" type="number" min={5} max={50} value={d.margin_mm}
              onChange={(e) => set("margin_mm", Number(e.target.value))} bantuan="Standar 20 mm (2 cm)" />
          </div>
        </div>

        <button className="tombol utama penuh" onClick={simpan} disabled={proses}><Save size={20} /> {proses ? "Menyimpan…" : "Simpan data sekolah"}</button>
      </main>
    </>
  );
}
