import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileUp, KeyRound, UserPlus, Users } from "lucide-react";
import { usePengguna, usePeriodeAktif, useRombel } from "../../lib/data";
import { kelolaPengguna, pesanGalat, supabase } from "../../lib/supabase";
import { bacaExcel, keTeks, normalJudul, unduhExcel } from "../../lib/excel";
import { sandiAwal } from "../../lib/sandi";
import { inisial } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { IZIN_TAMBAHAN, LABEL_PERAN, SEMUA_PERAN, type Peran, type Profil } from "../../lib/types";
import { Cari, Isian, KepalaHalaman, Kosong, Lembar, Memuat, Pesan, useToast } from "../../components/ui";

function PilihPeran({ nilai, ubah }: { nilai: Peran[]; ubah: (v: Peran[]) => void }) {
  return (
    <div className="isian">
      <span>Peran</span>
      <div className="pilih-chip">
        {SEMUA_PERAN.map((p) => (
          <button type="button" key={p} className={"chip" + (nilai.includes(p) ? " terpilih" : "")}
            onClick={() => ubah(nilai.includes(p) ? nilai.filter((x) => x !== p) : [...nilai, p])}>
            {LABEL_PERAN[p]}
          </button>
        ))}
      </div>
      <small>Satu orang boleh lebih dari satu peran. Kelas wali dan mapel yang diampu diatur di menu Rombel dan Guru pengampu.</small>
    </div>
  );
}

function FormBaru({ tutup }: { tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const [d, setD] = useState({ nama: "", nip: "", email: "", username: "", no_wa: "", sandi: sandiAwal(), peran: ["wali_kelas"] as Peran[] });
  const [proses, setProses] = useState(false);
  const [jadi, setJadi] = useState<null | { email: string; sandi: string; username: string }>(null);

  async function simpan() {
    setProses(true);
    try {
      const r = await kelolaPengguna<{ id: string }>({ aksi: "buat", data: d });
      const { data: p } = await supabase.from("profil").select("username").eq("id", r.id).single();
      qc.invalidateQueries({ queryKey: ["profil"] });
      setJadi({ email: d.email, sandi: d.sandi, username: p?.username ?? "" });
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  if (jadi) {
    return (
      <Lembar judul="Akun dibuat" tutup={tutup} kaki={<button className="tombol utama" onClick={tutup}>Selesai</button>}>
        <Pesan jenis="berhasil">Akun untuk {d.nama} siap dipakai. Sampaikan data masuk ini kepada guru yang bersangkutan.</Pesan>
        <div className="kartu" style={{ fontSize: 18 }}>
          <div>Username: <strong>{jadi.username}</strong></div>
          <div>Email: <strong>{jadi.email}</strong></div>
          <div>Kata sandi: <strong style={{ letterSpacing: 1 }}>{jadi.sandi}</strong></div>
        </div>
        <button className="tombol kedua" onClick={() => { navigator.clipboard?.writeText(`SIDIANRI\nAlamat: ${location.origin}\nUsername: ${jadi.username}\nEmail: ${jadi.email}\nKata sandi: ${jadi.sandi}\nSilakan ganti kata sandi di menu Akun setelah masuk.`); kabar("Tersalin, tempel di WhatsApp"); }}>
          Salin untuk WhatsApp
        </button>
      </Lembar>
    );
  }

  return (
    <Lembar judul="Tambah akun guru" tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol utama" onClick={simpan} disabled={proses || !d.nama || !d.email}>{proses ? "Membuat…" : "Buat akun"}</button></>}>
      <div className="kisi-isian dua">
        <Isian label="Nama lengkap dan gelar" value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} />
        <Isian label="NIP" inputMode="numeric" value={d.nip} onChange={(e) => setD({ ...d, nip: e.target.value })} bantuan="Kosongkan bila belum ada" />
        <Isian label="Email" type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} bantuan="Boleh email belajar.id" />
        <Isian label="Username" autoCapitalize="none" value={d.username} onChange={(e) => setD({ ...d, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, "") })}
          bantuan="Untuk masuk tanpa email. Kosongkan agar dibuat otomatis." />
        <Isian label="Nomor WhatsApp" inputMode="tel" value={d.no_wa} onChange={(e) => setD({ ...d, no_wa: e.target.value })} />
        <Isian label="Kata sandi awal" value={d.sandi} onChange={(e) => setD({ ...d, sandi: e.target.value })} bantuan="Guru bisa menggantinya di menu Akun" />
      </div>
      <PilihPeran nilai={d.peran} ubah={(peran) => setD({ ...d, peran })} />
    </Lembar>
  );
}

function FormUbah({ p, tutup }: { p: Profil; tutup: () => void }) {
  const qc = useQueryClient();
  const { profil: saya } = useAuth();
  const { kabar, tanya } = useToast();
  const [d, setD] = useState(p);
  const [proses, setProses] = useState(false);
  const [sandiBaru, setSandiBaru] = useState<string | null>(null);

  async function simpan() {
    setProses(true);
    const { error } = await supabase.from("profil").update({
      nama: d.nama.trim(), nip: d.nip?.trim() || null, username: d.username?.trim() || null, no_wa: d.no_wa?.trim() || null, jabatan: d.jabatan?.trim() || null,
      peran: d.peran, izin: d.izin, aktif: d.aktif,
    }).eq("id", p.id);
    setProses(false);
    if (error) return kabar(pesanGalat(error), "salah");
    qc.invalidateQueries({ queryKey: ["profil"] });
    kabar("Akun tersimpan");
    tutup();
  }

  async function resetSandi() {
    const s = sandiAwal();
    if (!(await tanya({ judul: "Buat kata sandi baru?", isi: `Kata sandi lama ${p.nama} tidak berlaku lagi.`, ya: "Buat sandi baru" }))) return;
    try {
      await kelolaPengguna({ aksi: "ganti_sandi", id: p.id, sandi: s });
      setSandiBaru(s);
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    }
  }

  const diriSendiri = saya?.id === p.id;
  return (
    <Lembar judul={p.nama || p.email || "Akun"} tutup={tutup}
      kaki={<><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol utama" onClick={simpan} disabled={proses}>Simpan</button></>}>
      <p className="redup">{p.email}</p>
      {sandiBaru && <Pesan jenis="berhasil">Kata sandi baru: <strong style={{ fontSize: 18 }}>{sandiBaru}</strong>. Sampaikan kepada guru ini.</Pesan>}
      <div className="kisi-isian dua">
        <Isian label="Nama lengkap dan gelar" value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} />
        <Isian label="NIP" value={d.nip ?? ""} onChange={(e) => setD({ ...d, nip: e.target.value })} />
        <Isian label="Nomor WhatsApp" value={d.no_wa ?? ""} onChange={(e) => setD({ ...d, no_wa: e.target.value })} />
        <Isian label="Username" autoCapitalize="none" value={d.username ?? ""} onChange={(e) => setD({ ...d, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, "") })} bantuan="Dipakai untuk masuk selain email" />
        <Isian label="Jabatan/pangkat" value={d.jabatan ?? ""} onChange={(e) => setD({ ...d, jabatan: e.target.value })} bantuan="Misalnya Guru Ahli Muda" />
      </div>
      <PilihPeran nilai={d.peran} ubah={(peran) => setD({ ...d, peran })} />
      <div className="isian">
        <span>Tugas tambahan</span>
        <div className="pilih-chip">
          {IZIN_TAMBAHAN.map((z) => (
            <button type="button" key={z.kode} className={"chip" + (d.izin.includes(z.kode) ? " terpilih" : "")}
              onClick={() => setD({ ...d, izin: d.izin.includes(z.kode) ? d.izin.filter((x) => x !== z.kode) : [...d.izin, z.kode] })}>
              {z.label}
            </button>
          ))}
        </div>
      </div>
      {!diriSendiri && (
        <label className="saklar">
          <input type="checkbox" checked={d.aktif} onChange={(e) => setD({ ...d, aktif: e.target.checked })} />
          Akun aktif (matikan untuk guru yang pindah; namanya tetap ada di arsip)
        </label>
      )}
      <button className="tombol kedua" onClick={resetSandi}><KeyRound size={20} /> Buat kata sandi baru</button>
    </Lembar>
  );
}

type BarisImpor = { nama: string; nip: string; email: string; username: string; no_wa: string; peran: Peran[]; sandi: string; hasil?: string; ok?: boolean };

const PETA_PERAN: Record<string, Peran> = {
  superadmin: "superadmin", operator: "superadmin", admin: "superadmin",
  "kepala sekolah": "kepala_sekolah", kepsek: "kepala_sekolah", kepala: "kepala_sekolah",
  "wali kelas": "wali_kelas", wali: "wali_kelas", "guru kelas": "wali_kelas",
  "guru mapel": "guru_mapel", guru: "guru_mapel", "guru mata pelajaran": "guru_mapel",
};

function ImporGuru({ tutup }: { tutup: () => void }) {
  const qc = useQueryClient();
  const { kabar } = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [baris, setBaris] = useState<BarisImpor[]>([]);
  const [proses, setProses] = useState(false);
  const [selesai, setSelesai] = useState(false);

  async function unduhTemplat() {
    await unduhExcel("Templat akun guru SIDIANRI", [{
      nama: "Guru",
      kolom: [
        { judul: "Nama", kunci: "nama", lebar: 32 }, { judul: "NIP", kunci: "nip", lebar: 22 },
        { judul: "Email", kunci: "email", lebar: 32 }, { judul: "Username", kunci: "username", lebar: 16 }, { judul: "No WA", kunci: "wa", lebar: 16 },
        { judul: "Peran", kunci: "peran", lebar: 28 }, { judul: "Sandi awal", kunci: "sandi", lebar: 16 },
      ],
      data: [{ nama: "Contoh: Hasnah, S.Pd.", nip: "198001012005012001", email: "hasnah@guru.sd.belajar.id", username: "hasnah", wa: "08123456789", peran: "Wali kelas", sandi: "" }],
    }], [
      "Satu baris untuk satu guru. Hapus baris contoh sebelum mengimpor.",
      "Kolom Peran boleh berisi lebih dari satu, dipisah koma: Superadmin, Kepala sekolah, Wali kelas, Guru mapel.",
      "Username boleh dikosongkan; aplikasi membuatnya dari bagian depan email. Huruf kecil, angka, titik, atau garis bawah.",
      "Sandi awal boleh dikosongkan; aplikasi akan membuatkannya dan menampilkannya setelah impor.",
      "Email harus berbeda untuk setiap guru.",
    ]);
  }

  async function baca(f?: File) {
    if (!f) return;
    try {
      const [lembar] = await bacaExcel(f);
      const idx = lembar.baris.findIndex((r) => r.some((c) => normalJudul(c) === "email"));
      if (idx < 0) return kabar("Kolom Email tidak ditemukan. Pakai templat dari aplikasi.", "salah");
      const judul = lembar.baris[idx].map(normalJudul);
      const kol = (n: string) => judul.findIndex((j) => j === n || j.startsWith(n));
      const k = { nama: kol("nama"), nip: kol("nip"), email: kol("email"), user: kol("username"), wa: kol("no wa"), peran: kol("peran"), sandi: kol("sandi") };
      const hasil: BarisImpor[] = [];
      for (const r of lembar.baris.slice(idx + 1)) {
        const email = keTeks(r[k.email]);
        if (!email || /^contoh/i.test(String(r[k.nama] ?? ""))) continue;
        const peran = String(r[k.peran] ?? "guru mapel").split(/[,;/]/).map((x) => PETA_PERAN[normalJudul(x)]).filter(Boolean) as Peran[];
        hasil.push({
          nama: keTeks(r[k.nama]) ?? "", nip: (k.nip >= 0 && keTeks(r[k.nip])) || "", email,
          username: ((k.user >= 0 && keTeks(r[k.user])) || "").toLowerCase().replace(/[^a-z0-9._]/g, ""), no_wa: (k.wa >= 0 && keTeks(r[k.wa])) || "",
          peran: peran.length ? [...new Set(peran)] : ["guru_mapel"], sandi: (k.sandi >= 0 && keTeks(r[k.sandi])) || sandiAwal(),
        });
      }
      if (!hasil.length) return kabar("Tidak ada baris guru di file ini", "salah");
      setBaris(hasil);
    } catch (e) {
      kabar("File tidak bisa dibaca: " + pesanGalat(e), "salah");
    }
  }

  async function impor() {
    setProses(true);
    try {
      const r = await kelolaPengguna<{ hasil: { email: string; ok: boolean; pesan?: string }[] }>({ aksi: "buat_banyak", data: baris });
      setBaris(baris.map((b) => {
        const h = r.hasil.find((x) => x.email === b.email);
        return { ...b, ok: h?.ok, hasil: h?.ok ? "Dibuat" : h?.pesan ?? "Gagal" };
      }));
      setSelesai(true);
      qc.invalidateQueries({ queryKey: ["profil"] });
    } catch (e) {
      kabar(pesanGalat(e), "salah");
    } finally {
      setProses(false);
    }
  }

  async function unduhDaftar() {
    await unduhExcel("Daftar akun guru SIDIANRI", [{
      nama: "Akun",
      kolom: [{ judul: "Nama", kunci: "nama", lebar: 32 }, { judul: "Email", kunci: "email", lebar: 32 }, { judul: "Username", kunci: "username", lebar: 16 }, { judul: "Kata sandi awal", kunci: "sandi", lebar: 18 }, { judul: "Hasil", kunci: "hasil", lebar: 24 }],
      data: baris.map((b) => ({ ...b, sandi: b.ok ? b.sandi : "" })),
    }], ["Simpan file ini baik-baik dan bagikan kepada masing-masing guru saja.", `Alamat aplikasi: ${location.origin}`]);
  }

  return (
    <Lembar lebar judul="Impor akun guru dari Excel" tutup={tutup}
      kaki={selesai ? (
        <><button className="tombol kedua" onClick={unduhDaftar}><Download size={20} /> Unduh daftar sandi</button><button className="tombol utama" onClick={tutup}>Selesai</button></>
      ) : (
        <><button className="tombol kedua" onClick={tutup}>Batal</button><button className="tombol utama" onClick={impor} disabled={!baris.length || proses}>{proses ? "Membuat akun…" : `Buat ${baris.length} akun`}</button></>
      )}>
      {!baris.length && (
        <>
          <Pesan>Isi templat Excel (nama, NIP, email, WA, peran), lalu unggah di sini.</Pesan>
          <div className="baris-tombol">
            <button className="tombol kedua" onClick={unduhTemplat}><Download size={20} /> Unduh templat</button>
            <button className="tombol utama" onClick={() => ref.current?.click()}><FileUp size={20} /> Pilih file Excel</button>
          </div>
          <input ref={ref} type="file" accept=".xlsx,.csv" hidden onChange={(e) => baca(e.target.files?.[0])} />
        </>
      )}
      {baris.length > 0 && (
        <div className="bungkus-tabel">
          <table className="tabel">
            <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Sandi awal</th>{selesai && <th>Hasil</th>}</tr></thead>
            <tbody>
              {baris.map((b) => (
                <tr key={b.email} className={selesai && !b.ok ? "salah" : ""}>
                  <td>{b.nama}</td><td>{b.email}</td><td>{b.peran.map((p) => LABEL_PERAN[p]).join(", ")}</td><td>{b.sandi}</td>
                  {selesai && <td><span className={"lencana " + (b.ok ? "hijau" : "merah")}>{b.hasil}</span></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Lembar>
  );
}

export default function Pengguna() {
  const q = usePengguna();
  const { tahunAjaran } = usePeriodeAktif();
  const rombel = useRombel(tahunAjaran?.id);
  const [cari, setCari] = useState("");
  const [dialog, setDialog] = useState<null | "baru" | "impor" | Profil>(null);

  const kelasWali = useMemo(() => {
    const m = new Map<string, string[]>();
    (rombel.data ?? []).forEach((r) => r.wali_kelas_id && m.set(r.wali_kelas_id, [...(m.get(r.wali_kelas_id) ?? []), r.nama]));
    return m;
  }, [rombel.data]);

  const daftar = (q.data ?? []).filter((p) => (p.nama + " " + (p.email ?? "")).toLowerCase().includes(cari.toLowerCase()));

  return (
    <>
      <KepalaHalaman judul="Akun guru" sub={`${q.data?.filter((p) => p.aktif).length ?? 0} akun aktif`} />
      <main className="isi">
        <div className="baris-tombol">
          <button className="tombol utama" onClick={() => setDialog("baru")}><UserPlus size={20} /> Tambah guru</button>
          <button className="tombol kedua" onClick={() => setDialog("impor")}><FileUp size={20} /> Impor dari Excel</button>
        </div>
        <Cari nilai={cari} ubah={setCari} placeholder="Cari nama atau email…" />
        {q.isLoading ? <Memuat /> : daftar.length === 0 ? (
          <Kosong ikon={Users} judul="Belum ada akun" />
        ) : (
          <div className="daftar-menu">
            {daftar.map((p) => (
              <button key={p.id} className="baris-orang" onClick={() => setDialog(p)} style={{ opacity: p.aktif ? 1 : 0.6 }}>
                <span className="inisial">{inisial(p.nama)}</span>
                <span className="teks">
                  <div className="nama">{p.nama || p.email}</div>
                  <div className="ket">{p.username ? `@${p.username}` : p.email}</div>
                  <div className="ket">
                    {p.peran.map((x) => LABEL_PERAN[x]).join(", ") || "Belum ada peran"}
                    {kelasWali.get(p.id) && ` · Wali ${kelasWali.get(p.id)!.join(", ")}`}
                  </div>
                </span>
                {!p.aktif && <span className="lencana abu">Nonaktif</span>}
              </button>
            ))}
          </div>
        )}
      </main>
      {dialog === "baru" && <FormBaru tutup={() => setDialog(null)} />}
      {dialog === "impor" && <ImporGuru tutup={() => setDialog(null)} />}
      {dialog && typeof dialog === "object" && <FormUbah p={dialog} tutup={() => setDialog(null)} />}
    </>
  );
}
