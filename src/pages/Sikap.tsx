// Sikap dan perilaku: wali kelas mengetuk sikap yang menonjol (1×) atau perlu dibina (2×), bertanggal. Tidak dicetak di rapor;
// menjadi bahan draf catatan wali kelas dan pertimbangan murid teladan.
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { supabase, pesanGalat } from "../lib/supabase";
import { hariIni } from "../lib/tanggal";
import { tanggalPanjang } from "../lib/format";
import { calonTeladan, rekapSikap, useCatatanSikap, useTemplatSikap, type CatatanSikap, type NilaiSikap, type TemplatSikap } from "../lib/sikap";
import { KartuBukaKunci, useKunciKelas } from "../components/BukaKunci";
import { Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, Pilihan, useToast } from "../components/ui";

type Tab = "catat" | "rekap" | "templat";
const WARNA: Record<NilaiSikap, { latar: string; garis: string; teks: string; label: string }> = {
  menonjol: { latar: "var(--hijau)", garis: "var(--hijau)", teks: "#fff", label: "Menonjol" },
  dibina: { latar: "var(--oranye)", garis: "var(--oranye)", teks: "#fff", label: "Perlu dibina" },
};

export default function Sikap() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const { daftar, semester, tahunAjaran, memuat, isWali } = useKelasSaya({ arsip: true });
  const pilihan = isAdmin ? daftar : daftar.filter((r) => isWali(r));
  const [rid, setRid] = useState("");
  const [tab, setTab] = useState<Tab>("catat");
  const [tanggal, setTanggal] = useState(hariIni());
  const [tid, setTid] = useState("");
  const [form, setForm] = useState<Partial<TemplatSikap> | null>(null);
  useEffect(() => { if (pilihan.length && !pilihan.some((x) => x.id === rid)) setRid(pilihan[0].id); }, [pilihan, rid]);

  const r = daftar.find((x) => x.id === rid);
  const kunciSemester = useKunciKelas(r, semester);
  const boleh = isWali(r) && !kunciSemester;
  const isi = useIsiKelas(r);
  const templat = useTemplatSikap(rid || undefined);
  const aktif = useMemo(() => (templat.data ?? []).filter((t) => t.aktif), [templat.data]);
  useEffect(() => { if (aktif.length && !aktif.some((t) => t.id === tid)) setTid(aktif[0].id); }, [aktif, tid]);
  const catatan = useCatatanSikap(rid || undefined, semester?.id);
  const kunci = ["catatan_sikap", rid || undefined, semester?.id];

  const hariItu = (catatan.data ?? []).filter((c) => c.tanggal === tanggal);
  const status = (sid: string) => hariItu.find((c) => c.siswa_id === sid && c.templat_id === tid);

  async function ketuk(sid: string) {
    if (!semester || !r || !tid) return;
    const lama = status(sid);
    const baru: NilaiSikap | null = !lama ? "menonjol" : lama.nilai === "menonjol" ? "dibina" : null;
    // perbarui layar dulu supaya ketukan terasa langsung
    qc.setQueryData<CatatanSikap[]>(kunci, (d = []) => {
      const lain = d.filter((c) => !(c.siswa_id === sid && c.templat_id === tid && c.tanggal === tanggal));
      return baru ? [...lain, { id: lama?.id ?? "baru-" + sid, siswa_id: sid, rombel_id: r.id, semester_id: semester.id, templat_id: tid, nilai: baru, tanggal }] : lain;
    });
    const { error } = baru
      ? await supabase.from("catatan_sikap").upsert({ siswa_id: sid, rombel_id: r.id, semester_id: semester.id, templat_id: tid, nilai: baru, tanggal }, { onConflict: "siswa_id,templat_id,tanggal" })
      : await supabase.from("catatan_sikap").delete().eq("siswa_id", sid).eq("templat_id", tid).eq("tanggal", tanggal);
    if (error) kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: kunci });
  }

  async function simpanTemplat() {
    if (!form?.teks?.trim()) return kabar("Tulis sikapnya", "salah");
    const isiT = { teks: form.teks.trim(), aktif: form.aktif ?? true };
    const { error } = form.id
      ? await supabase.from("templat_sikap").update(isiT).eq("id", form.id)
      : await supabase.from("templat_sikap").insert({ ...isiT, rombel_id: isAdmin && form.rombel_id === null ? null : rid, urutan: 50 + (templat.data?.length ?? 0) });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["templat_sikap"] });
    setForm(null);
  }
  async function hapusTemplat() {
    if (!form?.id || !(await tanya({ judul: "Hapus sikap ini?", isi: "Semua centang sikap ini ikut terhapus. Bila hanya ingin disembunyikan, matikan saja.", ya: "Hapus", bahaya: true }))) return;
    const { error } = await supabase.from("templat_sikap").delete().eq("id", form.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["templat_sikap"] });
    qc.invalidateQueries({ queryKey: ["catatan_sikap"] });
    setForm(null);
  }
  const bolehUbahTemplat = (t: TemplatSikap) => isAdmin || (t.rombel_id !== null && boleh);

  if (memuat) return <><KepalaHalaman judul="Sikap dan perilaku" /><Memuat /></>;
  const t = aktif.find((x) => x.id === tid);
  const jumlahHariIni = (n: NilaiSikap) => hariItu.filter((c) => c.templat_id === tid && c.nilai === n).length;

  return (
    <>
      <KepalaHalaman judul="Sikap dan perilaku" sub={semester ? `Semester ${semester.nomor} · ${tahunAjaran?.nama}` : undefined} />
      <main className="isi">
        {pilihan.length === 0 ? (
          <div className="kartu"><Kosong ikon={Heart} judul="Belum ada kelas" ket="Sikap dan perilaku dicatat oleh wali kelas." /></div>
        ) : (
          <>
            {pilihan.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={pilihan.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <KartuBukaKunci r={r} semester={semester} bisaIsi={isWali(r)} />
            <div className="pilih-chip">
              {([["catat", "Catat"], ["rekap", "Rekap per murid"], ["templat", "Daftar sikap"]] as [Tab, string][]).map(([k, l]) => (
                <button key={k} className={"chip" + (tab === k ? " terpilih" : "")} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>

            {tab === "catat" && (
              <>
                <Pesan>Pilih sikap, lalu ketuk nama murid: <strong>1× menonjol</strong> (hijau), <strong>2× perlu dibina</strong> (oranye), ketuk lagi untuk menghapus. Tidak dicetak di rapor; dipakai untuk draf catatan wali kelas.</Pesan>
                {!isWali(r) && <Pesan jenis="peringatan">Anda bukan wali kelas ini; hanya bisa melihat.</Pesan>}
                <Isian label="Tanggal" type="date" value={tanggal} max={hariIni()} onChange={(e) => setTanggal(e.target.value || hariIni())} />
                <div className="isian">
                  <span>Sikap</span>
                  <div className="pilih-chip">
                    {aktif.map((x) => {
                      const n = hariItu.filter((c) => c.templat_id === x.id).length;
                      return (
                        <button key={x.id} className={"chip" + (x.id === tid ? " terpilih" : "")} onClick={() => setTid(x.id)}>
                          {x.teks}{n > 0 && <span className="lencana hijau" style={{ marginLeft: 6, padding: "0 6px" }}>{n}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {catatan.isLoading || isi.memuat ? <Memuat /> : isi.murid.length === 0 ? <Kosong ikon={Heart} judul="Kelas ini belum punya murid" /> : (
                  <div className="kartu" style={{ gap: 10 }}>
                    <div className="kartu-judul">
                      <h2 style={{ fontSize: 17 }}>{t?.teks}</h2>
                      <span className="kecil-teks redup">{tanggalPanjang(tanggal)} · {jumlahHariIni("menonjol")} menonjol · {jumlahHariIni("dibina")} perlu dibina</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
                      {isi.murid.map((s) => {
                        const c = status(s.id);
                        const w = c ? WARNA[c.nilai] : null;
                        return (
                          <button key={s.id} disabled={!boleh} onClick={() => ketuk(s.id)} aria-label={`${s.nama}: ${w?.label ?? "belum"}`}
                            style={{ minHeight: 60, padding: "8px 10px", borderRadius: 14, textAlign: "left", cursor: boleh ? "pointer" : "default", font: "inherit",
                              border: `2px solid ${w?.garis ?? "var(--garis)"}`, background: w?.latar ?? "#fff", color: w?.teks ?? "var(--teks)" }}>
                            <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.25 }}>{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</div>
                            <div style={{ fontSize: 12, opacity: 0.9 }}>{w?.label ?? "—"}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {tab === "rekap" && (
              catatan.isLoading ? <Memuat /> : (
                <div className="daftar-menu">
                  <Pesan>Rekap semester ini. Dua sikap menonjol teratas tiap murid dipakai saat menyusun draf catatan wali kelas.</Pesan>
                  {(() => {
                    const teladan = calonTeladan(isi.murid.map((s) => s.id), catatan.data ?? [], hariIni());
                    return (
                      <div className="kartu" style={{ gap: 6, border: "2px solid #FFD27A", background: "var(--pelita-muda)" }}>
                        <strong>🏅 Calon murid teladan</strong>
                        {teladan.length ? teladan.map((t, i) => {
                          const m = isi.murid.find((s) => s.id === t.id);
                          return <span key={t.id}>{i + 1}. <strong>{m?.nama}</strong> <span className="kecil-teks redup">· {t.menonjol}× menonjol dalam {t.ragam} sikap{t.dibina ? ` · ${t.dibina}× perlu dibina` : ""}</span></span>;
                        }) : <span className="kecil-teks redup">Belum ada. Syarat: paling sedikit 3 centang menonjol dan tanpa catatan perlu dibina dalam dua minggu terakhir.</span>}
                        <span className="kecil-teks redup">Usulan otomatis dari catatan sikap; keputusan tetap di tangan wali kelas.</span>
                      </div>
                    );
                  })()}
                  {isi.murid.map((s) => {
                    const rk = rekapSikap(s.id, catatan.data ?? [], templat.data ?? []);
                    return (
                      <div key={s.id} className="kartu" style={{ gap: 6, padding: 12 }}>
                        <strong>{s.no_absen ? `${s.no_absen}. ` : ""}{s.nama}</strong>
                        {!rk.menonjol.length && !rk.dibina.length ? <span className="kecil-teks redup">Belum ada catatan sikap.</span> : (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {rk.menonjol.map((x) => <span key={"m" + x.teks} className="lencana hijau">{x.teks} ×{x.n}</span>)}
                            {rk.dibina.map((x) => <span key={"d" + x.teks} className="lencana oranye">Perlu dibina: {x.teks} ×{x.n}</span>)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {tab === "templat" && (
              <>
                <Pesan>Sepuluh sikap bawaan sekolah diatur operator. Wali kelas bisa menambah sikap khusus untuk kelasnya.</Pesan>
                {(boleh || isAdmin) && (
                  <div className="baris-tombol">
                    {boleh && <button className="tombol utama kecil" onClick={() => setForm({ teks: "", aktif: true })}><Plus size={18} /> Sikap untuk kelas ini</button>}
                    {isAdmin && <button className="tombol kedua kecil" onClick={() => setForm({ teks: "", aktif: true, rombel_id: null })}><Plus size={18} /> Sikap bawaan sekolah</button>}
                  </div>
                )}
                <div className="daftar-menu">
                  {(templat.data ?? []).map((x) => (
                    <div key={x.id} className="kartu" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
                      <span style={{ flex: 1, fontWeight: 600, opacity: x.aktif ? 1 : 0.5 }}>{x.teks}</span>
                      <span className={"lencana " + (x.rombel_id ? "biru" : "abu")}>{x.rombel_id ? "Kelas ini" : "Sekolah"}</span>
                      {!x.aktif && <span className="lencana oranye">Mati</span>}
                      {bolehUbahTemplat(x) && <button className="tombol-ikon" aria-label={`Ubah ${x.teks}`} onClick={() => setForm(x)}><Pencil size={18} /></button>}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>
      {form && (
        <Lembar judul={form.id ? "Ubah sikap" : form.rombel_id === null ? "Sikap bawaan sekolah" : "Sikap untuk kelas ini"} tutup={() => setForm(null)}
          kaki={<>{form.id && <button className="tombol bahaya" onClick={hapusTemplat}><Trash2 size={18} /> Hapus</button>}<button className="tombol kedua" onClick={() => setForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpanTemplat}><Save size={18} /> Simpan</button></>}>
          <Isian label="Sikap" value={form.teks ?? ""} onChange={(e) => setForm({ ...form, teks: e.target.value })} placeholder="contoh: Rajin membaca di pojok baca" />
          <label className="saklar"><input type="checkbox" checked={form.aktif ?? true} onChange={(e) => setForm({ ...form, aktif: e.target.checked })} />Tampil di layar Catat</label>
        </Lembar>
      )}
    </>
  );
}
