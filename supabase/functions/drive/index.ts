// SIDIANRI · drive
// Perantara antara aplikasi dan Google Drive sekolah (Apps Script di akun belajar.id sekolah).
//  GET  ?id=<drive_id>         → kirim berkas bila pengguna berhak melihatnya (aturan tabel berkas)
//  POST {aksi:"unggah", ...}   → simpan foto murid / logo / dokumen ke Drive
//  POST {aksi:"cadangan"}      → salin semua tabel ke spreadsheet di Drive (jadwal harian atau tombol admin);
//                                satu spreadsheet untuk setiap semester (ditimpa tiap hari selama semester itu aktif)
//  POST {aksi:"status"}        → cek sambungan ke Drive (admin)
//  POST {aksi:"ekspor"}        → kirim semua tabel cadangan sebagai JSON ke aplikasi (admin, untuk unduh berkas cadangan)
//  POST {aksi:"pulihkan", tabel:{nama:[baris]}} → upsert baris dari berkas cadangan (admin; tidak menghapus apa pun)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-kunci-cadangan",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const KUNCI_SERVIS = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const KUNCI_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GAS_URL = Deno.env.get("GAS_URL");
const GAS_KUNCI = Deno.env.get("GAS_KUNCI");

const TABEL_CADANGAN = [
  "sekolah", "profil", "tahun_ajaran", "semester", "rombel", "siswa", "anggota_rombel",
  "mapel", "pengampu", "nilai_akhir", "rapor", "ekskul", "nilai_ekskul", "berkas", "absensi_harian", "hari_libur", "jurnal_mengajar", "pengumuman", "pengumuman_dibaca", "akses_pengganti", "absensi_mapel", "catatan_murid", "mutasi",
  "siswa_asuh", "pembinaan", "prestasi", "sertifikat", "kokurikuler", "nilai_kokurikuler", "projek_p5", "nilai_p5", "catatan_p5",
  "tujuan_pembelajaran", "komponen_nilai", "nilai_komponen", "bobot_nilai", "capaian_tp", "nilai_remedi", "rapor_pendidikan", "rp_indikator", "rp_rekomendasi",
  "templat_sikap", "catatan_sikap", "permintaan_buka_kunci", "kode_pengganti", "surat", "rencana_pembinaan", "umpan_balik", "pendaftaran_akun",
  "agenda", "absensi_guru", "bantuan_siswa", "rapat", "tautan_rapor",
];
const BATAS_BYTE = 6 * 1024 * 1024;
// urutan pemulihan: induk dulu, lalu anak (rapor pendidikan sebelum TP karena TP bisa menunjuk fokusnya)
const URUT_PULIH = [
  "sekolah", "profil", "tahun_ajaran", "semester", "mapel", "rombel", "siswa", "anggota_rombel", "pengampu", "ekskul",
  "rapor_pendidikan", "rp_indikator", "rp_rekomendasi", "templat_sikap",
  ...TABEL_CADANGAN,
].filter((t, i, a) => a.indexOf(t) === i);
// kolom yang dihitung database (tidak boleh ikut ditulis)
const KOLOM_HITUNG: Record<string, string[]> = { rombel: ["fase"] };

async function pulihkan(admin: SupabaseClient, data: Record<string, Record<string, unknown>[]>, pilih?: string[]) {
  const hasil: { tabel: string; baris: number; galat?: string }[] = [];
  for (const t of URUT_PULIH) {
    const baris = data[t];
    if (!Array.isArray(baris) || !baris.length || (pilih?.length && !pilih.includes(t))) continue;
    const buang = KOLOM_HITUNG[t] ?? [];
    const bersih = baris.map((b) => Object.fromEntries(Object.entries(b).filter(([k]) => !buang.includes(k))));
    let n = 0;
    let galat: string | undefined;
    for (let i = 0; i < bersih.length; i += 500) {
      const { error } = await admin.from(t).upsert(bersih.slice(i, i + 500));
      if (error) { galat = error.message; break; }
      n += Math.min(500, bersih.length - i);
    }
    hasil.push({ tabel: t, baris: n, galat });
  }
  return hasil;
}

async function semuaTabel(admin: SupabaseClient) {
  const tabel: Record<string, unknown[]> = {};
  for (const t of TABEL_CADANGAN) {
    const semua: unknown[] = [];
    for (let dari = 0; ; dari += 1000) {
      const { data, error } = await admin.from(t).select("*").range(dari, dari + 999);
      if (error) throw new Error(`${t}: ${error.message}`);
      semua.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tabel[t] = semua;
  }
  return tabel;
}

const balas = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function gas(isi: Record<string, unknown>) {
  if (!GAS_URL || !GAS_KUNCI) throw new Error("Google Drive sekolah belum disambungkan (GAS_URL/GAS_KUNCI kosong)");
  const r = await fetch(GAS_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...isi, kunci: GAS_KUNCI }),
    redirect: "follow",
  });
  const teks = await r.text();
  let j: { ok?: boolean; error?: string; [k: string]: unknown };
  try {
    j = JSON.parse(teks);
  } catch {
    throw new Error("Apps Script tidak menjawab JSON. Periksa akses web app = Siapa saja (Anyone).");
  }
  if (!j.ok) throw new Error(j.error ?? "Apps Script menolak permintaan");
  return j;
}

async function pengguna(req: Request, admin: SupabaseClient) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: p } = await admin.from("profil").select("id, peran, aktif").eq("id", data.user.id).single();
  if (!p?.aktif) return null;
  return { id: p.id as string, peran: p.peran as string[], token };
}

/** Semester aktif sebagai penanda file cadangan: satu spreadsheet per semester. */
async function periodeAktif(admin: SupabaseClient) {
  const { data: s } = await admin.from("semester").select("id, nomor, tahun_ajaran_id").eq("aktif", true).maybeSingle();
  if (!s) return null;
  const { data: ta } = await admin.from("tahun_ajaran").select("nama").eq("id", s.tahun_ajaran_id).maybeSingle();
  const tahun = String(ta?.nama ?? "").replace(/\//g, "-");
  return { id: s.id as string, nama: `Semester ${s.nomor} ${s.nomor === 1 ? "(Ganjil)" : "(Genap)"} TA ${tahun}`.trim() };
}

async function cadangan(admin: SupabaseClient) {
  return await gas({ aksi: "cadangan", tabel: await semuaTabel(admin), waktu: new Date().toISOString(), periode: await periodeAktif(admin) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(URL_SB, KUNCI_SERVIS, { auth: { persistSession: false } });

  try {
    // ── Jadwal cadangan harian (pg_cron) ──
    const kunciCadangan = req.headers.get("x-kunci-cadangan");
    if (kunciCadangan) {
      const { data: cocok } = await admin.rpc("cek_kunci_cadangan", { k: kunciCadangan });
      if (!cocok) return balas({ error: "Kunci cadangan salah" }, 401);
      return balas(await cadangan(admin));
    }

    const u = await pengguna(req, admin);
    if (!u) return balas({ error: "Silakan masuk terlebih dahulu" }, 401);
    const isAdmin = u.peran.includes("superadmin");

    // ── Ambil berkas ──
    if (req.method === "GET") {
      const id = new URL(req.url).searchParams.get("id");
      if (!id) return balas({ error: "id kosong" }, 400);
      // pakai klien atas nama pengguna, supaya aturan akses tabel berkas berlaku
      const klien = createClient(URL_SB, KUNCI_ANON, {
        global: { headers: { Authorization: `Bearer ${u.token}` } },
        auth: { persistSession: false },
      });
      const { data: b } = await klien.from("berkas").select("drive_id, mime, nama").eq("drive_id", id).maybeSingle();
      if (!b) return balas({ error: "Berkas tidak ditemukan atau tidak boleh dibuka" }, 404);
      const f = await gas({ aksi: "ambil", id });
      const byte = Uint8Array.from(atob(f.data as string), (c) => c.charCodeAt(0));
      return new Response(byte, {
        headers: { ...cors, "Content-Type": (f.mime as string) ?? b.mime ?? "application/octet-stream", "Cache-Control": "private, max-age=86400" },
      });
    }

    const isi = await req.json();

    if (isi.aksi === "status") {
      if (!isAdmin) return balas({ error: "Khusus admin" }, 403);
      return balas(await gas({ aksi: "info", periode: await periodeAktif(admin) }));
    }

    if (isi.aksi === "cadangan") {
      if (!isAdmin) return balas({ error: "Khusus admin" }, 403);
      return balas(await cadangan(admin));
    }

    if (isi.aksi === "ekspor") {
      if (!isAdmin) return balas({ error: "Khusus admin" }, 403);
      return balas({ aplikasi: "SIDIANRI", versi: 1, waktu: new Date().toISOString(), tabel: await semuaTabel(admin) });
    }

    if (isi.aksi === "pulihkan") {
      if (!isAdmin) return balas({ error: "Khusus admin" }, 403);
      if (!isi.tabel || typeof isi.tabel !== "object") return balas({ error: "Berkas cadangan tidak berisi tabel" }, 400);
      return balas({ ok: true, hasil: await pulihkan(admin, isi.tabel, Array.isArray(isi.pilih) ? isi.pilih : undefined) });
    }

    if (isi.aksi === "unggah") {
      const jenis = isi.jenis as string;
      if (!["logo", "foto_murid", "dokumen"].includes(jenis)) return balas({ error: "Jenis berkas tidak dikenal" }, 400);
      if (!isi.data || (isi.data as string).length * 0.75 > BATAS_BYTE) return balas({ error: "Berkas kosong atau lebih dari 6 MB" }, 400);

      if (jenis === "logo" && !isAdmin) return balas({ error: "Logo hanya bisa diganti admin" }, 403);
      if (jenis === "foto_murid") {
        if (!isi.terkait_id) return balas({ error: "Murid belum dipilih" }, 400);
        if (!isAdmin) {
          const { data: wali } = await admin
            .from("anggota_rombel").select("rombel:rombel_id!inner(wali_kelas_id)")
            .eq("siswa_id", isi.terkait_id).eq("rombel.wali_kelas_id", u.id).limit(1);
          if (!wali?.length) return balas({ error: "Hanya wali kelas murid ini atau operator yang bisa mengganti foto" }, 403);
        }
      }

      // dokumen bukti prestasi / foto pembinaan: dikaitkan ke murid, pengunggah harus boleh melihat murid itu
      let tabelTerkait: string | null = jenis === "foto_murid" ? "siswa" : null;
      if (jenis === "dokumen" && isi.terkait_tabel) {
        if (!["prestasi", "pembinaan"].includes(isi.terkait_tabel) || !isi.terkait_id) return balas({ error: "Kaitan berkas tidak dikenal" }, 400);
        const klien = createClient(URL_SB, KUNCI_ANON, { global: { headers: { Authorization: `Bearer ${u.token}` } }, auth: { persistSession: false } });
        const { data: sw } = await klien.from("siswa").select("id").eq("id", isi.terkait_id).maybeSingle();
        if (!sw) return balas({ error: "Anda tidak terkait dengan murid ini" }, 403);
        tabelTerkait = isi.terkait_tabel;
      }

      const f = await gas({ aksi: "unggah", jenis, nama: isi.nama, mime: isi.mime, data: isi.data, keterangan: isi.terkait_id ? `${tabelTerkait ?? "siswa"} ${isi.terkait_id}` : undefined });
      const { error } = await admin.from("berkas").insert({
        drive_id: f.id, nama: f.nama ?? isi.nama, mime: f.mime ?? isi.mime, ukuran: f.ukuran ?? null, jenis,
        terkait_tabel: tabelTerkait, terkait_id: tabelTerkait ? isi.terkait_id : null, diunggah_oleh: u.id,
      });
      if (error) throw error;
      if (jenis === "foto_murid") {
        const { data: lama } = await admin.from("siswa").select("foto_path").eq("id", isi.terkait_id).single();
        await admin.from("siswa").update({ foto_path: `drive:${f.id}` }).eq("id", isi.terkait_id);
        const idLama = (lama?.foto_path as string | null)?.startsWith("drive:") ? (lama!.foto_path as string).slice(6) : null;
        if (idLama) {
          await gas({ aksi: "hapus", id: idLama }).catch(() => null);
          await admin.from("berkas").delete().eq("drive_id", idLama);
        }
      }
      return balas({ ok: true, drive_id: f.id });
    }

    return balas({ error: "Aksi tidak dikenal" }, 400);
  } catch (e) {
    return balas({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
