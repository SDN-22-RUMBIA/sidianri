// Baca/tulis Excel (.xlsx) di browser. ExcelJS dimuat hanya saat diperlukan.
import type { Workbook, Worksheet, CellValue } from "exceljs";

async function muatExcel() {
  const m = await import("exceljs");
  return (m.default ?? m) as typeof import("exceljs");
}

export type Sel = string | number | boolean | Date | null;

function nilaiSel(v: CellValue): Sel {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    if ("result" in v) return nilaiSel((v as { result: CellValue }).result);
    if ("richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
    if ("text" in v) return String((v as { text: unknown }).text);
    if ("error" in v) return null;
    return String(v);
  }
  return v as Sel;
}

export interface LembarBaca {
  nama: string;
  baris: Sel[][];
}

/** Baca semua lembar sebagai tabel (array baris × kolom). Sel gabungan diisi nilai sel induknya. */
export async function bacaExcel(file: File): Promise<LembarBaca[]> {
  const ExcelJS = await muatExcel();
  const wb: Workbook = new ExcelJS.Workbook();
  const buf = await file.arrayBuffer();
  if (/\.csv$/i.test(file.name)) {
    const teks = new TextDecoder().decode(buf);
    const pemisah = (teks.split("\n")[0].match(/;/g)?.length ?? 0) > (teks.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
    return [{ nama: file.name, baris: teks.split(/\r?\n/).filter(Boolean).map((l) => l.split(pemisah).map((s) => s.replace(/^"|"$/g, "").trim() || null)) }];
  }
  await wb.xlsx.load(buf);
  const hasil: LembarBaca[] = [];
  wb.eachSheet((ws: Worksheet) => {
    const baris: Sel[][] = [];
    const maxKol = ws.columnCount;
    ws.eachRow({ includeEmpty: true }, (row, nomor) => {
      const r: Sel[] = [];
      for (let c = 1; c <= maxKol; c++) {
        const cell = row.getCell(c);
        const v = cell.isMerged && cell.master ? cell.master.value : cell.value;
        r.push(nilaiSel(v));
      }
      baris[nomor - 1] = r;
    });
    for (let i = 0; i < baris.length; i++) if (!baris[i]) baris[i] = [];
    hasil.push({ nama: ws.name, baris });
  });
  return hasil;
}

export interface KolomTulis {
  judul: string;
  kunci: string;
  lebar?: number;
  sembunyi?: boolean;
}

export interface LembarTulis {
  nama: string;
  kolom: KolomTulis[];
  data: Record<string, unknown>[];
}

/** Buat file .xlsx dan unduh. Lembar "Petunjuk" ditambahkan bila diberi. */
export async function unduhExcel(namaFile: string, lembar: LembarTulis[], petunjuk?: string[]) {
  const ExcelJS = await muatExcel();
  const wb = new ExcelJS.Workbook();
  wb.creator = "SIDIANRI";
  wb.created = new Date();
  for (const l of lembar) {
    const ws = wb.addWorksheet(l.nama, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = l.kolom.map((k) => ({ header: k.judul, key: k.kunci, width: k.lebar ?? 18, hidden: k.sembunyi }));
    l.data.forEach((d) => ws.addRow(d));
    const kepala = ws.getRow(1);
    kepala.font = { bold: true, color: { argb: "FFFFFFFF" } };
    kepala.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E5AA8" } };
    kepala.height = 22;
    ws.columns.forEach((c) => {
      if (c && c.numFmt === undefined) c.numFmt = "@";
    });
  }
  if (petunjuk?.length) {
    const ws = wb.addWorksheet("Petunjuk");
    ws.getColumn(1).width = 110;
    ws.addRow(["Petunjuk pengisian"]).font = { bold: true, size: 14 };
    petunjuk.forEach((p) => ws.addRow([p]).alignment = { wrapText: true });
  }
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = namaFile.endsWith(".xlsx") ? namaFile : namaFile + ".xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Normalkan judul kolom untuk dicocokkan: huruf kecil, tanpa tanda baca. */
export function normalJudul(s: unknown): string {
  return String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Ubah nilai sel menjadi tanggal ISO (yyyy-mm-dd) bila memungkinkan. */
const NAMA_BULAN: Record<string, number> = {
  jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6,
  jul: 7, juli: 7, agu: 8, agt: 8, agustus: 8, aug: 8, sep: 9, september: 9, okt: 10, oktober: 10, oct: 10,
  nov: 11, november: 11, des: 12, desember: 12, dec: 12,
};
export function keTanggal(v: Sel): string | null {
  if (v === null || v === "") return null;
  const iso = (y: number, m: number, d: number) => {
    if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };
  if (v instanceof Date) return iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number") {
    const t = new Date(Math.round((v - 25569) * 86400000));
    return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m && NAMA_BULAN[m[2].toLowerCase()]) return iso(+m[3], NAMA_BULAN[m[2].toLowerCase()], +m[1]);
  return null;
}

export function keTeks(v: Sel): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return keTanggal(v);
  const s = String(v).trim();
  return s === "" || s === "-" ? null : s;
}
