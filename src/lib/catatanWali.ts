// Draf catatan wali kelas yang unik per anak (blueprint): [kekuatan spesifik] + [bukti/capaian] + [harapan langkah berikutnya].
// Disusun dari data anak itu sendiri; tanpa membandingkan dengan teman dan tanpa label negatif. Wali kelas tetap wajib menyunting.
// Catatan wali TIDAK menyebut angka nilai, juara lomba, atau penghargaan (sudah ada di bagian lain rapor).
import { DIMENSI, type Dimensi } from "./types";

export type BahanCatatan = {
  /** nama panggilan; kosong = cukup "Ananda" */
  pgl: string;
  /** kunci tetap untuk memilih variasi kalimat (mis. id murid), agar draf tetap beragam walau tanpa nama */
  kunci?: string;
  nilai: { mapel: string; nilai: number }[];
  tpTercapai: { mapel: string; tp: string }[];
  tpBelum: { mapel: string; tp: string }[];
  sikapMenonjol: string[];
  sikapDibina: string[];
  kokurikuler: { dimensi: Dimensi; skor: number }[];
  prestasi: { nama: string; peringkat: string; tingkat: string }[];
  ekskul: { nama: string; predikat: string }[];
  absen: number | null;
};

const kecil = (t: string) => t.trim().replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase());
const gabung = (x: string[]) => (x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} dan ${x[x.length - 1]}`);
/** Pilih varian kalimat tetap per anak (bukan acak) supaya draf berbeda antaranak tetapi stabil bila disusun ulang. */
function pilih<T>(kunci: string, daftar: T[]): T {
  let h = 0;
  for (const c of kunci) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return daftar[h % daftar.length];
}

export function susunDrafCatatan(b: BahanCatatan): string {
  const p = b.kunci ?? b.pgl;
  const A = b.pgl ? `Ananda ${b.pgl}` : "Ananda";
  const urut = [...b.nilai].sort((a, c) => c.nilai - a.nilai);
  const kuat = urut[0];
  const tpKuat = kuat ? b.tpTercapai.find((t) => t.mapel === kuat.mapel) : b.tpTercapai[0];
  const dimensi = [...b.kokurikuler].sort((a, c) => c.skor - a.skor)[0];
  const labelDim = dimensi ? DIMENSI.find((d) => d.kode === dimensi.dimensi)?.frasa : null;

  // 1. kekuatan spesifik
  let kekuatan: string;
  if (b.sikapMenonjol.length) {
    const s = b.sikapMenonjol.slice(0, 2).map(kecil);
    kekuatan = pilih(p + "k", [
      `${A} ${s.length > 1 ? `${s[0]} serta ${s[1]}` : s[0]}`,
      `${A} dikenal ${s.length > 1 ? `${s[0]} serta ${s[1]}` : s[0]}`,
    ]);
  } else if (kuat) {
    kekuatan = pilih(p + "k", [`${A} menunjukkan kemampuan yang baik dalam ${kuat.mapel}`, `${A} tekun belajar, terutama dalam ${kuat.mapel}`]);
  } else {
    kekuatan = `${A} mengikuti kegiatan belajar dengan baik`;
  }

  // 2. bukti dari data anak
  const bukti: string[] = [];
  // tanpa angka nilai dan tanpa juara/penghargaan: bukti diambil dari TP yang dikuasai dan kebiasaan anak
  if (tpKuat) bukti.push(`kemampuannya dalam ${kecil(tpKuat.tp)}${kuat && b.sikapMenonjol.length ? ` pada ${kuat.mapel}` : ""}`);
  else if (kuat && b.sikapMenonjol.length) bukti.push(`kesungguhannya belajar ${kuat.mapel}`);
  const ek = b.ekskul.find((e) => e.predikat === "Sangat Baik") ?? b.ekskul.find((e) => e.predikat === "Baik");
  if (ek) bukti.push(`keaktifannya dalam ekstrakurikuler ${ek.nama}`);
  if (labelDim && bukti.length < 3) bukti.push(`perannya yang menonjol dalam ${labelDim} pada kegiatan kokurikuler`);
  if (b.absen === 0 && bukti.length < 3) bukti.push("kehadirannya yang penuh sepanjang semester");
  const kalimat1 = bukti.length
    ? `${kekuatan}, ${pilih(p + "b", ["terlihat dari", "tampak dari", "ditunjukkan oleh"])} ${gabung(bukti.slice(0, 3))}.`
    : `${kekuatan}.`;

  // 3. satu harapan yang membangun (tanpa label negatif)
  let harapan: string;
  if (b.sikapDibina.length) {
    harapan = pilih(p + "h", [
      `Ayo terus belajar untuk makin ${kecil(b.sikapDibina[0])}, karena Ananda pasti bisa.`,
      `Teruslah berlatih agar makin ${kecil(b.sikapDibina[0])} setiap hari.`,
    ]);
  } else if (b.tpBelum.length) {
    const t = b.tpBelum[0];
    harapan = pilih(p + "h", [
      `Terus kembangkan kemampuan ${kecil(t.tp)} pada ${t.mapel} agar pemahamanmu makin kuat.`,
      `Semester depan, mari perkuat ${kecil(t.tp)} pada ${t.mapel} dengan rajin berlatih di rumah.`,
    ]);
  } else {
    // hindari harapan yang mengulang sikap yang sudah menonjol
    const sudah = b.sikapMenonjol.join(" ").toLowerCase();
    const pilihan: [string, string][] = [
      ["mencoba", "Pertahankan semangat belajarmu dan teruslah berani mencoba hal baru."],
      ["bertanya", "Terus kembangkan keberanian bertanya agar pemahamanmu makin luas."],
      ["menolong", "Teruslah menjadi teladan dan bantu teman yang membutuhkan."],
      ["membaca", "Luangkan waktu membaca setiap hari agar wawasanmu makin luas."],
    ];
    const cocok = pilihan.filter(([k]) => !sudah.includes(k)).map(([, t]) => t);
    harapan = pilih(p + "h", cocok.length ? cocok : pilihan.map(([, t]) => t));
  }
  return `${kalimat1} ${harapan}`;
}

const kataKata = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
/** Kemiripan dua catatan (0–1) dari pasangan kata berurutan; nama anak diabaikan. */
export function kemiripan(a: string, b: string, abaikan: string[] = []) {
  const buang = new Set(abaikan.flatMap(kataKata));
  const pasang = (t: string) => {
    const w = kataKata(t).filter((x) => !buang.has(x));
    return new Set(w.slice(1).map((x, i) => w[i] + " " + x));
  };
  const A = pasang(a), B = pasang(b);
  if (!A.size || !B.size) return 0;
  let sama = 0;
  for (const x of A) if (B.has(x)) sama++;
  return sama / (A.size + B.size - sama);
}
