// Mengurai file Excel Dapodik atau templat SIDIANRI menjadi baris murid siap disimpan.
import { keTanggal, keTeks, normalJudul, type Sel } from "./excel";
import { ALIAS_ID, ALIAS_ROMBEL, KOLOM_DIABAIKAN, KOLOM_SISWA, cocokKolom } from "./kolomSiswa";
import type { Siswa, StatusSiswa } from "./types";

export interface BarisImpor {
  baris: number;                 // nomor baris di Excel
  data: Partial<Siswa>;          // kolom yang terisi saja
  dapodik: Record<string, string>;
  rombel: string | null;
  idLama: string | null;
  masalah: string[];
}

export interface HasilUrai {
  sumber: "dapodik" | "sidianri" | "lain";
  lembar: string;
  kolomDikenal: string[];
  kolomLain: string[];
  baris: BarisImpor[];
}

function cariBarisJudul(rows: Sel[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const j = (rows[i] ?? []).map(normalJudul);
    if (j.some((x) => x === "nama" || x === "nama lengkap" || x === "nama peserta didik") && j.some((x) => x === "nisn" || x === "nipd" || x === "nis")) return i;
  }
  return -1;
}

const AGAMA_BAKU: Record<string, string> = {
  islam: "Islam", kristen: "Kristen", protestan: "Kristen", "kristen protestan": "Kristen", katholik: "Katolik", katolik: "Katolik",
  hindu: "Hindu", budha: "Buddha", buddha: "Buddha", konghucu: "Khonghucu", khonghucu: "Khonghucu",
};

export function uraiLembar(nama: string, rows: Sel[][]): HasilUrai | null {
  const iJudul = cariBarisJudul(rows);
  if (iJudul < 0) return null;
  const atas = rows[iJudul] ?? [];
  const adaSub = atas.some((c) => /^data (ayah|ibu|wali)/.test(normalJudul(c)));
  const bawah = adaSub ? rows[iJudul + 1] ?? [] : [];
  const lebar = Math.max(atas.length, bawah.length);

  const judul: string[] = [];
  const judulAsli: string[] = [];
  for (let c = 0; c < lebar; c++) {
    const a = normalJudul(atas[c]);
    const b = normalJudul(bawah[c]);
    judul.push(b && b !== a ? `${a} ${b}`.trim() : a);
    judulAsli.push([keTeks(atas[c]), b && b !== a ? keTeks(bawah[c]) : null].filter(Boolean).join(" · "));
  }

  const peta: { kol: number; kunci?: keyof Siswa; khusus?: "rombel" | "id"; lain?: string }[] = [];
  const kolomDikenal: string[] = [];
  const kolomLain: string[] = [];
  judul.forEach((j, c) => {
    if (!j || KOLOM_DIABAIKAN.includes(j)) return;
    if (ALIAS_ID.includes(j)) return peta.push({ kol: c, khusus: "id" });
    if (ALIAS_ROMBEL.includes(j)) { kolomDikenal.push(judulAsli[c]); return peta.push({ kol: c, khusus: "rombel" }); }
    const k = cocokKolom(j);
    if (k && !peta.some((p) => p.kunci === k)) { kolomDikenal.push(judulAsli[c]); return peta.push({ kol: c, kunci: k }); }
    if (/^data (ayah|ibu|wali)/.test(j) && /rekening|bank/.test(j)) return;
    kolomLain.push(judulAsli[c]);
    peta.push({ kol: c, lain: judulAsli[c] });
  });

  const sumber: HasilUrai["sumber"] = judul.some((j) => ALIAS_ID.includes(j))
    ? "sidianri"
    : judul.includes("nipd") || judul.includes("rombel saat ini") || adaSub ? "dapodik" : "lain";

  const tipe = new Map(KOLOM_SISWA.map((k) => [k.kunci, k.tipe]));
  const hasil: BarisImpor[] = [];
  const mulai = iJudul + (adaSub ? 2 : 1);

  for (let i = mulai; i < rows.length; i++) {
    const r = rows[i] ?? [];
    if (r.every((c) => c === null || String(c).trim() === "")) continue;
    const b: BarisImpor = { baris: i + 1, data: {}, dapodik: {}, rombel: null, idLama: null, masalah: [] };
    for (const p of peta) {
      const v = r[p.kol] ?? null;
      if (p.khusus === "id") { b.idLama = keTeks(v); continue; }
      if (p.khusus === "rombel") { b.rombel = keTeks(v); continue; }
      if (p.lain) { const t = keTeks(v); if (t) b.dapodik[p.lain] = t; continue; }
      const k = p.kunci!;
      const t = tipe.get(k);
      if (t === "tanggal") {
        const tg = keTanggal(v);
        if (v !== null && String(v).trim() && !tg) b.masalah.push(`Tanggal tidak terbaca: ${v}`);
        if (tg) (b.data as Record<string, unknown>)[k] = tg;
      } else if (t === "angka") {
        const n = parseInt(String(v ?? "").replace(/\D/g, ""), 10);
        if (!isNaN(n)) (b.data as Record<string, unknown>)[k] = n;
      } else if (t === "jk") {
        const s = normalJudul(v);
        if (s) b.data.jk = s.startsWith("l") ? "L" : s.startsWith("p") ? "P" : null;
      } else if (t === "status") {
        const s = normalJudul(v);
        if (["aktif", "lulus", "pindah", "keluar"].includes(s)) b.data.status = s as StatusSiswa;
      } else if (t === "agama") {
        const s = normalJudul(v);
        if (s) b.data.agama = AGAMA_BAKU[s] ?? keTeks(v);
      } else {
        let s = keTeks(v);
        if (s && typeof v === "number" && ["nisn", "nik", "nis", "hp", "telp_ortu", "telp_wali"].includes(k)) s = String(Math.round(v));
        if (s) (b.data as Record<string, unknown>)[k] = s;
      }
    }
    if (!b.data.nama) {
      // baris kosong/penutup (misalnya "Jumlah"): lewati diam-diam bila memang tak berisi
      if (Object.keys(b.data).length === 0) continue;
      b.masalah.push("Nama kosong");
    }
    if (b.data.nisn) {
      let n = b.data.nisn.replace(/\D/g, "");
      if (n.length === 9) n = "0" + n; // angka nol di depan hilang di Excel
      if (n.length !== 10) { b.masalah.push(`NISN bukan 10 angka (${b.data.nisn}), dikosongkan`); delete b.data.nisn; }
      else b.data.nisn = n;
    }
    hasil.push(b);
  }
  return { sumber, lembar: nama, kolomDikenal, kolomLain, baris: hasil };
}

/** Coba setiap lembar; ambil yang pertama berisi judul kolom murid. */
export function uraiBuku(lembar: { nama: string; baris: Sel[][] }[]): HasilUrai | null {
  for (const l of lembar) {
    const h = uraiLembar(l.nama, l.baris);
    if (h && h.baris.length) return h;
  }
  return null;
}

/** Kunci pencocokan murid yang sudah ada: ID → NISN → nama + tanggal lahir. */
export function cariLama(b: BarisImpor, lama: Siswa[]) {
  const id = new Map(lama.map((s) => [s.id, s]));
  if (b.idLama && id.has(b.idLama)) return id.get(b.idLama)!;
  if (b.data.nisn) {
    const s = lama.find((x) => x.nisn === b.data.nisn);
    if (s) return s;
  }
  if (b.data.nama && b.data.tanggal_lahir) {
    const n = b.data.nama.toLowerCase().replace(/\s+/g, " ");
    return lama.find((x) => x.nama.toLowerCase().replace(/\s+/g, " ") === n && x.tanggal_lahir === b.data.tanggal_lahir);
  }
  return undefined;
}
