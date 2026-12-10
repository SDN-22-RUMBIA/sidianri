// Ikon menu berwarna bergaya 3D lembut (gambar asli SIDIANRI, SVG tanpa berkas gambar).
import { useId, type ReactNode } from "react";

const W = {
  hijau: ["#63DB9C", "#1E9E5A", "#127341"],
  ungu: ["#B39BFF", "#6D3FD6", "#4E25A8"],
  biru: ["#6FB0FF", "#1E5AA8", "#143F78"],
  oranye: ["#FFD06B", "#F0841F", "#C2620C"],
  merah: ["#FF9A9A", "#E0435A", "#AE2B42"],
  teal: ["#6BE6E0", "#0E8FA0", "#096776"],
  emas: ["#FFE68A", "#F5A800", "#C78300"],
  malam: ["#4E7FD6", "#0E2A57", "#071a3a"],
  pink: ["#FFA8CF", "#E0488C", "#AF2E68"],
  abu: ["#DDE5F0", "#8C9DB8", "#66778F"],
} as const;
type Warna = keyof typeof W;

export type NamaIkon =
  | "absensi" | "jurnal" | "nilai" | "rapor" | "murid" | "catatan" | "kokurikuler" | "prestasi" | "pembinaan"
  | "pantauan" | "pengumuman" | "cetak" | "bukuInduk" | "panduan" | "pengaturan" | "kenaikan" | "kalender" | "projek" | "mutu" | "sikap" | "grafik" | "surat" | "guru" | "bantuan" | "rapat"
  | "pengganti" | "periode" | "statistik" | "log" | "saran";

function Gambar({ nama, g, d }: { nama: NamaIkon; g: (w: Warna) => string; d: (w: Warna) => string }): ReactNode {
  switch (nama) {
    case "absensi":
      return <>
        <rect x="12" y="13" width="40" height="44" rx="9" fill={d("hijau")} />
        <rect x="12" y="10" width="40" height="44" rx="9" fill={g("hijau")} />
        <rect x="18" y="17" width="28" height="31" rx="4.5" fill="#fff" />
        <rect x="23" y="5" width="18" height="10" rx="4" fill={g("emas")} />
        <circle cx="32" cy="9.5" r="2" fill="#fff" opacity=".85" />
        <rect x="22" y="24" width="15" height="3.4" rx="1.7" fill="#CDEBD9" />
        <rect x="22" y="31" width="10" height="3.4" rx="1.7" fill="#CDEBD9" />
        <circle cx="43" cy="45" r="10" fill={g("biru")} stroke="#fff" strokeWidth="2.6" />
        <path d="M38.6 45.2l3.2 3.2 6-6.4" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "jurnal":
      return <>
        <path d="M6 21Q19 16 32 22Q45 16 58 21V53Q45 48 32 54Q19 48 6 53Z" fill={d("ungu")} />
        <path d="M6 18Q19 13 32 19Q45 13 58 18V50Q45 45 32 51Q19 45 6 50Z" fill={g("ungu")} />
        <path d="M10 17Q21 13 31 18V47Q21 42 10 46Z" fill="#fff" />
        <path d="M54 17Q43 13 33 18V47Q43 42 54 46Z" fill="#F1ECFF" />
        <path d="M14 24Q20 22 27 25M14 30Q20 28 27 31M14 36Q20 34 24 36" stroke="#D8CBFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M37 25Q43 22 49 24M37 31Q43 28 49 30" stroke="#D8CBFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M44 12h7v17l-3.5-3-3.5 3z" fill={g("emas")} />
      </>;
    case "nilai":
      return <>
        <rect x="11" y="11" width="33" height="45" rx="7" fill={d("biru")} />
        <rect x="11" y="8" width="33" height="45" rx="7" fill={g("biru")} />
        <rect x="16" y="14" width="23" height="33" rx="3.5" fill="#fff" />
        <text x="27.5" y="33" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1E5AA8" fontFamily="inherit">A+</text>
        <rect x="20" y="38" width="15" height="3" rx="1.5" fill="#D6E5FA" />
        <g transform="rotate(32 47 36)">
          <rect x="43" y="17" width="8.5" height="27" rx="2.4" fill={g("oranye")} />
          <rect x="43" y="14" width="8.5" height="5.5" rx="2.4" fill="#FF8FA3" />
          <path d="M43 44h8.5l-4.25 9z" fill="#FBD9AE" />
          <path d="M45.8 50h2.9l-1.45 3z" fill="#4A3B2E" />
        </g>
      </>;
    case "rapor":
      return <>
        <rect x="10" y="12" width="35" height="45" rx="7" fill={d("oranye")} />
        <rect x="10" y="9" width="35" height="45" rx="7" fill={g("oranye")} />
        <rect x="15.5" y="15" width="24" height="31" rx="3.5" fill="#fff" />
        <rect x="20" y="21" width="15" height="3.2" rx="1.6" fill="#FCE3C4" />
        <rect x="20" y="27" width="11" height="3.2" rx="1.6" fill="#FCE3C4" />
        <rect x="20" y="33" width="13" height="3.2" rx="1.6" fill="#FCE3C4" />
        <path d="M38.5 46l-2.5 13 5-3 3 3.5 1-12z" fill="#E0435A" />
        <path d="M49.5 46l2.5 13-5-3-3 3.5-1-12z" fill="#AE2B42" />
        <circle cx="44" cy="42" r="9.5" fill={g("emas")} stroke="#fff" strokeWidth="2.4" />
        <path d="M44 37.2l1.5 3.1 3.4.4-2.5 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4-2.5-2.3 3.4-.4z" fill="#fff" />
      </>;
    case "murid":
      return <>
        <path d="M27 54Q27 35 41 35Q55 35 55 54Z" fill={g("pink")} />
        <circle cx="41" cy="23" r="8.5" fill="#FFD3AE" />
        <path d="M32.5 22Q33 13 41 13Q50 13 49.5 22Q46 17 41 18Q36 18 32.5 22Z" fill="#3A2A22" />
        <path d="M8 56Q8 37 24 37Q40 37 40 56Z" fill={d("biru")} />
        <path d="M8 54Q8 35 24 35Q40 35 40 54Z" fill={g("biru")} />
        <circle cx="24" cy="24" r="9.5" fill="#FFD9B8" />
        <path d="M14.5 23Q15 12.5 24 12.5Q33.5 12.5 33.5 22Q29 18 21 19Q17 20 14.5 23Z" fill="#2E2119" />
        <path d="M19 43h10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".7" />
      </>;
    case "catatan":
      return <>
        <rect x="13" y="11" width="34" height="46" rx="7" fill={d("teal")} />
        <rect x="13" y="8" width="34" height="46" rx="7" fill={g("teal")} />
        <rect x="21" y="15" width="21" height="9" rx="2.5" fill="#fff" />
        <path d="M21 31h19M21 37h14" stroke="#fff" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round" />
        {[16, 25, 34, 43].map((y) => <rect key={y} x="9.5" y={y} width="8" height="4" rx="2" fill={g("abu")} />)}
        <g transform="rotate(35 49 34)">
          <rect x="45.5" y="14" width="7" height="30" rx="3" fill={g("malam")} />
          <path d="M45.5 44h7l-3.5 8z" fill={g("emas")} />
          <rect x="45.5" y="20" width="7" height="3" fill="#FFB52E" />
        </g>
      </>;
    case "kokurikuler":
      return <>
        <path d="M32 40C32 28 23 21 12 23C14 35 23 40 32 40Z" fill={g("hijau")} />
        <path d="M32 37C32 23 41 14 54 16C52 30 43 37 32 37Z" fill={g("hijau")} />
        <path d="M32 40C32 30 27 26 20 26M32 37C33 28 39 22 46 21" stroke="#137A43" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".6" />
        <rect x="31" y="34" width="2.6" height="9" rx="1.3" fill="#137A43" />
        <path d="M19 45H45L41.5 57Q41 59.5 38 59.5H26Q23 59.5 22.5 57Z" fill={d("oranye")} />
        <path d="M19 43H45L41.5 55Q41 57.5 38 57.5H26Q23 57.5 22.5 55Z" fill={g("oranye")} />
        <rect x="17" y="40" width="30" height="7" rx="3.5" fill={g("emas")} />
        <path d="M13 8l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill={g("emas")} />
        <path d="M52 30l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1z" fill={g("emas")} />
      </>;
    case "sikap":
      return <>
        <path d="M32 55C18 45 7 36 7 23C7 15 13 9 20.5 9C25.5 9 29.5 12 32 16C34.5 12 38.5 9 43.5 9C51 9 57 15 57 23C57 36 46 45 32 55Z" fill={d("pink")} />
        <path d="M32 52C18 42 7 33 7 20C7 12 13 6 20.5 6C25.5 6 29.5 9 32 13C34.5 9 38.5 6 43.5 6C51 6 57 12 57 20C57 33 46 42 32 52Z" fill={g("pink")} />
        <path d="M15 15Q17 11 22 11" stroke="#fff" strokeOpacity=".6" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <circle cx="45" cy="45" r="12" fill={d("hijau")} />
        <circle cx="45" cy="43" r="12" fill={g("hijau")} />
        <path d="M39.5 43l4 4 7.5-8" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "surat":
      return <>
        <rect x="9" y="16" width="46" height="38" rx="7" fill={d("ungu")} />
        <rect x="9" y="13" width="46" height="38" rx="7" fill={g("ungu")} />
        <rect x="15" y="6" width="34" height="34" rx="4" fill="#fff" />
        <rect x="20" y="12" width="20" height="3" rx="1.5" fill="#B39BFF" />
        <rect x="20" y="18" width="24" height="3" rx="1.5" fill="#DDE5F0" />
        <rect x="20" y="24" width="18" height="3" rx="1.5" fill="#DDE5F0" />
        <path d="M9 24L32 39L55 24V48Q55 51 52 51H12Q9 51 9 48Z" fill={g("ungu")} />
        <path d="M9 48L27 35M55 48L37 35" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
        <circle cx="47" cy="44" r="7" fill={g("emas")} />
        <path d="M44 44l2 2 4-4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      </>;
    case "grafik":
      return <>
        <rect x="8" y="12" width="48" height="44" rx="9" fill={d("teal")} />
        <rect x="8" y="9" width="48" height="44" rx="9" fill={g("teal")} />
        <rect x="14" y="15" width="36" height="32" rx="5" fill="#fff" />
        <rect x="18" y="31" width="6" height="12" rx="2" fill={g("biru")} />
        <rect x="27" y="23" width="6" height="20" rx="2" fill={g("hijau")} />
        <rect x="36" y="27" width="6" height="16" rx="2" fill={g("oranye")} />
        <path d="M16 26H48" stroke="#E0488C" strokeWidth="2" strokeDasharray="3 2.5" />
      </>;
    case "prestasi":
      return <>
        <path d="M19 14H12Q10 28 21 29" stroke={g("emas")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M45 14H52Q54 28 43 29" stroke={g("emas")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M18 12H46V24Q46 39 32 41Q18 39 18 24Z" fill={d("emas")} />
        <path d="M18 9H46V22Q46 37 32 39Q18 37 18 22Z" fill={g("emas")} />
        <path d="M23 13V22Q23 30 28 33" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M33 16.5l2 4.1 4.5.6-3.3 3.1.8 4.4-4-2.2-4 2.2.8-4.4-3.3-3.1 4.5-.6z" fill="#fff" />
        <rect x="28.5" y="38" width="7" height="8" fill="#C78300" />
        <rect x="19" y="47" width="26" height="9" rx="3.5" fill={d("malam")} />
        <rect x="19" y="45" width="26" height="9" rx="3.5" fill={g("malam")} />
        <rect x="26" y="48.2" width="12" height="2.6" rx="1.3" fill="#FFB52E" />
      </>;
    case "pembinaan":
      return <>
        <path d="M32 41C20 33 13 26 13 18.5C13 12.5 17.5 9 22.5 9C26.5 9 29.8 11.3 32 14.5C34.2 11.3 37.5 9 41.5 9C46.5 9 51 12.5 51 18.5C51 26 44 33 32 41Z" fill={d("merah")} />
        <path d="M32 38C20 30 13 23 13 15.5C13 9.5 17.5 6 22.5 6C26.5 6 29.8 8.3 32 11.5C34.2 8.3 37.5 6 41.5 6C46.5 6 51 9.5 51 15.5C51 23 44 30 32 38Z" fill={g("merah")} />
        <path d="M20 13Q21 10 24 10" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M6 43Q19 37 32 46Q45 37 58 43V52Q45 48 32 57Q19 48 6 52Z" fill={d("biru")} />
        <path d="M6 41Q19 35 32 44Q45 35 58 41V50Q45 46 32 55Q19 46 6 50Z" fill={g("biru")} />
      </>;
    case "pantauan":
      return <>
        <rect x="6" y="11" width="52" height="36" rx="7" fill={d("malam")} />
        <rect x="6" y="8" width="52" height="36" rx="7" fill={g("malam")} />
        <rect x="11" y="13" width="42" height="26" rx="4" fill="#fff" />
        <path d="M16 26q16-14 32 0q-16 14-32 0z" fill="#DCE9FA" />
        <circle cx="32" cy="26" r="6.5" fill={g("biru")} />
        <circle cx="32" cy="26" r="2.6" fill={W.malam[1]} />
        <circle cx="34" cy="24" r="1.2" fill="#fff" />
        <rect x="27" y="46" width="10" height="6" fill={d("malam")} />
        <rect x="19" y="51" width="26" height="5" rx="2.5" fill={g("malam")} />
      </>;
    case "pengumuman":
      return <>
        <path d="M17 29L41 17V49L17 37Z" fill={d("oranye")} transform="translate(0 3)" />
        <path d="M17 27L41 15V47L17 35Z" fill={g("oranye")} />
        <rect x="9" y="25" width="10" height="12" rx="3" fill={g("merah")} />
        <path d="M21 36L25 51H31L28 38Z" fill={g("malam")} />
        <ellipse cx="42" cy="31" rx="5.5" ry="17" fill={g("emas")} />
        <ellipse cx="42" cy="31" rx="2.5" ry="9" fill="#C78300" opacity=".55" />
        <path d="M51 22Q55 26 55 31M51 40Q55 36 55 31" stroke={g("emas")} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M51 14l4-3M51 48l4 3" stroke="#FFB52E" strokeWidth="3" strokeLinecap="round" />
      </>;
    case "cetak":
      return <>
        <rect x="19" y="7" width="26" height="18" rx="3" fill="#fff" stroke="#DCE6F5" strokeWidth="1.5" />
        <rect x="23" y="12" width="14" height="2.6" rx="1.3" fill="#D6E5FA" />
        <rect x="9" y="25" width="46" height="23" rx="8" fill={d("malam")} />
        <rect x="9" y="22" width="46" height="23" rx="8" fill={g("malam")} />
        <circle cx="47" cy="30" r="2.8" fill="#63DB9C" />
        <rect x="18" y="38" width="28" height="18" rx="3" fill="#fff" stroke="#DCE6F5" strokeWidth="1.5" />
        <path d="M23 44h18M23 49h12" stroke="#FFB52E" strokeWidth="2.6" strokeLinecap="round" />
      </>;
    case "bukuInduk":
      return <>
        <rect x="13" y="10" width="36" height="47" rx="6" fill={d("biru")} />
        <rect x="13" y="7" width="36" height="47" rx="6" fill={g("biru")} />
        <rect x="13" y="7" width="8" height="47" rx="4" fill="#143F78" opacity=".55" />
        <rect x="26" y="15" width="18" height="20" rx="3" fill="#fff" />
        <circle cx="35" cy="22" r="3.4" fill="#6FB0FF" />
        <path d="M29.5 32Q29.5 26.5 35 26.5Q40.5 26.5 40.5 32Z" fill="#6FB0FF" />
        <path d="M26 41h18M26 46h12" stroke="#fff" strokeOpacity=".7" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M41 5h6v15l-3-2.6-3 2.6z" fill={g("emas")} />
      </>;
    case "panduan":
      return <>
        <path d="M10 18Q10 10 18 10H46Q54 10 54 18V36Q54 44 46 44H29L18 54V44Q10 44 10 36Z" fill={d("teal")} transform="translate(0 3)" />
        <path d="M10 18Q10 10 18 10H46Q54 10 54 18V36Q54 44 46 44H29L18 54V44Q10 44 10 36Z" fill={g("teal")} />
        <text x="32" y="36" textAnchor="middle" fontSize="24" fontWeight="800" fill="#fff" fontFamily="inherit">?</text>
      </>;
    case "pengaturan":
      return <>
        <g transform="translate(0 3)" fill={d("abu")}>
          <circle cx="32" cy="31" r="15" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="28" y="9" width="8" height="10" rx="2.5" transform={`rotate(${a} 32 31)`} />)}
        </g>
        <g fill={g("abu")}>
          <circle cx="32" cy="31" r="15" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="28" y="9" width="8" height="10" rx="2.5" transform={`rotate(${a} 32 31)`} />)}
        </g>
        <circle cx="32" cy="31" r="8" fill="#fff" />
        <circle cx="32" cy="31" r="4.5" fill={g("biru")} />
      </>;
    case "kenaikan":
      return <>
        <path d="M8 56V45H20V35H32V25H44V15H56V56Z" fill={d("ungu")} transform="translate(0 2)" />
        <path d="M8 54V43H20V33H32V23H44V13H56V54Z" fill={g("ungu")} />
        <path d="M10 37L36 11" stroke={g("emas")} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M26 10H37V21" stroke={g("emas")} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "projek":
      return <>
        <path d="M32 7C21.5 7 14 15 14 24.5C14 31 17.5 35.5 21 39C23 41 24 43 24 46H40C40 43 41 41 43 39C46.5 35.5 50 31 50 24.5C50 15 42.5 7 32 7Z" fill={d("emas")} transform="translate(0 2.5)" />
        <path d="M32 7C21.5 7 14 15 14 24.5C14 31 17.5 35.5 21 39C23 41 24 43 24 46H40C40 43 41 41 43 39C46.5 35.5 50 31 50 24.5C50 15 42.5 7 32 7Z" fill={g("emas")} />
        <path d="M22 22Q23 15 30 13" stroke="#fff" strokeOpacity=".7" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M32 19l2.4 5 5.4.7-4 3.7 1 5.3-4.8-2.6-4.8 2.6 1-5.3-4-3.7 5.4-.7z" fill="#fff" />
        <rect x="23" y="46" width="18" height="6" rx="3" fill={g("malam")} />
        <rect x="25" y="51" width="14" height="6" rx="3" fill={g("biru")} />
        <path d="M6 22h4M54 22h4M11 8l3 3M53 8l-3 3" stroke={g("oranye")} strokeWidth="3" strokeLinecap="round" />
      </>;
    case "mutu":
      return <>
        <path d="M12 9h30l10 10v35a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V15a6 6 0 0 1 6-6z" fill={d("ungu")} transform="translate(0 -1)" />
        <path d="M12 6h30l10 10v35a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill={g("ungu")} />
        <path d="M42 6v7a3 3 0 0 0 3 3h7z" fill="#D9CCFF" />
        <rect x="12" y="20" width="30" height="29" rx="4" fill="#fff" />
        <path d="M16 42a11 11 0 0 1 22 0" fill="none" stroke="#E6E0F7" strokeWidth="5" />
        <path d="M16 42a11 11 0 0 1 16-9.8" fill="none" stroke={g("hijau")} strokeWidth="5" />
        <path d="M27 42l6-8" stroke={W.malam[1]} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="27" cy="42" r="2.4" fill={W.malam[1]} />
        <circle cx="49" cy="48" r="9" fill={g("emas")} stroke="#fff" strokeWidth="2.4" />
        <path d="M45 48.5l3 3 5-6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "guru":
      return <>
        <rect x="8" y="13" width="48" height="43" rx="10" fill={d("teal")} />
        <rect x="8" y="10" width="48" height="43" rx="10" fill={g("teal")} />
        <circle cx="25" cy="26" r="7" fill="#fff" />
        <path d="M13 46q0-11 12-11t12 11z" fill="#fff" />
        <rect x="39" y="22" width="11" height="3.4" rx="1.7" fill="#CFF3F1" />
        <rect x="39" y="29" width="8" height="3.4" rx="1.7" fill="#CFF3F1" />
        <circle cx="45" cy="44" r="8" fill={g("emas")} stroke="#fff" strokeWidth="2.4" />
        <path d="M41.5 44.2l2.5 2.5 4.6-5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "bantuan":
      return <>
        <circle cx="38" cy="20" r="11" fill={d("emas")} />
        <circle cx="38" cy="18" r="11" fill={g("emas")} />
        <text x="38" y="22.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="Arial">Rp</text>
        <path d="M6 40h9q4 0 8 2l9 3q4 1 3 5-1 3-5 2l-9-2 10 2q6 1 10-1l10-6q4-2 5 1 1 2-2 4l-13 9q-4 2-9 2H6z" fill={g("oranye")} />
      </>;
    case "rapat":
      return <>
        <rect x="8" y="13" width="48" height="43" rx="10" fill={d("biru")} />
        <rect x="8" y="10" width="48" height="43" rx="10" fill={g("biru")} />
        <ellipse cx="32" cy="38" rx="17" ry="7" fill="#fff" />
        <circle cx="18" cy="24" r="5" fill="#CFE2FB" /><circle cx="32" cy="21" r="5" fill="#fff" /><circle cx="46" cy="24" r="5" fill="#CFE2FB" />
        <rect x="25" y="35" width="14" height="3" rx="1.5" fill={g("biru")} opacity=".5" />
      </>;
    case "pengganti":
      return <>
        <circle cx="20" cy="22" r="9" fill={d("pink")} /><circle cx="20" cy="20" r="9" fill={g("pink")} />
        <path d="M6 48q0-14 14-14t14 14z" fill={g("pink")} />
        <circle cx="44" cy="22" r="9" fill={d("teal")} /><circle cx="44" cy="20" r="9" fill={g("teal")} />
        <path d="M30 48q0-14 14-14t14 14z" fill={g("teal")} />
        <circle cx="32" cy="50" r="10" fill="#fff" stroke={g("emas")} strokeWidth="3" />
        <path d="M27 48h9l-3-3M37 52h-9l3 3" fill="none" stroke={W.emas[2]} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "periode":
      return <>
        <circle cx="32" cy="35" r="23" fill={d("abu")} />
        <circle cx="32" cy="32" r="23" fill={g("abu")} />
        <circle cx="32" cy="32" r="16" fill="#fff" />
        <path d="M32 21v11l7 5" fill="none" stroke={W.malam[1]} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9 18l4 9 8-4" fill="none" stroke={g("emas")} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </>;
    case "statistik":
      return <>
        <circle cx="30" cy="35" r="22" fill={d("ungu")} />
        <circle cx="30" cy="32" r="22" fill={g("ungu")} />
        <path d="M30 32V10a22 22 0 0 1 21 15z" fill={g("emas")} />
        <path d="M34 28V6a22 22 0 0 1 21 15z" fill={g("oranye")} />
        <circle cx="30" cy="32" r="8" fill="#fff" />
        <rect x="44" y="40" width="5" height="14" rx="2" fill={g("teal")} /><rect x="51" y="34" width="5" height="20" rx="2" fill={g("hijau")} />
      </>;
    case "log":
      return <>
        <rect x="11" y="9" width="36" height="47" rx="7" fill={d("malam")} />
        <rect x="11" y="6" width="36" height="47" rx="7" fill={g("malam")} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="18" y={15 + i * 8} width={i % 2 ? 16 : 22} height="3.6" rx="1.8" fill="#CFE2FB" />)}
        <circle cx="45" cy="45" r="12" fill="#fff" stroke={g("emas")} strokeWidth="3" />
        <path d="M45 38v7l5 3" fill="none" stroke={W.emas[2]} strokeWidth="3" strokeLinecap="round" />
      </>;
    case "saran":
      return <>
        <rect x="20" y="6" width="24" height="26" rx="3" fill="#fff" stroke="#E3E9F2" strokeWidth="1.5" transform="rotate(-8 32 19)" />
        <rect x="25" y="12" width="13" height="3" rx="1.5" fill={g("merah")} transform="rotate(-8 32 19)" />
        <rect x="25" y="18" width="9" height="3" rx="1.5" fill="#C9D7EC" transform="rotate(-8 32 19)" />
        <rect x="8" y="27" width="48" height="31" rx="8" fill={d("merah")} />
        <rect x="8" y="24" width="48" height="31" rx="8" fill={g("merah")} />
        <rect x="18" y="29" width="28" height="5" rx="2.5" fill={W.merah[2]} />
        <text x="32" y="50" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="Arial">SARAN</text>
      </>;
    case "kalender":
      return <>
        <rect x="8" y="13" width="48" height="43" rx="9" fill={d("hijau")} />
        <rect x="8" y="10" width="48" height="43" rx="9" fill={g("hijau")} />
        <rect x="13" y="22" width="38" height="26" rx="4" fill="#fff" />
        <rect x="18" y="5" width="5" height="11" rx="2.5" fill={g("malam")} />
        <rect x="41" y="5" width="5" height="11" rx="2.5" fill={g("malam")} />
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (
          <rect key={`${r}${c}`} x={17 + c * 8} y={26 + r * 7} width="5" height="4" rx="1.2" fill={r === 1 && c === 2 ? "#F5A800" : "#BFE8D2"} />
        )))}
      </>;
  }
}

export function IkonWarna({ nama, ukuran = 56, bayangan = true }: { nama: NamaIkon; ukuran?: number; bayangan?: boolean }) {
  const u = useId().replace(/:/g, "");
  const dipakai = Object.keys(W) as Warna[];
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 64 64" aria-hidden="true" style={{ overflow: "visible", flex: "none" }}>
      <defs>
        {dipakai.map((w) => (
          <linearGradient key={w} id={`${u}-${w}`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={W[w][0]} />
            <stop offset="1" stopColor={W[w][1]} />
          </linearGradient>
        ))}
      </defs>
      {bayangan && <ellipse cx="32" cy="61" rx="19" ry="2.6" fill="#0E2A57" opacity=".1" />}
      <Gambar nama={nama} g={(w) => `url(#${u}-${w})`} d={(w) => W[w][2]} />
    </svg>
  );
}
