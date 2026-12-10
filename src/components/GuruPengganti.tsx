import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, MessageCircle, Plus, Save, UserCheck, UserPlus, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { bukaWa, salamPembuka } from "../lib/wa";
import { useSekolah } from "../lib/data";
import { usePengguna } from "../lib/data";
import { supabase, pesanGalat } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { hariIni } from "../lib/tanggal";
import type { AksesPengganti, Rombel } from "../lib/types";
import { Isian, Lembar, Pesan, Pilihan, useToast } from "./ui";

/** Kartu guru pengganti untuk satu kelas: tunjuk, lihat, batalkan. */
export function GuruPengganti({ r }: { r: Rombel }) {
  const qc = useQueryClient();
  const { kabar, tanya } = useToast();
  const guru = usePengguna();
  const q = useQuery({
    queryKey: ["pengganti", r.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("akses_pengganti").select("*").eq("rombel_id", r.id).eq("dibatalkan", false)
        .gte("selesai", hariIni()).order("mulai");
      if (error) throw error;
      return (data ?? []) as AksesPengganti[];
    },
  });
  const sekolah = useSekolah();
  const kodeQ = useQuery({
    queryKey: ["kode_pengganti", r.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("kode_pengganti").select("id, kode, mulai, selesai, berlaku_sampai, dipakai_oleh, alasan")
        .eq("rombel_id", r.id).eq("dibatalkan", false).is("dipakai_oleh", null).gt("berlaku_sampai", new Date().toISOString()).order("dibuat_pada", { ascending: false });
      if (error) throw error;
      return (data ?? []) as { id: string; kode: string; mulai: string; selesai: string; berlaku_sampai: string; alasan: string | null }[];
    },
  });
  const [kodeForm, setKodeForm] = useState<{ mulai: string; selesai: string; alasan: string; guru_id: string } | null>(null);
  const [kodeBaru, setKodeBaru] = useState<{ kode: string; mulai: string; selesai: string; guru_id: string } | null>(null);
  const teksMinta = (kode: string | null, mulai: string, selesai: string, guruId?: string) => {
    const g = guru.data?.find((x) => x.id === guruId);
    return [
      `${salamPembuka()}${g ? ` ${g.nama.split(",")[0]}` : ""}.`,
      `Mohon bantuan menjadi guru pengganti kelas ${r.nama} pada ${tanggalPanjang(mulai)}${selesai !== mulai ? ` sampai ${tanggalPanjang(selesai)}` : ""}.`,
      kode ? `Kode akses SIDIANRI: *${kode}*\nBuka sidianri.vercel.app → Beranda → "Punya kode guru pengganti?", lalu masukkan kode itu (berlaku 24 jam, sekali pakai).`
        : "Akses kelas sudah saya buka di SIDIANRI untuk Bapak/Ibu (absensi dan jurnal).",
      `Terima kasih.${sekolah.data ? `\n— ${sekolah.data.nama}` : ""}`,
    ].join("\n\n");
  };
  async function buatKode() {
    if (!kodeForm) return;
    if (kodeForm.selesai < kodeForm.mulai) return kabar("Tanggal selesai harus sesudah tanggal mulai", "salah");
    const { data, error } = await supabase.rpc("buat_kode_pengganti", { p_rombel: r.id, p_mulai: kodeForm.mulai, p_selesai: kodeForm.selesai, p_alasan: kodeForm.alasan || null });
    if (error) return kabar(pesanGalat(error), "salah");
    setKodeBaru({ kode: data as string, mulai: kodeForm.mulai, selesai: kodeForm.selesai, guru_id: kodeForm.guru_id });
    setKodeForm(null);
    qc.invalidateQueries({ queryKey: ["kode_pengganti", r.id] });
  }
  async function batalKode(id: string) {
    const { error } = await supabase.from("kode_pengganti").update({ dibatalkan: true }).eq("id", id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["kode_pengganti", r.id] });
  }
  const [buka, setBuka] = useState(false);
  const [d, setD] = useState({ guru_id: "", mulai: hariIni(), selesai: hariIni(), alasan: "" });
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "–";

  async function simpan() {
    if (!d.guru_id) return kabar("Pilih guru pengganti", "salah");
    if (d.selesai < d.mulai) return kabar("Tanggal selesai harus sesudah tanggal mulai", "salah");
    const { error } = await supabase.from("akses_pengganti").insert({ rombel_id: r.id, ...d, alasan: d.alasan.trim() || null });
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengganti", r.id] });
    setBuka(false);
    kabar(`${nama(d.guru_id)} menjadi guru pengganti kelas ${r.nama}`);
  }

  async function batal(a: AksesPengganti) {
    if (!(await tanya({ judul: "Batalkan guru pengganti?", isi: `${nama(a.guru_id)} tidak lagi bisa mengisi absensi dan jurnal kelas ${r.nama}.`, ya: "Batalkan", bahaya: true }))) return;
    const { error } = await supabase.from("akses_pengganti").update({ dibatalkan: true }).eq("id", a.id);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["pengganti", r.id] });
  }

  return (
    <div className="kartu" style={{ gap: 8 }}>
      <div className="kartu-judul">
        <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><UserCheck size={20} color="var(--biru)" /> Guru pengganti</h2>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="tombol kedua kecil" onClick={() => setKodeForm({ mulai: hariIni(), selesai: hariIni(), alasan: "", guru_id: "" })}><KeyRound size={16} /> Kode</button>
          <button className="tombol kedua kecil" onClick={() => setBuka(true)}><UserPlus size={18} /> Tunjuk</button>
        </div>
      </div>
      {(kodeQ.data ?? []).map((k) => (
        <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
          <div style={{ flex: 1 }}>
            <div className="tebal" style={{ letterSpacing: 3, fontSize: 18 }}>{k.kode}</div>
            <div className="kecil-teks redup">Belum dipakai · untuk {tanggalPanjang(k.mulai)}{k.selesai !== k.mulai ? ` – ${tanggalPanjang(k.selesai)}` : ""} · berlaku sampai {new Date(k.berlaku_sampai).toLocaleString("id-ID", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}</div>
          </div>
          <button className="tombol-ikon wa" style={{ width: 44, height: 44 }} aria-label="Kirim kode lewat WhatsApp" onClick={() => bukaWa(teksMinta(k.kode, k.mulai, k.selesai))}><MessageCircle size={18} /></button>
          <button className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Batalkan kode" onClick={() => batalKode(k.id)}><X size={18} /></button>
        </div>
      ))}
      {(q.data ?? []).length === 0 ? (
        <p className="redup kecil-teks">Bila berhalangan, tunjuk guru lain untuk mengisi absensi dan jurnal kelas ini sementara. Nilai dan rapor tetap hanya oleh wali kelas.</p>
      ) : (q.data ?? []).map((a) => (
        <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, borderTop: "1px solid var(--garis)", paddingTop: 8 }}>
          <div style={{ flex: 1 }}>
            <div className="tebal">{nama(a.guru_id)}</div>
            <div className="kecil-teks redup">{tanggalPanjang(a.mulai)}{a.selesai !== a.mulai ? ` – ${tanggalPanjang(a.selesai)}` : ""}{a.alasan ? ` · ${a.alasan}` : ""}</div>
          </div>
          <button className="tombol-ikon wa" style={{ width: 44, height: 44 }} aria-label="Kabari lewat WhatsApp"
            onClick={() => bukaWa(teksMinta(null, a.mulai, a.selesai, a.guru_id), guru.data?.find((g) => g.id === a.guru_id)?.no_wa)}><MessageCircle size={18} /></button>
          <button className="tombol-ikon" style={{ width: 44, height: 44, background: "var(--merah-muda)", color: "var(--merah)" }} aria-label="Batalkan pengganti" onClick={() => batal(a)}><X size={18} /></button>
        </div>
      ))}
      {kodeForm && (
        <Lembar judul={`Kode guru pengganti kelas ${r.nama}`} tutup={() => setKodeForm(null)}
          kaki={<><button className="tombol kedua" onClick={() => setKodeForm(null)}><X size={18} /> Batal</button><button className="tombol utama" onClick={buatKode}><Plus size={18} /> Buat kode</button></>}>
          <Pesan>Kode 6 angka berlaku 24 jam dan hanya bisa dipakai satu guru. Guru yang memasukkan kode bisa mengisi absensi dan jurnal kelas ini pada tanggal di bawah.</Pesan>
          <div className="kisi-isian dua">
            <Isian label="Mulai" type="date" value={kodeForm.mulai} onChange={(e) => setKodeForm({ ...kodeForm, mulai: e.target.value })} />
            <Isian label="Sampai" type="date" value={kodeForm.selesai} onChange={(e) => setKodeForm({ ...kodeForm, selesai: e.target.value })} />
          </div>
          <Isian label="Alasan (opsional)" value={kodeForm.alasan} onChange={(e) => setKodeForm({ ...kodeForm, alasan: e.target.value })} placeholder="contoh: diklat, sakit" />
          <Pilihan label="Kirim ke guru (opsional)" nilai={kodeForm.guru_id} ubah={(v) => setKodeForm({ ...kodeForm, guru_id: v })} kosong="— Pilih nanti di WhatsApp —"
            pilihan={(guru.data ?? []).filter((g) => g.aktif && g.id !== r.wali_kelas_id).map((g) => ({ nilai: g.id, label: g.nama + (g.no_wa ? "" : " (belum ada no. WA)") }))} />
        </Lembar>
      )}
      {kodeBaru && (
        <Lembar judul="Kode siap dibagikan" tutup={() => setKodeBaru(null)}
          kaki={<><button className="tombol kedua" onClick={() => setKodeBaru(null)}><X size={18} /> Tutup</button>
            <button className="tombol wa" onClick={() => bukaWa(teksMinta(kodeBaru.kode, kodeBaru.mulai, kodeBaru.selesai, kodeBaru.guru_id), guru.data?.find((g) => g.id === kodeBaru.guru_id)?.no_wa)}>
              <MessageCircle size={20} /> Kirim lewat WhatsApp</button></>}>
          <div style={{ textAlign: "center", fontSize: 44, fontWeight: 800, letterSpacing: 10, color: "var(--biru-tua)", padding: "8px 0" }}>{kodeBaru.kode}</div>
          <p className="kecil-teks redup" style={{ textAlign: "center" }}>Berlaku 24 jam, sekali pakai. Bisa juga dibacakan langsung.</p>
        </Lembar>
      )}
      {buka && (
        <Lembar judul={`Guru pengganti kelas ${r.nama}`} tutup={() => setBuka(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBuka(false)}><X size={18} /> Batal</button><button className="tombol utama" onClick={simpan}><Save size={18} /> Simpan</button></>}>
          <Pilihan label="Guru pengganti" nilai={d.guru_id} ubah={(v) => setD({ ...d, guru_id: v })} kosong="— Pilih guru —"
            pilihan={(guru.data ?? []).filter((g) => g.aktif && g.id !== r.wali_kelas_id).map((g) => ({ nilai: g.id, label: g.nama }))} />
          <div className="kisi-isian dua">
            <Isian label="Mulai" type="date" value={d.mulai} onChange={(e) => setD({ ...d, mulai: e.target.value })} />
            <Isian label="Sampai" type="date" value={d.selesai} onChange={(e) => setD({ ...d, selesai: e.target.value })} />
          </div>
          <Isian label="Alasan (opsional)" value={d.alasan} onChange={(e) => setD({ ...d, alasan: e.target.value })} placeholder="contoh: diklat, sakit" />
        </Lembar>
      )}
    </div>
  );
}

/** Guru memasukkan kode 6 angka dari wali kelas untuk menjadi guru pengganti sementara. */
export function MasukkanKodePengganti() {
  const { muatUlang } = useAuth();
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [buka, setBuka] = useState(false);
  const [kode, setKode] = useState("");
  const [proses, setProses] = useState(false);
  async function kirim() {
    if (!/^\d{6}$/.test(kode)) return kabar("Kode terdiri dari 6 angka", "salah");
    setProses(true);
    const { data, error } = await supabase.rpc("pakai_kode_pengganti", { p_kode: kode });
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    const h = data as { galat?: string; kelas?: string; mulai?: string; selesai?: string };
    if (h.galat) return kabar(h.galat, "salah");
    await muatUlang();
    qc.invalidateQueries();
    setBuka(false);
    setKode("");
    kabar(`Anda guru pengganti kelas ${h.kelas} sampai ${tanggalPanjang(h.selesai)}. Buka Absensi atau Jurnal.`);
  }
  return (
    <>
      <button className="tombol tipis" style={{ alignSelf: "flex-start" }} onClick={() => setBuka(true)}><KeyRound size={18} /> Punya kode guru pengganti?</button>
      {buka && (
        <Lembar judul="Masukkan kode guru pengganti" tutup={() => setBuka(false)}
          kaki={<><button className="tombol kedua" onClick={() => setBuka(false)}><X size={18} /> Batal</button><button className="tombol utama" disabled={proses} onClick={kirim}><KeyRound size={18} /> {proses ? "Memeriksa…" : "Pakai kode"}</button></>}>
          <Pesan>Kode 6 angka diberikan wali kelas yang berhalangan. Setelah dipakai, Anda bisa mengisi absensi dan jurnal kelas itu sementara.</Pesan>
          <input inputMode="numeric" autoFocus value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label="Kode 6 angka" placeholder="••••••"
            style={{ fontSize: 36, fontWeight: 800, letterSpacing: 12, textAlign: "center", minHeight: 64, borderRadius: 14, border: "2px solid var(--garis)" }} />
        </Lembar>
      )}
    </>
  );
}
