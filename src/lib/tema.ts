// Warna layar: terang, gelap, atau ikut sistem HP/laptop. Disimpan per perangkat.
import { useEffect, useState } from "react";

export type Tema = "terang" | "gelap" | "sistem";
const KUNCI = "sidianri-tema";
const URUT: Tema[] = ["terang", "gelap", "sistem"];

export function temaTersimpan(): Tema {
  try { const t = localStorage.getItem(KUNCI); return t === "terang" || t === "gelap" ? t : "sistem"; } catch { return "sistem"; }
}

const sistemGelap = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;

/** Pasang tema ke <html data-tema> dan warna bilah status HP. */
export function terapkanTema(t: Tema) {
  const gelap = t === "gelap" || (t === "sistem" && sistemGelap());
  const html = document.documentElement;
  html.dataset.tema = gelap ? "gelap" : "terang";
  html.style.colorScheme = gelap ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", gelap ? "#08111f" : "#0E2A57");
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(temaTersimpan);
  useEffect(() => {
    terapkanTema(tema);
    try { localStorage.setItem(KUNCI, tema); } catch { /* abaikan */ }
    if (tema !== "sistem") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const ubah = () => terapkanTema("sistem");
    mq.addEventListener("change", ubah);
    return () => mq.removeEventListener("change", ubah);
  }, [tema]);
  const berikut = () => setTema((t) => URUT[(URUT.indexOf(t) + 1) % URUT.length]);
  return { tema, berikut };
}
