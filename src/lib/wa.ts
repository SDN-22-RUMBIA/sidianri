// Bagikan ke WhatsApp lewat tautan wa.me (tanpa biaya, tanpa API). Tidak pernah dipakai untuk catatan pembinaan.

/** "0812-3456 789" / "+62 812…" / "62812…" → "62812…"; null bila bukan nomor HP. */
export function nomorWa(raw?: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
}

/** Tautan wa.me; tanpa nomor → pengguna memilih kontak/grup sendiri. */
export function tautanWa(teks: string, nomor?: string | null) {
  const n = nomorWa(nomor);
  return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(teks)}`;
}

export function bukaWa(teks: string, nomor?: string | null) {
  window.open(tautanWa(teks, nomor), "_blank", "noopener");
}

/** Nomor orang tua/wali murid yang paling mungkin aktif. */
export const nomorOrtu = (s: { telp_ortu?: string | null; telp_wali?: string | null; hp?: string | null }) =>
  nomorWa(s.telp_ortu) ?? nomorWa(s.telp_wali) ?? nomorWa(s.hp);

export const salamPembuka = () => {
  const j = new Date().getHours();
  return j < 11 ? "Selamat pagi" : j < 15 ? "Selamat siang" : j < 18 ? "Selamat sore" : "Selamat malam";
};
