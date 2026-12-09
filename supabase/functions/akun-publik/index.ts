// SIDIANRI · akun-publik (tanpa login)
//  POST {aksi:"daftar", nama, email, no_wa, username?, nip?, peran_diminta[], keterangan?} → pendaftaran menunggu persetujuan admin
//  POST {aksi:"lupa_sandi", identitas} → kirim email tautan kata sandi baru (selalu menjawab sama, agar tidak membocorkan akun)
// Dibatasi per alamat IP dan per email. Kunci service role hanya ada di server.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const balas = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const GAS_URL = Deno.env.get("GAS_URL");
const GAS_KUNCI = Deno.env.get("GAS_KUNCI");
const ASAL_DIIZINKAN = [/^https:\/\/sidianri\.vercel\.app$/, /^https:\/\/sidianri-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/];
const ASAL_BAKU = "https://sidianri.vercel.app";

async function sidik(teks: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(teks));
  return Array.from(new Uint8Array(b)).slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** true bila masih di bawah batas; sekaligus mencatat percobaan ini. */
async function bolehLanjut(admin: SupabaseClient, aksi: string, kunci: string, batas: number, menit: number) {
  const sejak = new Date(Date.now() - menit * 60_000).toISOString();
  const { count } = await admin.from("percobaan_publik").select("id", { count: "exact", head: true }).eq("aksi", aksi).eq("kunci", kunci).gte("waktu", sejak);
  if ((count ?? 0) >= batas) return false;
  await admin.from("percobaan_publik").insert({ aksi, kunci });
  return true;
}

/** untuk ilike: _ dan % harus dibaca harfiah */
const harfiah = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function emailSandi(o: { nama: string; tautan: string; sekolah: Record<string, string | null> }) {
  const s = o.sekolah;
  const namaSekolah = s.nama ?? "UPT SD Negeri 22 Rumbia";
  const alamat = [s.alamat, s.desa, s.kecamatan ? `Kec. ${s.kecamatan}` : null, s.kabupaten].filter(Boolean).join(", ");
  const kontak = [s.telepon ? `Telp. ${s.telepon}` : null, s.email].filter(Boolean).join(" · ");
  const subjek = `Atur ulang kata sandi SIDIANRI · ${namaSekolah}`;
  const html = `<!doctype html><html lang="id"><body style="margin:0;padding:0;background:#f2f5fa;font-family:Arial,Helvetica,sans-serif;color:#1d2b44">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5fa;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #dde5f0">
<tr><td style="background:#0e2a57;padding:20px 28px;color:#ffffff">
<div style="font-size:20px;font-weight:bold;letter-spacing:.5px">SIDIANRI</div>
<div style="font-size:13px;color:#c9d6ee;margin-top:2px">Sistem Informasi Data Induk, Absensi, Nilai dan Rapor Pendidikan</div>
<div style="font-size:14px;color:#ffb52e;margin-top:6px;font-weight:bold">${esc(namaSekolah)}</div>
</td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 14px;font-size:16px">Yth. Bapak/Ibu <strong>${esc(o.nama)}</strong>,</p>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Kami menerima permintaan untuk mengatur ulang kata sandi akun SIDIANRI Anda. Tekan tombol di bawah ini untuk membuat kata sandi baru.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="background:#1e5aa8;border-radius:10px">
<a href="${esc(o.tautan)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">Buat kata sandi baru</a>
</td></tr></table>
<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#4a5d80">Tautan ini berlaku selama <strong>1 jam</strong> dan hanya dapat dipakai satu kali. Bila tombol tidak dapat ditekan, salin alamat berikut ke browser:</p>
<p style="margin:0 0 18px;font-size:12px;line-height:1.5;word-break:break-all;color:#1e5aa8">${esc(o.tautan)}</p>
<div style="border-left:4px solid #ffb52e;background:#fff8e8;padding:12px 14px;font-size:13px;line-height:1.6;color:#5c4a1e">
Bila Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini. Kata sandi Anda tidak berubah. Petugas sekolah tidak pernah meminta kata sandi Anda.
</div>
<p style="margin:22px 0 0;font-size:15px;line-height:1.6">Hormat kami,<br><strong>Operator SIDIANRI</strong><br>${esc(namaSekolah)}</p>
</td></tr>
<tr><td style="background:#f7f9fc;border-top:1px solid #dde5f0;padding:16px 28px;font-size:12px;line-height:1.6;color:#66778f">
${esc(namaSekolah)}${alamat ? `<br>${esc(alamat)}` : ""}${kontak ? `<br>${esc(kontak)}` : ""}<br>
Email ini dikirim otomatis oleh SIDIANRI; mohon tidak membalas email ini.
</td></tr>
</table></td></tr></table></body></html>`;
  const teks = [
    `Yth. Bapak/Ibu ${o.nama},`,
    "",
    "Kami menerima permintaan untuk mengatur ulang kata sandi akun SIDIANRI Anda.",
    "Buka tautan berikut untuk membuat kata sandi baru (berlaku 1 jam, sekali pakai):",
    o.tautan,
    "",
    "Bila Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini. Kata sandi Anda tidak berubah.",
    "",
    "Hormat kami,",
    "Operator SIDIANRI",
    namaSekolah,
    alamat,
  ].join("\n");
  return { subjek, html, teks, nama: `SIDIANRI · ${namaSekolah}` };
}

async function kirimLewatSekolah(isi: { ke: string; subjek: string; html: string; teks: string; nama: string }) {
  if (!GAS_URL || !GAS_KUNCI) return false;
  try {
    const r = await fetch(GAS_URL, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow",
      body: JSON.stringify({ aksi: "email", kunci: GAS_KUNCI, ...isi }),
    });
    const j = JSON.parse(await r.text());
    return Boolean(j.ok);
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return balas({ error: "Metode tidak didukung" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let isi: Record<string, unknown>;
  try { isi = await req.json(); } catch { return balas({ error: "Data tidak terbaca" }, 400); }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "tanpa-ip";
  const kunciIp = await sidik("ip:" + ip);
  const teks = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  try {
    if (isi.aksi === "daftar") {
      // jebakan robot: kolom tersembunyi terisi → pura-pura berhasil
      if (teks(isi.situs, 100)) return balas({ ok: true });
      const nama = teks(isi.nama, 120);
      const email = teks(isi.email, 160).toLowerCase();
      const noWa = teks(isi.no_wa, 20);
      const username = teks(isi.username, 30).toLowerCase() || null;
      const nip = teks(isi.nip, 30) || null;
      const keterangan = teks(isi.keterangan, 300) || null;
      const peran = (Array.isArray(isi.peran_diminta) ? isi.peran_diminta : []).filter((p) => ["wali_kelas", "guru_mapel"].includes(p as string)) as string[];

      if (nama.length < 3) return balas({ error: "Nama lengkap wajib diisi." }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return balas({ error: "Email tidak valid." }, 400);
      if (!/^(\+?62|0)8\d{7,12}$/.test(noWa.replace(/[\s-]/g, ""))) return balas({ error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." }, 400);
      if (username && !/^[a-z0-9._]{3,30}$/.test(username)) return balas({ error: "Username hanya huruf kecil, angka, titik, atau garis bawah (3–30 karakter)." }, 400);
      if (!peran.length) return balas({ error: "Pilih peran Anda di sekolah." }, 400);

      if (!(await bolehLanjut(admin, "daftar", kunciIp, 3, 60))) return balas({ error: "Terlalu banyak pendaftaran dari perangkat ini. Coba lagi 1 jam lagi." }, 429);
      const { count: antre } = await admin.from("pendaftaran_akun").select("id", { count: "exact", head: true }).eq("status", "menunggu");
      if ((antre ?? 0) >= 50) return balas({ error: "Pendaftaran sedang penuh. Hubungi operator sekolah." }, 429);

      const { data: ada } = await admin.from("profil").select("id").ilike("email", harfiah(email)).limit(1);
      if (ada?.length) return balas({ error: "Email ini sudah punya akun. Silakan masuk, atau pakai Lupa kata sandi." }, 400);
      if (username) {
        const { data: u } = await admin.from("profil").select("id").eq("username", username).limit(1);
        if (u?.length) return balas({ error: "Username ini sudah dipakai. Pilih yang lain atau kosongkan." }, 400);
      }
      const { error } = await admin.from("pendaftaran_akun").insert({
        nama, email, username, nip, no_wa: noWa, peran_diminta: peran, keterangan,
      });
      if (error) {
        if (/pendaftaran_email_menunggu|duplicate/i.test(error.message)) return balas({ error: "Email ini sudah mendaftar dan sedang menunggu persetujuan admin." }, 400);
        throw error;
      }
      return balas({ ok: true });
    }

    if (isi.aksi === "lupa_sandi") {
      const id = teks(isi.identitas, 160).toLowerCase();
      const jawaban = { ok: true, pesan: "Bila akun terdaftar, tautan sudah dikirim ke email." };
      if (id.length < 3) return balas({ error: "Ketik email atau username Anda." }, 400);
      if (!(await bolehLanjut(admin, "lupa_ip", kunciIp, 5, 60))) return balas({ error: "Terlalu banyak permintaan. Coba lagi 1 jam lagi." }, 429);

      const q = admin.from("profil").select("id, nama, email, aktif").limit(1);
      const { data: p } = await (id.includes("@") ? q.ilike("email", harfiah(id)) : q.eq("username", id));
      const orang = p?.[0];
      if (!orang?.aktif || !orang.email) return balas(jawaban);
      if (!(await bolehLanjut(admin, "lupa_akun", await sidik("akun:" + orang.id), 3, 60))) return balas(jawaban);

      const asalMinta = req.headers.get("origin") ?? "";
      const asal = ASAL_DIIZINKAN.some((r) => r.test(asalMinta)) ? asalMinta : ASAL_BAKU;
      const { data: tautan, error } = await admin.auth.admin.generateLink({ type: "recovery", email: orang.email });
      if (error || !tautan?.properties?.hashed_token) throw error ?? new Error("Gagal membuat tautan");
      const url = `${asal}/sandi-baru?token_hash=${encodeURIComponent(tautan.properties.hashed_token)}&type=recovery`;

      const { data: sk } = await admin.from("sekolah").select("nama, alamat, desa, kecamatan, kabupaten, telepon, email").limit(1).maybeSingle();
      const surat = emailSandi({ nama: orang.nama || orang.email, tautan: url, sekolah: (sk ?? {}) as Record<string, string | null> });
      const terkirim = await kirimLewatSekolah({ ke: orang.email, ...surat });
      if (!terkirim) {
        // cadangan: email bawaan Supabase (templatnya diatur di dasbor Supabase)
        await admin.auth.resetPasswordForEmail(orang.email, { redirectTo: `${asal}/sandi-baru` });
      }
      return balas(jawaban);
    }

    return balas({ error: "Aksi tidak dikenal" }, 400);
  } catch (e) {
    console.error(e);
    return balas({ error: "Terjadi gangguan di server. Coba lagi beberapa saat lagi." }, 500);
  }
});
