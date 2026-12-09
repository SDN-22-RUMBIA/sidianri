// SIDIANRI · kelola-pengguna
// Membuat akun guru, menyetujui pendaftaran, dan mengganti kata sandi. Hanya bisa dipakai admin aktif.
// Kunci service role hanya ada di server Supabase, tidak pernah di aplikasi.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PERAN = ["superadmin", "kepala_sekolah", "wali_kelas", "guru_mapel"];

function balas(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

type DataGuru = {
  email: string;
  username?: string;
  sandi: string;
  nama: string;
  nip?: string;
  no_wa?: string;
  peran: string[];
};

function periksa(g: DataGuru): string | null {
  if (!g.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email)) return "Email tidak valid";
  if (!g.sandi || g.sandi.length < 8) return "Kata sandi minimal 8 karakter";
  if (!g.nama || !g.nama.trim()) return "Nama wajib diisi";
  if (!Array.isArray(g.peran) || g.peran.length === 0) return "Pilih minimal satu peran";
  if (g.peran.some((p) => !PERAN.includes(p))) return "Peran tidak dikenal";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return balas({ error: "Metode tidak didukung" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const kunciServis = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, kunciServis, { auth: { persistSession: false } });

  // Siapa yang memanggil?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: pemanggil, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !pemanggil?.user) return balas({ error: "Silakan masuk terlebih dahulu" }, 401);

  const { data: profil } = await admin
    .from("profil")
    .select("peran, aktif")
    .eq("id", pemanggil.user.id)
    .single();
  if (!profil?.aktif || !(profil.peran as string[]).includes("superadmin")) {
    return balas({ error: "Hanya admin yang dapat mengelola akun" }, 403);
  }

  let isi: { aksi: string; [k: string]: unknown };
  try {
    isi = await req.json();
  } catch {
    return balas({ error: "Data tidak terbaca" }, 400);
  }

  const buatSatu = async (g: DataGuru) => {
    const salah = periksa(g);
    if (salah) return { email: g.email, ok: false, pesan: salah };
    const { data, error } = await admin.auth.admin.createUser({
      email: g.email.trim().toLowerCase(),
      password: g.sandi,
      email_confirm: true,
      app_metadata: {
        sidianri: {
          nama: g.nama.trim(),
          nip: g.nip?.toString().trim() || null,
          no_wa: g.no_wa?.toString().trim() || null,
          username: g.username?.toString().trim().toLowerCase() || null,
          peran: g.peran,
        },
      },
    });
    if (error) {
      const pesan = /already|registered|exists/i.test(error.message)
        ? "Email sudah terdaftar"
        : error.message;
      return { email: g.email, ok: false, pesan };
    }
    // sandi dari admin = sandi sementara; guru diminta menggantinya setelah masuk
    if (data.user?.id) await admin.from("profil").update({ sandi_sementara: true }).eq("id", data.user.id);
    return { email: g.email, ok: true, id: data.user?.id };
  };

  switch (isi.aksi) {
    case "buat": {
      const hasil = await buatSatu(isi.data as DataGuru);
      return balas(hasil, hasil.ok ? 200 : 400);
    }
    case "buat_banyak": {
      const daftar = (isi.data as DataGuru[]) ?? [];
      if (daftar.length > 100) return balas({ error: "Maksimal 100 akun sekali impor" }, 400);
      const hasil = [];
      for (const g of daftar) hasil.push(await buatSatu(g));
      return balas({ hasil });
    }
    case "ganti_sandi": {
      const id = isi.id as string;
      const sandi = isi.sandi as string;
      if (!id || !sandi || sandi.length < 8) return balas({ error: "Kata sandi minimal 8 karakter" }, 400);
      const { error } = await admin.auth.admin.updateUserById(id, { password: sandi });
      if (error) return balas({ error: error.message }, 400);
      await admin.from("profil").update({ sandi_sementara: true }).eq("id", id);
      return balas({ ok: true });
    }
    case "ganti_email": {
      const id = isi.id as string;
      const email = (isi.email as string)?.trim().toLowerCase();
      if (!id || !email) return balas({ error: "Email wajib diisi" }, 400);
      const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
      if (error) return balas({ error: error.message }, 400);
      await admin.from("profil").update({ email }).eq("id", id);
      return balas({ ok: true });
    }
    case "setujui_daftar": {
      const { data: d } = await admin.from("pendaftaran_akun").select("*").eq("id", isi.id as string).maybeSingle();
      if (!d) return balas({ error: "Pendaftaran tidak ditemukan" }, 404);
      if (d.status !== "menunggu") return balas({ error: "Pendaftaran ini sudah diputuskan" }, 400);
      const hasil = await buatSatu({
        email: d.email, nama: d.nama, nip: d.nip ?? undefined, no_wa: d.no_wa ?? undefined,
        username: (isi.username as string | null) || d.username || undefined,
        sandi: isi.sandi as string, peran: (isi.peran as string[]) ?? [],
      });
      if (!hasil.ok) return balas({ error: hasil.pesan }, 400);
      await admin.from("pendaftaran_akun").update({
        status: "disetujui", profil_id: hasil.id, diputuskan_oleh: pemanggil.user.id, diputuskan_pada: new Date().toISOString(),
      }).eq("id", d.id);
      const { data: p } = await admin.from("profil").select("username").eq("id", hasil.id!).single();
      return balas({ ok: true, id: hasil.id, username: p?.username ?? "" });
    }
    default:
      return balas({ error: "Aksi tidak dikenal" }, 400);
  }
});
