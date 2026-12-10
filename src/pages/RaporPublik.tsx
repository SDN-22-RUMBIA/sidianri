// Halaman publik rapor untuk orang tua (tanpa login), dibuka dari tautan/QR yang dibuat wali kelas.
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer, ShieldX } from "lucide-react";
import { supabase } from "../lib/supabase";
import { aturGayaKelas, nomorMurid, romawi, tanggalPanjang } from "../lib/format";
import { teksKeputusan, type Keputusan } from "../lib/keputusan";
import { Memuat } from "../components/ui";

type Data = {
  galat?: string;
  sekolah: { nama: string; npsn: string | null; alamat: string | null; desa: string | null; kecamatan: string | null; kabupaten: string | null; gaya_kelas: string };
  murid: { nama: string; nisn: string | null; nis: string | null };
  kelas: { nama: string; tingkat: number; fase: string | null };
  semester: { nomor: number; tahun: string };
  rapor: { sakit: number; izin: number; alpa: number; kokurikuler: string | null; catatan_wali: string | null; keputusan: Keputusan | null;
    wali_nama: string | null; wali_nip: string | null; kepsek_nama: string | null; kepsek_nip: string | null; tanggal_rapor: string | null };
  nilai: { mapel: string; nilai: number; capaian: string | null }[];
  ekskul: { nama: string; predikat: string; keterangan: string | null }[];
  kedaluwarsa: string;
};

export default function RaporPublik() {
  const { token = "" } = useParams();
  const q = useQuery({
    queryKey: ["rapor_publik", token],
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("rapor_publik", { p_token: token.trim().toLowerCase() });
      if (error) throw error;
      const d = data as Data;
      if (d?.sekolah) aturGayaKelas(d.sekolah.gaya_kelas);
      return d;
    },
  });
  const d = q.data;
  const kotak = { background: "var(--kartu)", borderRadius: 18, padding: 16, boxShadow: "0 2px 10px rgba(14,42,87,.08)", display: "flex", flexDirection: "column" as const, gap: 8 };

  return (
    <div className="rapor-publik" style={{ minHeight: "100vh", background: "var(--latar)", padding: "20px 14px" }}>
      <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ textAlign: "center", color: "var(--malam)" }}>
          <div style={{ fontWeight: 800, fontSize: 20 }}>SIDIANRI</div>
          <div className="kecil-teks redup">Rapor murid untuk orang tua/wali</div>
        </div>
        {q.isLoading ? <Memuat teks="Membuka rapor…" /> : !d?.murid || d.galat || q.isError ? (
          <div style={{ ...kotak, alignItems: "center", textAlign: "center" }}>
            <ShieldX size={48} color="#C62828" />
            <strong style={{ fontSize: 18 }}>Rapor tidak bisa dibuka</strong>
            <p>{d?.galat ?? "Periksa kembali tautannya, atau hubungi wali kelas."}</p>
          </div>
        ) : (
          <>
            <div style={kotak}>
              <div style={{ fontWeight: 800, fontSize: 18 }}>{d.murid.nama}</div>
              <div className="redup">{nomorMurid(d.murid).label} {nomorMurid(d.murid).nilai} · Kelas {romawi(d.kelas.tingkat)}{/^([IVX]+|\d+)$/i.test(d.kelas.nama.trim()) ? "" : ` (${d.kelas.nama})`}{d.kelas.fase ? ` · Fase ${d.kelas.fase}` : ""}</div>
              <div className="redup">Semester {d.semester.nomor} · Tahun pelajaran {d.semester.tahun}</div>
              <div className="redup">{d.sekolah.nama}{d.sekolah.kabupaten ? `, ${d.sekolah.kabupaten}` : ""}</div>
            </div>

            <div style={kotak}>
              <strong style={{ fontSize: 17 }}>Nilai dan capaian</strong>
              {d.nilai.length === 0 ? <p className="redup">Belum ada nilai.</p> : d.nilai.map((n, i) => (
                <div key={i} style={{ borderTop: i ? "1px solid var(--garis)" : 0, paddingTop: i ? 10 : 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <strong>{n.mapel}</strong>
                    <span style={{ fontWeight: 800, fontSize: 18, color: "var(--biru)" }}>{n.nilai}</span>
                  </div>
                  {n.capaian && <div style={{ fontSize: 15, lineHeight: 1.5 }}>{n.capaian}</div>}
                </div>
              ))}
            </div>

            {d.rapor.kokurikuler && <div style={kotak}><strong style={{ fontSize: 17 }}>Kokurikuler</strong><div style={{ lineHeight: 1.5 }}>{d.rapor.kokurikuler}</div></div>}

            {d.ekskul.length > 0 && (
              <div style={kotak}>
                <strong style={{ fontSize: 17 }}>Ekstrakurikuler</strong>
                {d.ekskul.map((e, i) => <div key={i}><strong>{e.nama}</strong> · {e.predikat}{e.keterangan ? <div className="kecil-teks">{e.keterangan}</div> : null}</div>)}
              </div>
            )}

            <div style={kotak}>
              <strong style={{ fontSize: 17 }}>Ketidakhadiran</strong>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center" }}>
                {([["Sakit", d.rapor.sakit], ["Izin", d.rapor.izin], ["Tanpa keterangan", d.rapor.alpa]] as const).map(([l, v]) => (
                  <div key={l} style={{ background: "var(--latar)", borderRadius: 12, padding: 8 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{v ?? 0}</div><div className="kecil-teks">{l} (hari)</div></div>
                ))}
              </div>
            </div>

            {d.rapor.catatan_wali && <div style={kotak}><strong style={{ fontSize: 17 }}>Catatan wali kelas</strong><div style={{ lineHeight: 1.5 }}>{d.rapor.catatan_wali}</div></div>}
            {d.rapor.keputusan && <div style={kotak}><strong style={{ fontSize: 17 }}>Keputusan</strong><div>{teksKeputusan(d.rapor.keputusan, d.kelas.tingkat)}</div></div>}

            <div style={{ ...kotak, fontSize: 14 }}>
              <div>Wali kelas: <strong>{d.rapor.wali_nama ?? "-"}</strong></div>
              <div>Kepala sekolah: <strong>{d.rapor.kepsek_nama ?? "-"}</strong></div>
              {d.rapor.tanggal_rapor && <div className="redup">Tanggal rapor {tanggalPanjang(d.rapor.tanggal_rapor)}</div>}
              <div className="redup">Ini salinan digital. Rapor resmi adalah rapor cetak yang ditandatangani. Tautan berlaku sampai {tanggalPanjang(d.kedaluwarsa)}.</div>
            </div>
            <button className="tombol kedua tanpa-cetak" onClick={() => window.print()}><Printer size={20} /> Simpan / cetak halaman ini</button>
          </>
        )}
      </div>
    </div>
  );
}
