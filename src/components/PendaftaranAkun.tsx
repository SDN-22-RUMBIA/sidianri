// Admin: pendaftaran akun guru yang menunggu persetujuan, plus pesan WhatsApp berisi data masuk.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, MessageCircle, UserCheck, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useSekolah } from "../lib/data";
import { kelolaPengguna, pesanGalat, supabase } from "../lib/supabase";
import { sandiAwal } from "../lib/sandi";
import { bukaWa, nomorWa, salamPembuka } from "../lib/wa";
import { LABEL_PERAN, SEMUA_PERAN, type Peran } from "../lib/types";
import { Isian, Lembar, Pesan, useToast } from "./ui";

export type Pendaftaran = {
  id: string; nama: string; email: string; username: string | null; nip: string | null; no_wa: string | null;
  peran_diminta: Peran[]; keterangan: string | null; status: "menunggu" | "disetujui" | "ditolak"; dibuat_pada: string;
};

export const ALAMAT_APP = typeof window !== "undefined" ? window.location.origin : "https://sidianri.vercel.app";

/** Pesan WhatsApp untuk guru: akun aktif + data masuk + sandi sementara. */
export function teksAkunAktif(o: { nama: string; email: string; username: string; sandi: string; sekolah?: string; ulang?: boolean }) {
  return [
    `${salamPembuka()}, Bapak/Ibu ${o.nama}.`,
    "",
    o.ulang
      ? `Kata sandi akun *SIDIANRI* Anda${o.sekolah ? ` di ${o.sekolah}` : ""} sudah diatur ulang.`
      : `Akun *SIDIANRI* Anda${o.sekolah ? ` di ${o.sekolah}` : ""} sudah *aktif* dan siap dipakai.`,
    "",
    `Alamat aplikasi: ${ALAMAT_APP}`,
    `Email: ${o.email}`,
    `Username: ${o.username}`,
    `Kata sandi sementara: ${o.sandi}`,
    "",
    "Setelah masuk, segera ganti kata sandi di menu *Akun → Ganti kata sandi*. Mohon tidak membagikan kata sandi kepada siapa pun.",
    "",
    "Terima kasih.",
    "Operator SIDIANRI",
  ].join("\n");
}

/** Kartu data masuk + tombol WhatsApp (dipakai setelah akun dibuat, disetujui, atau sandi diatur ulang). */
export function KartuDataMasuk({ nama, email, username, sandi, noWa, ulang }: { nama: string; email: string; username: string; sandi: string; noWa?: string | null; ulang?: boolean }) {
  const sekolah = useSekolah();
  const { kabar } = useToast();
  const teks = teksAkunAktif({ nama, email, username, sandi, sekolah: sekolah.data?.nama, ulang });
  return (
    <>
      <div className="kartu" style={{ fontSize: 17, gap: 4 }}>
        <div>Email: <strong>{email}</strong></div>
        <div>Username: <strong>{username}</strong></div>
        <div>Kata sandi sementara: <strong style={{ letterSpacing: 1 }}>{sandi}</strong></div>
      </div>
      <button className="tombol wa penuh" onClick={() => bukaWa(teks, noWa)}><MessageCircle size={20} /> Kirim ke WhatsApp {nama.split(",")[0]}</button>
      {!nomorWa(noWa) && <p className="kecil-teks redup" style={{ margin: 0 }}>Nomor WhatsApp guru belum ada; WhatsApp akan meminta Anda memilih kontak.</p>}
      <button className="tombol kedua penuh" onClick={() => { navigator.clipboard?.writeText(teks); kabar("Pesan tersalin", "berhasil"); }}>Salin pesan</button>
    </>
  );
}

function Setujui({ d, tutup }: { d: Pendaftaran; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [peran, setPeran] = useState<Peran[]>(d.peran_diminta.length ? d.peran_diminta : ["guru_mapel"]);
  const [username, setUsername] = useState(d.username ?? "");
  const [sandi, setSandi] = useState(sandiAwal());
  const [jadi, setJadi] = useState<null | { username: string }>(null);
  const setuju = useMutation({
    mutationFn: () => kelolaPengguna<{ ok: boolean; id: string; username: string }>({ aksi: "setujui_daftar", id: d.id, peran, username: username || null, sandi }),
    onSuccess: (r) => { setJadi({ username: r.username }); qc.invalidateQueries({ queryKey: ["pendaftaran_akun"] }); qc.invalidateQueries({ queryKey: ["profil"] }); },
    onError: (e) => kabar(pesanGalat(e), "salah"),
  });
  if (jadi) {
    return (
      <Lembar judul="Akun diaktifkan" tutup={tutup} kaki={<button className="tombol utama" onClick={tutup}>Selesai</button>}>
        <Pesan jenis="berhasil">Akun {d.nama} sudah aktif. Kirim data masuk ini lewat WhatsApp sebagai konfirmasi.</Pesan>
        <KartuDataMasuk nama={d.nama} email={d.email} username={jadi.username} sandi={sandi} noWa={d.no_wa} />
      </Lembar>
    );
  }
  return (
    <Lembar judul={`Setujui ${d.nama}`} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}>Batal</button>
        <button className="tombol utama" disabled={!peran.length || sandi.length < 8 || setuju.isPending} onClick={() => setuju.mutate()}><UserCheck size={20} /> {setuju.isPending ? "Mengaktifkan…" : "Aktifkan akun"}</button></>}>
      <div className="isian">
        <span>Peran</span>
        <div className="pilih-chip">
          {SEMUA_PERAN.map((p) => (
            <button type="button" key={p} className={"chip" + (peran.includes(p) ? " terpilih" : "")}
              onClick={() => setPeran(peran.includes(p) ? peran.filter((x) => x !== p) : [...peran, p])}>{LABEL_PERAN[p]}</button>
          ))}
        </div>
        <small>Diminta: {d.peran_diminta.map((p) => LABEL_PERAN[p]).join(", ") || "—"}. Kelas wali dan mapel diatur di Rombel dan Guru pengampu.</small>
      </div>
      <div className="kisi-isian dua">
        <Isian label="Username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))} bantuan="Kosongkan agar dibuat dari email" />
        <Isian label="Kata sandi sementara" value={sandi} onChange={(e) => setSandi(e.target.value)} bantuan="Minimal 8 karakter; guru diminta menggantinya" />
      </div>
    </Lembar>
  );
}

function Tolak({ d, tutup }: { d: Pendaftaran; tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const { profil } = useAuth();
  const [alasan, setAlasan] = useState("");
  const tolak = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("pendaftaran_akun").update({ status: "ditolak", alasan_tolak: alasan.trim() || null, diputuskan_oleh: profil?.id, diputuskan_pada: new Date().toISOString() }).eq("id", d.id);
      if (error) throw error;
    },
    onSuccess: () => { kabar("Pendaftaran ditolak"); qc.invalidateQueries({ queryKey: ["pendaftaran_akun"] }); tutup(); },
    onError: (e) => kabar(pesanGalat(e), "salah"),
  });
  return (
    <Lembar judul={`Tolak ${d.nama}?`} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol hapus" disabled={tolak.isPending} onClick={() => tolak.mutate()}>Tolak pendaftaran</button></>}>
      <label className="isian"><span>Alasan (opsional)</span>
        <textarea value={alasan} maxLength={300} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: bukan guru di sekolah ini, atau sudah punya akun." /></label>
      {d.no_wa && <button className="tombol wa" onClick={() => bukaWa(`${salamPembuka()}, Bapak/Ibu ${d.nama}.\n\nPendaftaran akun SIDIANRI Anda belum dapat kami setujui${alasan.trim() ? `: ${alasan.trim()}` : "."}\nSilakan hubungi operator sekolah bila ada pertanyaan.\n\nTerima kasih.`, d.no_wa)}>
        <MessageCircle size={20} /> Kabari lewat WhatsApp</button>}
    </Lembar>
  );
}

export function usePendaftaranMenunggu(aktif = true) {
  return useQuery({
    enabled: aktif,
    queryKey: ["pendaftaran_akun", "menunggu"],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("pendaftaran_akun").select("*").eq("status", "menunggu").order("dibuat_pada");
      if (error) throw error;
      return (data ?? []) as Pendaftaran[];
    },
  });
}

export function PendaftaranMenunggu() {
  const q = usePendaftaranMenunggu();
  const [buka, setBuka] = useState<null | { d: Pendaftaran; aksi: "setuju" | "tolak" }>(null);
  if (!q.data?.length) return null;
  return (
    <div className="kartu" style={{ gap: 10, borderLeft: "5px solid var(--pelita)" }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>Pendaftaran menunggu persetujuan ({q.data.length})</h2>
      {q.data.map((d) => (
        <div key={d.id} style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid var(--garis)", paddingTop: 10 }}>
          <strong>{d.nama}</strong>
          <span className="kecil-teks">{d.email}{d.username ? ` · @${d.username}` : ""}{d.no_wa ? ` · WA ${d.no_wa}` : ""}{d.nip ? ` · NIP ${d.nip}` : ""}</span>
          <span className="kecil-teks redup">
            Meminta: {d.peran_diminta.map((p) => LABEL_PERAN[p]).join(", ") || "—"} · {new Date(d.dibuat_pada).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
          </span>
          {d.keterangan && <span className="kecil-teks">“{d.keterangan}”</span>}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="tombol utama kecil" onClick={() => setBuka({ d, aksi: "setuju" })}><Check size={18} /> Setujui</button>
            <button className="tombol bahaya kecil" onClick={() => setBuka({ d, aksi: "tolak" })}><X size={18} /> Tolak</button>
          </div>
        </div>
      ))}
      {buka?.aksi === "setuju" && <Setujui d={buka.d} tutup={() => setBuka(null)} />}
      {buka?.aksi === "tolak" && <Tolak d={buka.d} tutup={() => setBuka(null)} />}
    </div>
  );
}
