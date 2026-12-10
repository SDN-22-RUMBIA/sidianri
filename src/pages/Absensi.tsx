import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { GuruPengganti } from "../components/GuruPengganti";
import { bukaWa, nomorOrtu, salamPembuka } from "../lib/wa";
import { CalendarDays, Printer, Check, ChevronLeft, ChevronRight, ClipboardCheck, Download, WifiOff } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useAbsensi, useHariLibur, useSekolah } from "../lib/data";
import { useIsiKelas, useKelasSaya } from "../lib/kelas";
import { barisMenunggu, simpanAtauAntre } from "../lib/antrean";
import { akhirBulan, awalBulan, geser, hariEfektif, hariIni, keDate } from "../lib/tanggal";
const tanggalPendek = (t: string) => { const [y, m, d] = t.split("-").map(Number); return `${d} ${["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"][m - 1]} ${y}`; };
import { tanggalPanjang } from "../lib/format";
import { pesanGalat } from "../lib/supabase";
import { unduhExcel } from "../lib/excel";
import type { StatusHadir } from "../lib/types";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan, useDaring, useToast } from "../components/ui";

const OPSI: { k: StatusHadir; label: string; warna: string; teks: string }[] = [
  { k: "H", label: "Hadir", warna: "#1E8E4F", teks: "#14693A" },
  { k: "S", label: "Sakit", warna: "#1E5AA8", teks: "#1E5AA8" },
  { k: "I", label: "Izin", warna: "#B05A00", teks: "#8A4B00" },
  { k: "A", label: "Alpa", warna: "#C62828", teks: "#A11D1D" },
];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export default function Absensi() {
  const { isAdmin, isPimpinan } = useAuth();
  const [cariParam] = useSearchParams();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const daring = useDaring();
  const sekolah = useSekolah();
  const libur = useHariLibur();
  const { daftar, semester, isWali, isPengganti, memuat, arsip } = useKelasSaya({ arsip: true });
  const pilihan = daftar.filter((r) => isWali(r) || isPengganti(r));
  const lihatSaja = !pilihan.length;
  const kelas = lihatSaja ? daftar : pilihan;
  const [rid, setRid] = useState("");
  const [tab, setTab] = useState<"harian" | "rekap" | "pengganti">(cariParam.get("tab") === "pengganti" ? "pengganti" : cariParam.get("tab") === "rekap" ? "rekap" : "harian");
  const [tanggal, setTanggal] = useState(hariIni());
  const [bulan, setBulan] = useState(hariIni().slice(0, 7));
  // rekap: bulanan (bawaan), pekanan, triwulan, semester, atau rentang bebas
  const [jenisRekap, setJenisRekap] = useState<"bulan" | "pekan" | "triwulan" | "semester" | "rentang">("bulan");
  const [tglPekan, setTglPekan] = useState(hariIni());
  const [rentang, setRentang] = useState({ dari: awalBulan(hariIni()), sampai: hariIni() });
  const [isian, setIsian] = useState<Record<string, StatusHadir>>({});
  const [ubah, setUbah] = useState(false);
  const [status, setStatus] = useState<"" | "terkirim" | "antre">("");

  useEffect(() => { if (kelas.length && !kelas.some((x) => x.id === rid)) setRid(kelas[0].id); }, [kelas, rid]);
  // arsip: hanya rekap, mulai dari bulan terakhir semester itu
  useEffect(() => {
    if (!arsip || !semester) return;
    setTab("rekap");
    setBulan((semester.tanggal_selesai ?? semester.tanggal_mulai ?? hariIni()).slice(0, 7));
  }, [arsip, semester?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = daftar.find((x) => x.id === rid);
  const teksTidakHadir = (nama: string, st: StatusHadir) => {
    const ket = st === "S" ? "sakit" : st === "I" ? "izin" : "tidak hadir tanpa keterangan";
    const penutup = st === "S" ? "Semoga Ananda lekas sembuh dan bisa kembali belajar." : st === "A" ? "Mohon kabar dari Bapak/Ibu mengenai keadaan Ananda." : "Terima kasih atas pemberitahuannya.";
    return `${salamPembuka()} Bapak/Ibu orang tua/wali Ananda ${nama}.\n\nKami sampaikan bahwa pada ${tanggalPanjang(tanggal, true)} Ananda tercatat *${ket}* di kelas ${r?.nama ?? ""}. ${penutup}\n\nTerima kasih.\nWali kelas ${r?.nama ?? ""}${sekolah.data ? `, ${sekolah.data.nama}` : ""}`;
  };
  const boleh = Boolean(r && (isAdmin || isWali(r) || isPengganti(r)));
  const isi = useIsiKelas(r);

  const batasRekap = useMemo(() => {
    if (jenisRekap === "pekan") {
      const d = keDate(tglPekan); const senin = geser(tglPekan, -((d.getDay() + 6) % 7));
      return { dari: senin, sampai: geser(senin, 6), label: `pekan ${tanggalPendek(senin)} – ${tanggalPendek(geser(senin, 5))}` };
    }
    if (jenisRekap === "triwulan") {
      const [y, m] = bulan.split("-").map(Number);
      const akhirM = new Date(y, m + 1, 0); const sampai = `${akhirM.getFullYear()}-${String(akhirM.getMonth() + 1).padStart(2, "0")}-${String(akhirM.getDate()).padStart(2, "0")}`;
      return { dari: `${bulan}-01`, sampai, label: `triwulan ${BULAN[m - 1]} – ${BULAN[(m + 1) % 12]} ${akhirM.getFullYear()}` };
    }
    if (jenisRekap === "semester" && semester) return { dari: semester.tanggal_mulai ?? `${bulan}-01`, sampai: semester.tanggal_selesai ?? hariIni(), label: `semester ${semester.nomor}` };
    if (jenisRekap === "rentang") return { dari: rentang.dari, sampai: rentang.sampai, label: `${tanggalPendek(rentang.dari)} – ${tanggalPendek(rentang.sampai)}` };
    const [y, m] = bulan.split("-").map(Number);
    return { dari: `${bulan}-01`, sampai: akhirBulan(`${bulan}-01`), label: `${BULAN[m - 1]} ${y}` };
  }, [jenisRekap, tglPekan, bulan, semester, rentang]);
  const awal = tab !== "rekap" ? awalBulan(tanggal) : batasRekap.dari;
  const akhir = tab !== "rekap" ? akhirBulan(tanggal) : batasRekap.sampai;
  const bolehPengganti = Boolean(r && (isPimpinan || r && isWali(r)));
  const absen = useAbsensi(rid, awal, akhir);
  const setLibur = useMemo(() => new Set((libur.data ?? []).map((l) => l.tanggal)), [libur.data]);
  const hariSekolah = sekolah.data?.hari_sekolah ?? 6;

  // gabungkan data server dengan yang masih menunggu di HP
  const dataHari = useMemo(() => {
    const m = new Map<string, StatusHadir>();
    (absen.data ?? []).filter((a) => a.tanggal === tanggal).forEach((a) => m.set(a.siswa_id, a.status));
    barisMenunggu("absensi_harian").filter((b) => b.rombel_id === rid && b.tanggal === tanggal)
      .forEach((b) => m.set(b.siswa_id as string, b.status as StatusHadir));
    return m;
  }, [absen.data, tanggal, rid, status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const awalIsian: Record<string, StatusHadir> = {};
    isi.murid.forEach((s) => (awalIsian[s.id] = dataHari.get(s.id) ?? "H"));
    setIsian(awalIsian);
    setUbah(false);
  }, [dataHari, isi.murid]);
  useEffect(() => setStatus(""), [tanggal, rid]);

  const sudahDiisi = dataHari.size > 0;
  const hariIniIso = hariIni();
  const libur_ = setLibur.has(tanggal) ? libur.data?.find((l) => l.tanggal === tanggal)?.keterangan : null;
  const minggu = keDate(tanggal).getDay() === 0 || (hariSekolah === 5 && keDate(tanggal).getDay() === 6);

  // tanggal efektif bulan ini (sampai hari ini) yang belum diisi
  const tertunda = useMemo(() => {
    if (!semester?.tanggal_mulai) return [];
    const dari = awalBulan(tanggal) < semester.tanggal_mulai ? semester.tanggal_mulai : awalBulan(tanggal);
    const sampai = [akhirBulan(tanggal), hariIniIso, semester.tanggal_selesai ?? "9999-12-31"].sort()[0];
    const terisi = new Set((absen.data ?? []).map((a) => a.tanggal));
    barisMenunggu("absensi_harian").filter((b) => b.rombel_id === rid).forEach((b) => terisi.add(b.tanggal as string));
    return hariEfektif(dari, sampai, hariSekolah, setLibur).filter((t) => !terisi.has(t));
  }, [semester, tanggal, absen.data, setLibur, hariSekolah, rid, hariIniIso, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const hitung = (k: StatusHadir) => Object.values(isian).filter((v) => v === k).length;

  async function simpan() {
    if (!r) return;
    const baris = isi.murid.map((s) => ({ siswa_id: s.id, rombel_id: r.id, tanggal, status: isian[s.id] ?? "H" }));
    try {
      const hasil = await simpanAtauAntre("absensi_harian", baris, "siswa_id,tanggal", `Absensi ${r.nama} ${tanggal}`);
      setStatus(hasil);
      setUbah(false);
      if (hasil === "terkirim") {
        qc.invalidateQueries({ queryKey: ["absensi_harian", rid] });
        kabar("Absensi tersimpan");
      } else {
        kabar("Tersimpan di HP, terkirim otomatis saat ada sinyal", "info");
      }
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    }
  }

  // ── Rekap (hanya hari efektif: absen yang terlanjur terisi di hari libur tidak dihitung) ──
  const efektifBulan = useMemo(() => {
    const sampai = [batasRekap.sampai, hariIniIso].sort()[0];
    return batasRekap.dari > sampai ? [] : hariEfektif(batasRekap.dari, sampai, hariSekolah, setLibur);
  }, [batasRekap, hariSekolah, setLibur, hariIniIso]);
  const setEfektif = useMemo(() => new Set(efektifBulan), [efektifBulan]);
  const rekap = useMemo(() => isi.murid.map((s) => {
    const milik = (absen.data ?? []).filter((a) => a.siswa_id === s.id && setEfektif.has(a.tanggal));
    const n = (k: StatusHadir) => milik.filter((a) => a.status === k).length;
    return { s, H: n("H"), S: n("S"), I: n("I"), A: n("A"), total: milik.length };
  }), [isi.murid, absen.data, setEfektif]);
  const hariTerisi = new Set((absen.data ?? []).map((a) => a.tanggal).filter((t) => setEfektif.has(t))).size;

  async function unduhRekap() {
    await unduhExcel(`Rekap absensi ${r?.nama} ${batasRekap.label}`.replace(/[/\\:]/g, "-"), [{
      nama: "Rekap",
      kolom: [
        { judul: "No", kunci: "no", lebar: 6 }, { judul: "Nama murid", kunci: "nama", lebar: 32 }, { judul: "NISN", kunci: "nisn", lebar: 14 },
        { judul: "Hadir", kunci: "H", lebar: 8 }, { judul: "Sakit", kunci: "S", lebar: 8 }, { judul: "Izin", kunci: "I", lebar: 8 },
        { judul: "Alpa", kunci: "A", lebar: 8 }, { judul: "% hadir", kunci: "persen", lebar: 10 },
      ],
      data: rekap.map((x) => ({ no: x.s.no_absen ?? "", nama: x.s.nama, nisn: x.s.nisn ?? "", H: x.H, S: x.S, I: x.I, A: x.A, persen: x.total ? Math.round((x.H / x.total) * 100) + "%" : "" })),
    }], [`Kelas ${r?.nama}, ${batasRekap.label} (${batasRekap.dari} s.d. ${batasRekap.sampai}). Hari efektif sampai hari ini: ${efektifBulan.length}; hari yang sudah diabsen: ${hariTerisi}.`]);
  }

  if (memuat) return <><KepalaHalaman judul="Absensi" /><Memuat /></>;

  return (
    <>
      <KepalaHalaman judul={r ? `Absensi Kelas ${r.nama}` : "Absensi"} sub={tab === "harian" ? tanggalPanjang(tanggal, true) : tab === "pengganti" ? "Guru pengganti" : undefined} />
      <main className="isi">
        {kelas.length === 0 ? (
          <div className="kartu"><Kosong ikon={ClipboardCheck} judul="Belum ada kelas" ket="Absensi harian diisi oleh wali kelas." /></div>
        ) : (
          <>
            {kelas.length > 1 && <Pilihan label="Kelas" nilai={rid} ubah={setRid} pilihan={kelas.map((x) => ({ nilai: x.id, label: "Kelas " + x.nama }))} />}
            <div className="pilih-chip" role="tablist" data-tur="tab-absensi">
              {!arsip && <button role="tab" aria-selected={tab === "harian"} className={"chip" + (tab === "harian" ? " terpilih" : "")} onClick={() => setTab("harian")}>Isi harian</button>}
              <button role="tab" aria-selected={tab === "rekap"} className={"chip" + (tab === "rekap" ? " terpilih" : "")} onClick={() => setTab("rekap")}>Rekap</button>
              {bolehPengganti && !arsip && <button role="tab" aria-selected={tab === "pengganti"} className={"chip" + (tab === "pengganti" ? " terpilih" : "")} onClick={() => setTab("pengganti")}>Guru pengganti</button>}
            </div>

            {tab === "pengganti" && r && bolehPengganti && (
              <>
                <Pesan>Berhalangan hadir? Buat <strong>kode 6 angka</strong> lalu kirim ke guru pengganti lewat WhatsApp, atau <strong>tunjuk</strong> langsung guru dari daftar. Guru pengganti bisa mengisi absensi dan jurnal kelas ini sementara; nilai dan rapor tetap hanya oleh wali kelas.</Pesan>
                <GuruPengganti r={r} />
              </>
            )}

            {tab === "harian" && (
              <>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button className="tombol-ikon" aria-label="Hari sebelumnya" onClick={() => setTanggal(geser(tanggal, -1))}><ChevronLeft /></button>
                  <label className="isian" style={{ flex: 1 }}>
                    <input type="date" value={tanggal} max={hariIniIso} onChange={(e) => e.target.value && setTanggal(e.target.value)} aria-label="Tanggal absensi" />
                  </label>
                  <button className="tombol-ikon" aria-label="Hari berikutnya" disabled={tanggal >= hariIniIso} onClick={() => setTanggal(geser(tanggal, 1))}><ChevronRight /></button>
                </div>
                {!daring && (
                  <Pesan jenis="peringatan"><WifiOff size={16} style={{ display: "none" }} />Sedang offline. Absensi tetap tersimpan di HP dan terkirim otomatis saat ada sinyal.</Pesan>
                )}
                {(libur_ || minggu) && <Pesan jenis="peringatan">{libur_ ? `Hari libur: ${libur_}.` : "Hari ini bukan hari sekolah."} Absensi tidak perlu diisi.</Pesan>}
                {lihatSaja && <Pesan>Absensi harian diisi wali kelas. Anda hanya dapat melihat.</Pesan>}
                {r && isPengganti(r) && <Pesan>Anda bertugas sebagai guru pengganti di kelas ini.</Pesan>}
                {tertunda.length > 0 && boleh && (
                  <div className="kartu" style={{ background: "#FFF6D6", gap: 8 }}>
                    <div className="tebal" style={{ display: "flex", gap: 8, alignItems: "center" }}><CalendarDays size={20} color="#A85F00" /> Isi data yang tertunda ({tertunda.length} hari)</div>
                    <div className="pilih-chip">
                      {tertunda.slice(-8).map((t) => (
                        <button key={t} className={"chip" + (t === tanggal ? " terpilih" : "")} onClick={() => setTanggal(t)}>
                          {tanggalPanjang(t, true).replace(/ \d{4}$/, "").replace(/^(\w+),/, (_m, h: string) => h.slice(0, 3) + ",")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 8 }}>
                  {OPSI.map((o) => (
                    <div key={o.k} className="kartu" style={{ padding: "8px 4px", gap: 0, textAlign: "center", alignItems: "center" }}>
                      <span style={{ fontSize: 24, fontWeight: 800, color: o.teks }}>{hitung(o.k)}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: o.teks }}>{o.label}</span>
                    </div>
                  ))}
                </div>
                {isi.memuat || absen.isLoading ? <Memuat /> : isi.murid.length === 0 ? <Kosong ikon={ClipboardCheck} judul="Kelas ini belum punya murid" /> : (
                  <div className="daftar-menu">
                    {isi.murid.map((s, i) => (
                      <div key={s.id} className="kartu" data-tur={i === 0 ? "absen-murid" : undefined} style={{ padding: 12, gap: 10 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <span className="inisial" style={{ width: 32, height: 32, fontSize: 14 }}>{s.no_absen ?? i + 1}</span>
                          <span className="tebal" style={{ fontSize: 17, flex: 1 }}>{s.nama}</span>
                          {sudahDiisi && !ubah && isian[s.id] && isian[s.id] !== "H" && (
                            <button className="tombol-ikon wa" aria-label={`Kabari orang tua ${s.nama} lewat WhatsApp`} title={nomorOrtu(s) ? "Kabari orang tua" : "Nomor orang tua belum ada; pilih kontak di WhatsApp"}
                              style={{ width: 40, height: 40 }}
                              onClick={() => bukaWa(teksTidakHadir(s.nama_panggilan || s.nama, isian[s.id] as StatusHadir), nomorOrtu(s))}><MessageCircle size={18} /></button>
                          )}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 6, background: "var(--latar)", borderRadius: 12, padding: 4 }}>
                          {OPSI.map((o) => {
                            const pilih = isian[s.id] === o.k;
                            return (
                              <button key={o.k} disabled={!boleh} aria-pressed={pilih}
                                onClick={() => { setIsian({ ...isian, [s.id]: o.k }); setUbah(true); setStatus(""); }}
                                style={{
                                  minHeight: 46, borderRadius: 10, border: 0, fontWeight: 700, fontSize: 15, cursor: boleh ? "pointer" : "default",
                                  background: pilih ? o.warna : "transparent", color: pilih ? "#fff" : "#4A5D80",
                                  boxShadow: pilih ? "0 2px 6px rgba(14,42,87,.18)" : "none",
                                }}>
                                {o.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {boleh && isi.murid.length > 0 && (
                  <div style={{ position: "sticky", bottom: "calc(84px + env(safe-area-inset-bottom))", background: "var(--latar)", padding: "8px 0", display: "flex", flexDirection: "column", gap: 6 }}>
                    {status && !ubah && (
                      <div style={{ textAlign: "center", fontWeight: 700, color: "var(--hijau-teks)", display: "flex", justifyContent: "center", gap: 6, alignItems: "center" }}>
                        <Check size={18} /> {status === "terkirim" ? "Absensi tersimpan" : "Tersimpan di HP · menunggu dikirim"}
                      </div>
                    )}
                    {!status && sudahDiisi && !ubah && <div style={{ textAlign: "center" }} className="redup kecil-teks">Absensi tanggal ini sudah diisi. Ubah lalu simpan ulang bila perlu.</div>}
                    <button className="tombol utama penuh" data-tur="absen-simpan" onClick={simpan} style={{ minHeight: 56, fontSize: 18 }}>
                      {sudahDiisi && !ubah ? "Simpan ulang absensi" : "Simpan absensi"}
                    </button>
                  </div>
                )}
              </>
            )}

            {tab === "rekap" && (
              <>
                <div className="pilih-chip">
                  {([["bulan", "Bulanan"], ["pekan", "Pekanan"], ["triwulan", "Triwulan"], ["semester", "Semester"], ["rentang", "Rentang tanggal"]] as const).map(([k, l]) => (
                    <button key={k} className={"chip" + (jenisRekap === k ? " terpilih" : "")} onClick={() => setJenisRekap(k)}>{l}</button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
                  {(jenisRekap === "bulan" || jenisRekap === "triwulan") && (
                    <label className="isian" style={{ flex: "1 1 200px", minWidth: 0 }}>
                      <span>{jenisRekap === "bulan" ? "Bulan" : "Mulai bulan"}</span>
                      <input type="month" value={bulan} max={hariIniIso.slice(0, 7)} onChange={(e) => e.target.value && setBulan(e.target.value)} />
                    </label>
                  )}
                  {jenisRekap === "pekan" && (
                    <label className="isian" style={{ flex: "1 1 200px", minWidth: 0 }}>
                      <span>Tanggal di pekan itu</span>
                      <input type="date" value={tglPekan} max={hariIniIso} onChange={(e) => e.target.value && setTglPekan(e.target.value)} />
                    </label>
                  )}
                  {jenisRekap === "rentang" && (<>
                    <label className="isian" style={{ flex: "1 1 140px", minWidth: 0 }}><span>Dari</span>
                      <input type="date" value={rentang.dari} max={rentang.sampai} onChange={(e) => e.target.value && setRentang({ ...rentang, dari: e.target.value })} /></label>
                    <label className="isian" style={{ flex: "1 1 140px", minWidth: 0 }}><span>Sampai</span>
                      <input type="date" value={rentang.sampai} min={rentang.dari} onChange={(e) => e.target.value && setRentang({ ...rentang, sampai: e.target.value })} /></label>
                  </>)}
                  <div style={{ display: "flex", gap: 8, flex: "1 1 220px" }}>
                    <button className="tombol kedua" style={{ flex: 1 }} onClick={unduhRekap} disabled={!rekap.length}><Download size={20} /> Excel</button>
                    <Link className="tombol kedua" style={{ flex: 1 }} to={`/cetak?kelas=${rid}&jenis=hadir&bulan=${jenisRekap === "bulan" ? bulan : batasRekap.dari.slice(0, 7)}`}><Printer size={20} /> Cetak</Link>
                  </div>
                </div>
                <Pesan>Rekap {batasRekap.label}. Hari efektif sampai hari ini: <strong>{efektifBulan.length}</strong>. Hari yang sudah diabsen: <strong>{hariTerisi}</strong>.</Pesan>
                {absen.isLoading ? <Memuat /> : (
                  <div className="bungkus-tabel">
                    <table className="tabel">
                      <thead><tr><th>No</th><th>Nama</th><th className="angka">H</th><th className="angka">S</th><th className="angka">I</th><th className="angka">A</th><th className="angka">% hadir</th></tr></thead>
                      <tbody>
                        {rekap.map((x, i) => (
                          <tr key={x.s.id}>
                            <td>{x.s.no_absen ?? i + 1}</td><td>{x.s.nama}</td>
                            <td className="angka">{x.H}</td><td className="angka">{x.S || "-"}</td><td className="angka">{x.I || "-"}</td>
                            <td className="angka" style={{ color: x.A ? "var(--merah)" : undefined, fontWeight: x.A ? 700 : 400 }}>{x.A || "-"}</td>
                            <td className="angka">{x.total ? Math.round((x.H / x.total) * 100) + "%" : "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
