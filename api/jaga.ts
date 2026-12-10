// Jadwal harian Vercel: memanggil Supabase agar proyek tidak tertidur (proyek gratis dijeda setelah 7 hari tanpa aktivitas).
declare const process: { env: Record<string, string | undefined> };
export async function GET() {
  const url = process.env.VITE_SUPABASE_URL;
  const kunci = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !kunci) return Response.json({ ok: false, error: "Alamat/kunci Supabase belum diatur" }, { status: 500 });
  const r = await fetch(`${url}/rest/v1/rpc/jaga_aktif`, {
    method: "POST",
    headers: { apikey: kunci, Authorization: `Bearer ${kunci}`, "Content-Type": "application/json" },
    body: "{}",
  });
  return Response.json({ ok: r.ok, status: r.status, waktu: await r.text() }, { status: r.ok ? 200 : 502 });
}
