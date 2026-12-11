import { amatiPetunjuk } from "./lib/petunjuk";
import { temaTersimpan, terapkanTema } from "./lib/tema";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./index.css";
import { AuthProvider } from "./lib/auth";
import { PenyediaToast } from "./components/ui";
import App from "./App";
import { PasangAplikasi } from "./components/PasangAplikasi";
import { PenjagaGalat, muatUlangSekali } from "./components/PenjagaGalat";

// Setelah aplikasi diperbarui, potongan kode versi lama bisa hilang dari server: muat ulang sekali ke versi baru.
window.addEventListener("vite:preloadError", (e) => { if (muatUlangSekali()) e.preventDefault(); });

const klien = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false, networkMode: "offlineFirst" },
    mutations: { networkMode: "always" },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={klien}>
      <BrowserRouter>
        <AuthProvider>
          <PenyediaToast>
            <PenjagaGalat><App /></PenjagaGalat>
            <PasangAplikasi />
          </PenyediaToast>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

// Layar pembuka beranimasi (di index.html): tutup setelah animasi utama selesai (±2,3 detik sejak dibuka).
{
  const pembuka = document.getElementById("pembuka");
  if (pembuka) {
    const sisa = Math.max(0, 2300 - performance.now());
    window.setTimeout(() => {
      pembuka.classList.add("hilang");
      window.setTimeout(() => pembuka.remove(), 600);
    }, sisa);
  }
}

// Setiap isian berlabel otomatis diberi teks petunjuk (placeholder) bila belum ada.
amatiPetunjuk();

// Tema layar: pasang sekarang, dan ikuti perubahan sistem bila memilih "ikut sistem".
terapkanTema(temaTersimpan());
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => { if (temaTersimpan() === "sistem") terapkanTema("sistem"); });
