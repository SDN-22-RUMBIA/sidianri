// Saran dan laporan masalah selama uji coba. Guru mengirim; operator menanggapi; kepala sekolah ikut melihat.
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, Lightbulb, HelpCircle, MessageSquareText, Send } from "lucide-react";
import { useAuth } from "../lib/auth";
import { usePengguna } from "../lib/data";
import { supabase } from "../lib/supabase";
import { KepalaHalaman, Kosong, Memuat, Pesan, Pilihan, useDaring, useToast } from "../components/ui";

type Jenis = "masalah" | "saran" | "pertanyaan";
type Status = "baru" | "diproses" | "selesai";
type UmpanBalik = { id: string; pengirim: string; jenis: Jenis; halaman: string | null; isi: string; perangkat: string | null; status: Status; tanggapan: string | null; dibuat_pada: string; diubah_pada: string };

const JENIS: Record<Jenis, { label: string; ikon: typeof Bug; ket: string; ph: string }> = {
  masalah: { label: "Ada masalah", ikon: Bug, ket: "Tombol tidak jalan, data tidak tersimpan, tampilan rusak", ph: "Contoh: Saat menekan Simpan absensi, muncul tulisan merah dan data tidak tersimpan. Terjadi pagi ini di kelas 4." },
  saran: { label: "Saran", ikon: Lightbulb, ket: "Ide agar aplikasi lebih mudah dipakai", ph: "Contoh: Sebaiknya daftar murid di absensi bisa diurutkan menurut nama." },
  pertanyaan: { label: "Pertanyaan", ikon: HelpCircle, ket: "Bingung cara memakai suatu fitur", ph: "Contoh: Bagaimana cara mengganti nilai yang sudah diajukan?" },
};
const STATUS: Record<Status, [string, string]> = { baru: ["Baru", "oranye"], diproses: ["Sedang dicek", "biru"], selesai: ["Selesai", "hijau"] };
const HALAMAN: [string, string][] = [
  ["/", "Beranda"], ["/absensi", "Absensi"], ["/jurnal", "Jurnal"], ["/nilai", "Nilai"], ["/rapor", "Rapor"], ["/sikap", "Sikap"],
  ["/kelas", "Murid"], ["/grafik", "Grafik capaian"], ["/cetak", "Cetak"], ["/surat", "Persuratan"], ["/pembinaan", "Pembinaan"],
  ["/prestasi", "Prestasi"], ["/catatan", "Catatan murid"], ["/pantauan", "Pantauan"], ["/pengaturan", "Pengaturan"], ["/akun", "Akun / masuk"],
];
const namaHalaman = (jalur: string | null) => {
  if (!jalur) return "";
  const cocok = HALAMAN.filter(([j]) => j !== "/" ? jalur.startsWith(j) : jalur === "/");
  return cocok.length ? cocok[cocok.length - 1][1] : jalur;
};
const perangkat = () => {
  const ua = navigator.userAgent;
  const hp = /Android|iPhone|iPad/i.test(ua) ? (ua.match(/Android [\d.]+|iPhone OS [\d_]+|iPad/)?.[0] ?? "HP") : /Windows|Mac OS|Linux/.exec(ua)?.[0] ?? "Komputer";
  const peramban = /Edg\//.test(ua) ? "Edge" : /Chrome\/(\d+)/.exec(ua)?.[0] ?? (/Safari/.test(ua) ? "Safari" : /Firefox\/\d+/.exec(ua)?.[0] ?? "Peramban lain");
  const pasang = window.matchMedia?.("(display-mode: standalone)").matches ? "terpasang" : "di browser";
  return `${hp} · ${peramban} · ${window.innerWidth}×${window.innerHeight} · ${pasang} · v${__VERSI__}`.slice(0, 300);
};
const waktu = (t: string) => new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

function FormKirim({ awalHalaman }: { awalHalaman: string }) {
  const qc = useQueryClient();
  const { kabar: toast } = useToast();
  const daring = useDaring();
  const [jenis, setJenis] = useState<Jenis>("masalah");
  const [halaman, setHalaman] = useState(awalHalaman);
  const [isi, setIsi] = useState("");
  const kirim = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("umpan_balik").insert({ jenis, halaman: halaman || null, isi: isi.trim(), perangkat: perangkat() });
      if (error) throw error;
    },
    onSuccess: () => {
      setIsi("");
      toast("Terima kasih. Laporan Anda sudah terkirim ke operator.", "berhasil");
      qc.invalidateQueries({ queryKey: ["umpan_balik"] });
    },
    onError: (e: Error) => toast("Gagal mengirim: " + e.message, "salah"),
  });
  const J = JENIS[jenis];
  return (
    <div className="kartu" style={{ gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>Kirim laporan</h2>
      <div className="pilih-chip" role="tablist">
        {(Object.keys(JENIS) as Jenis[]).map((k) => {
          const I = JENIS[k].ikon;
          return (
            <button key={k} role="tab" aria-selected={jenis === k} className={"chip" + (jenis === k ? " terpilih" : "")} onClick={() => setJenis(k)}>
              <I size={16} style={{ verticalAlign: -3, marginRight: 4 }} />{JENIS[k].label}
            </button>
          );
        })}
      </div>
      <p className="kecil-teks redup" style={{ margin: 0 }}>{J.ket}</p>
      <Pilihan label="Di bagian mana?" nilai={halaman} ubah={setHalaman} kosong="Tidak tahu / umum" pilihan={HALAMAN.map(([j, l]) => ({ nilai: j, label: l }))} />
      <label className="isian">
        <span>Ceritakan singkat</span>
        <textarea value={isi} maxLength={2000} placeholder={J.ph} onChange={(e) => setIsi(e.target.value)} />
        <small>Tulis apa yang ditekan, apa yang terjadi, dan kapan. Jangan menulis kata sandi. Bila ada tangkapan layar, kirim ke operator lewat WhatsApp.</small>
      </label>
      {!daring && <Pesan jenis="peringatan">Sedang tidak ada sinyal. Laporan bisa dikirim setelah tersambung.</Pesan>}
      <button className="tombol utama penuh" disabled={!daring || isi.trim().length < 5 || kirim.isPending} onClick={() => kirim.mutate()}>
        <Send size={20} /> {kirim.isPending ? "Mengirim…" : "Kirim ke operator"}
      </button>
      <p className="kecil-teks redup" style={{ margin: 0 }}>Jenis HP dan versi aplikasi ikut terkirim otomatis agar masalah mudah dicari.</p>
    </div>
  );
}

function Tanggapi({ u }: { u: UmpanBalik }) {
  const qc = useQueryClient();
  const { kabar: toast } = useToast();
  const [status, setStatus] = useState<Status>(u.status);
  const [tanggapan, setTanggapan] = useState(u.tanggapan ?? "");
  const simpan = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("umpan_balik").update({ status, tanggapan: tanggapan.trim() || null }).eq("id", u.id);
      if (error) throw error;
    },
    onSuccess: () => { toast("Tanggapan disimpan.", "berhasil"); qc.invalidateQueries({ queryKey: ["umpan_balik"] }); },
    onError: (e: Error) => toast("Gagal: " + e.message, "salah"),
  });
  const berubah = status !== u.status || (tanggapan.trim() || null) !== u.tanggapan;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid var(--garis)", paddingTop: 10 }}>
      <div className="pilih-chip">
        {(Object.keys(STATUS) as Status[]).map((s) => (
          <button key={s} className={"chip" + (status === s ? " terpilih" : "")} onClick={() => setStatus(s)}>{STATUS[s][0]}</button>
        ))}
      </div>
      <label className="isian">
        <span>Tanggapan untuk guru</span>
        <textarea value={tanggapan} maxLength={1000} style={{ minHeight: 64 }} placeholder="Contoh: Sudah diperbaiki, silakan muat ulang aplikasi." onChange={(e) => setTanggapan(e.target.value)} />
      </label>
      <button className="tombol kedua" disabled={!berubah || simpan.isPending} onClick={() => simpan.mutate()}>{simpan.isPending ? "Menyimpan…" : "Simpan tanggapan"}</button>
    </div>
  );
}

function Kartu({ u, nama, bolehTanggapi }: { u: UmpanBalik; nama?: string; bolehTanggapi?: boolean }) {
  const J = JENIS[u.jenis];
  const [s, w] = STATUS[u.status];
  return (
    <div className="kartu" style={{ gap: 6, padding: 14 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <J.ikon size={18} color="var(--biru)" />
        <strong style={{ flex: 1 }}>{J.label}{u.halaman ? ` · ${namaHalaman(u.halaman)}` : ""}</strong>
        <span className={"lencana " + w}>{s}</span>
      </div>
      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{u.isi}</p>
      <span className="kecil-teks redup">{nama ? `${nama} · ` : ""}{waktu(u.dibuat_pada)}</span>
      {(bolehTanggapi || nama) && u.perangkat && <span className="kecil-teks redup">{u.perangkat}</span>}
      {!bolehTanggapi && u.tanggapan && (
        <div className="pesan info" style={{ margin: 0 }}><span><strong>Tanggapan operator:</strong> {u.tanggapan}</span></div>
      )}
      {bolehTanggapi && <Tanggapi u={u} />}
    </div>
  );
}

export default function Saran() {
  const { profil, isAdmin, isPimpinan } = useAuth();
  const [cari] = useSearchParams();
  const pengelola = isAdmin || isPimpinan;
  const [tab, setTab] = useState<"kirim" | "semua">(pengelola && !cari.get("dari") ? "semua" : "kirim");
  const [saring, setSaring] = useState<"" | Status>("");
  const guru = usePengguna();

  const q = useQuery({
    queryKey: ["umpan_balik", profil?.id],
    enabled: Boolean(profil?.id),
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("umpan_balik").select("*").order("dibuat_pada", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []) as UmpanBalik[];
    },
  });
  const milikSaya = useMemo(() => (q.data ?? []).filter((u) => u.pengirim === profil?.id), [q.data, profil?.id]);
  const semua = useMemo(() => (q.data ?? []).filter((u) => !saring || u.status === saring), [q.data, saring]);
  const jumlah = (s: Status) => (q.data ?? []).filter((u) => u.status === s).length;
  const nama = (id: string) => guru.data?.find((g) => g.id === id)?.nama ?? "Pengguna";

  return (
    <>
      <KepalaHalaman judul="Saran & masalah" sub="Bantu kami memperbaiki SIDIANRI" />
      <main className="isi">
        {pengelola && (
          <div className="pilih-chip" role="tablist">
            <button role="tab" aria-selected={tab === "semua"} className={"chip" + (tab === "semua" ? " terpilih" : "")} onClick={() => setTab("semua")}>
              Semua laporan{jumlah("baru") ? ` (${jumlah("baru")} baru)` : ""}
            </button>
            <button role="tab" aria-selected={tab === "kirim"} className={"chip" + (tab === "kirim" ? " terpilih" : "")} onClick={() => setTab("kirim")}>Kirim laporan</button>
          </div>
        )}

        {tab === "kirim" ? (
          <>
            <FormKirim awalHalaman={cari.get("dari") ?? ""} />
            <h2 style={{ margin: "8px 0 0", fontSize: 18 }}>Laporan saya</h2>
            {q.isLoading ? <Memuat /> : !milikSaya.length ? (
              <div className="kartu"><Kosong ikon={MessageSquareText} judul="Belum ada laporan" ket="Laporan yang Anda kirim dan tanggapan operator muncul di sini." /></div>
            ) : milikSaya.map((u) => <Kartu key={u.id} u={u} />)}
          </>
        ) : (
          <>
            {!isAdmin && <Pesan>Kepala sekolah dapat melihat semua laporan. Tanggapan diberikan oleh operator.</Pesan>}
            <div className="pilih-chip">
              <button className={"chip" + (saring === "" ? " terpilih" : "")} onClick={() => setSaring("")}>Semua ({q.data?.length ?? 0})</button>
              {(Object.keys(STATUS) as Status[]).map((s) => (
                <button key={s} className={"chip" + (saring === s ? " terpilih" : "")} onClick={() => setSaring(s)}>{STATUS[s][0]} ({jumlah(s)})</button>
              ))}
            </div>
            {q.isLoading ? <Memuat /> : !semua.length ? (
              <div className="kartu"><Kosong ikon={MessageSquareText} judul="Tidak ada laporan" ket="Laporan dari guru selama uji coba muncul di sini." /></div>
            ) : semua.map((u) => <Kartu key={u.id} u={u} nama={nama(u.pengirim)} bolehTanggapi={isAdmin} />)}
          </>
        )}
      </main>
    </>
  );
}
