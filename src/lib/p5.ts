// Projek Penguatan Profil Pelajar Pancasila (P5): katalog dimensi, elemen, sub-elemen, tema SD, dan penyusun catatan.
import type { Capaian, Dimensi } from "./types";

export type SubElemen = { kode: string; dimensi: string; elemen: string; sub: string };
export type NilaiP5 = "BB" | "MB" | "BSH" | "SB";
export const LABEL_NILAI_P5: Record<NilaiP5, string> = {
  BB: "Belum Berkembang", MB: "Mulai Berkembang", BSH: "Berkembang Sesuai Harapan", SB: "Sangat Berkembang",
};
export const TINGKAT_P5: NilaiP5[] = ["BB", "MB", "BSH", "SB"];

export const TEMA_P5 = [
  "Gaya Hidup Berkelanjutan", "Kearifan Lokal", "Bhinneka Tunggal Ika", "Bangunlah Jiwa dan Raganya",
  "Suara Demokrasi", "Berekayasa dan Berteknologi untuk Membangun NKRI", "Kewirausahaan",
];

const D: { dimensi: string; kokurikuler: Dimensi; elemen: { nama: string; sub: string[] }[] }[] = [
  { dimensi: "Beriman, bertakwa kepada Tuhan YME, dan berakhlak mulia", kokurikuler: "keimanan", elemen: [
    { nama: "Akhlak beragama", sub: ["Mengenal dan mencintai Tuhan Yang Maha Esa", "Pemahaman agama/kepercayaan", "Pelaksanaan ritual ibadah"] },
    { nama: "Akhlak pribadi", sub: ["Integritas", "Merawat diri secara fisik, mental, dan spiritual"] },
    { nama: "Akhlak kepada manusia", sub: ["Mengutamakan persamaan dengan orang lain dan menghargai perbedaan", "Berempati kepada orang lain"] },
    { nama: "Akhlak kepada alam", sub: ["Memahami keterhubungan ekosistem bumi", "Menjaga lingkungan alam sekitar"] },
    { nama: "Akhlak bernegara", sub: ["Melaksanakan hak dan kewajiban sebagai warga negara Indonesia"] },
  ] },
  { dimensi: "Berkebinekaan global", kokurikuler: "kewargaan", elemen: [
    { nama: "Mengenal dan menghargai budaya", sub: ["Mendalami budaya dan identitas budaya", "Mengeksplorasi dan membandingkan pengetahuan budaya, kepercayaan, serta praktiknya", "Menumbuhkan rasa menghormati terhadap keanekaragaman budaya"] },
    { nama: "Komunikasi dan interaksi antarbudaya", sub: ["Berkomunikasi antarbudaya", "Mempertimbangkan dan menumbuhkan berbagai perspektif"] },
    { nama: "Refleksi dan tanggung jawab terhadap pengalaman kebinekaan", sub: ["Refleksi terhadap pengalaman kebinekaan", "Menghilangkan stereotip dan prasangka", "Menyelaraskan perbedaan budaya"] },
    { nama: "Berkeadilan sosial", sub: ["Aktif membangun masyarakat yang inklusif, adil, dan berkelanjutan", "Berpartisipasi dalam proses pengambilan keputusan bersama", "Memahami peran individu dalam demokrasi"] },
  ] },
  { dimensi: "Bergotong royong", kokurikuler: "kolaborasi", elemen: [
    { nama: "Kolaborasi", sub: ["Kerja sama", "Komunikasi untuk mencapai tujuan bersama", "Saling-ketergantungan positif", "Koordinasi sosial"] },
    { nama: "Kepedulian", sub: ["Tanggap terhadap lingkungan sosial", "Persepsi sosial"] },
    { nama: "Berbagi", sub: ["Berbagi"] },
  ] },
  { dimensi: "Mandiri", kokurikuler: "kemandirian", elemen: [
    { nama: "Pemahaman diri dan situasi yang dihadapi", sub: ["Mengenali kualitas dan minat diri serta tantangan yang dihadapi", "Mengembangkan refleksi diri"] },
    { nama: "Regulasi diri", sub: ["Regulasi emosi", "Penetapan tujuan belajar, prestasi, dan pengembangan diri", "Menunjukkan inisiatif dan bekerja secara mandiri", "Mengembangkan pengendalian dan disiplin diri", "Percaya diri, tangguh, dan adaptif"] },
  ] },
  { dimensi: "Bernalar kritis", kokurikuler: "penalaran_kritis", elemen: [
    { nama: "Memperoleh dan memproses informasi dan gagasan", sub: ["Mengajukan pertanyaan", "Mengidentifikasi, mengklarifikasi, dan mengolah informasi dan gagasan"] },
    { nama: "Menganalisis dan mengevaluasi penalaran dan prosedurnya", sub: ["Menganalisis dan mengevaluasi penalaran dan prosedurnya"] },
    { nama: "Refleksi pemikiran dan proses berpikir", sub: ["Merefleksi dan mengevaluasi pemikirannya sendiri"] },
  ] },
  { dimensi: "Kreatif", kokurikuler: "kreativitas", elemen: [
    { nama: "Menghasilkan gagasan yang orisinal", sub: ["Menghasilkan gagasan yang orisinal"] },
    { nama: "Menghasilkan karya dan tindakan yang orisinal", sub: ["Menghasilkan karya dan tindakan yang orisinal"] },
    { nama: "Memiliki keluwesan berpikir dalam mencari alternatif solusi", sub: ["Memiliki keluwesan berpikir dalam mencari alternatif solusi permasalahan"] },
  ] },
];

export const KATALOG_P5: { dimensi: string; kokurikuler: Dimensi; elemen: { nama: string; sub: SubElemen[] }[] }[] = D.map((d, i) => ({
  dimensi: d.dimensi, kokurikuler: d.kokurikuler,
  elemen: d.elemen.map((e, j) => ({ nama: e.nama, sub: e.sub.map((s, k) => ({ kode: `d${i + 1}.e${j + 1}.s${k + 1}`, dimensi: d.dimensi, elemen: e.nama, sub: s })) })),
}));

export const dimensiKokurikuler = (namaDimensi: string): Dimensi | null => D.find((d) => d.dimensi === namaDimensi)?.kokurikuler ?? null;

const kecil = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
function daftarKata(x: string[]) {
  return x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} serta ${x[x.length - 1]}`;
}

/** Draf catatan proses: kekuatan dulu, lalu satu harapan yang membangun. */
export function draftCatatanP5(pgl: string, namaProjek: string, sub: SubElemen[], nilai: Record<string, NilaiP5 | undefined>) {
  const kuat = sub.filter((s) => nilai[s.kode] === "SB").map((s) => kecil(s.sub));
  const sesuai = sub.filter((s) => nilai[s.kode] === "BSH").map((s) => kecil(s.sub));
  const latih = sub.filter((s) => nilai[s.kode] === "BB" || nilai[s.kode] === "MB").map((s) => kecil(s.sub));
  if (!kuat.length && !sesuai.length && !latih.length) return "";
  const k: string[] = [];
  if (kuat.length) k.push(`Selama projek ${namaProjek}, Ananda ${pgl} sangat berkembang dalam ${daftarKata(kuat.slice(0, 3))}.`);
  if (sesuai.length) k.push(`${kuat.length ? "Ananda juga" : `Selama projek ${namaProjek}, Ananda ${pgl}`} berkembang sesuai harapan dalam ${daftarKata(sesuai.slice(0, 3))}.`);
  if (!kuat.length && !sesuai.length) k.push(`Selama projek ${namaProjek}, Ananda ${pgl} mengikuti setiap tahap kegiatan dengan baik.`);
  if (latih.length) k.push(`Dengan pendampingan dan latihan, Ananda dapat terus mengembangkan kemampuan ${daftarKata(latih.slice(0, 2))}.`);
  return k.join(" ");
}

/** Capaian P5 → capaian kokurikuler per dimensi (rata-rata tingkat sub-elemen). */
export function keKokurikuler(sub: SubElemen[], nilai: Record<string, NilaiP5 | undefined>) {
  const skor: Record<NilaiP5, number> = { BB: 1, MB: 2, BSH: 3, SB: 4 };
  const per = new Map<Dimensi, number[]>();
  for (const s of sub) {
    const n = nilai[s.kode];
    const d = dimensiKokurikuler(s.dimensi);
    if (!n || !d) continue;
    per.set(d, [...(per.get(d) ?? []), skor[n]]);
  }
  return [...per.entries()].map(([d, x]) => {
    const r = x.reduce((a, b) => a + b, 0) / x.length;
    return { dimensi: d, capaian: (r >= 3.5 ? "sangat_baik" : r >= 2.5 ? "baik" : "perlu_penguatan") as Capaian };
  });
}
