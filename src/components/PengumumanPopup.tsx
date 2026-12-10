import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Megaphone } from "lucide-react";
import { usePengumumanAktif } from "../lib/data";
import { supabase } from "../lib/supabase";
import { tanggalPanjang } from "../lib/format";
import { Lembar } from "./ui";

const KUNCI = "sidianri-pengumuman-nanti";

/** Muncul sekali saat aplikasi dibuka bila ada pengumuman yang belum dibaca. */
export function PengumumanPopup() {
  const qc = useQueryClient();
  const q = usePengumumanAktif();
  const [nanti, setNanti] = useState<string[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(KUNCI) ?? "[]"); } catch { return []; }
  });
  const p = (q.data ?? []).find((x) => !x.dibaca && !nanti.includes(x.id));
  if (!p) return null;

  async function baca() {
    await supabase.from("pengumuman_dibaca").insert({ pengumuman_id: p!.id });
    qc.invalidateQueries({ queryKey: ["pengumuman-aktif"] });
  }
  function tunda() {
    const n = [...nanti, p!.id];
    setNanti(n);
    sessionStorage.setItem(KUNCI, JSON.stringify(n));
  }

  return (
    <Lembar judul="Pengumuman" tutup={p.wajib_baca ? () => undefined : tunda} tanpaTutup={p.wajib_baca}
      kaki={<>
        {!p.wajib_baca && <button className="tombol kedua" onClick={tunda}><Clock size={18} /> Nanti</button>}
        <button className="tombol utama" onClick={baca}><CheckCircle2 size={18} /> Saya sudah membaca</button>
      </>}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <span style={{ width: 52, height: 52, borderRadius: 16, background: "var(--pelita-muda)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
          <Megaphone color="#A85F00" />
        </span>
        <div>
          <h2 style={{ fontSize: 20 }}>{p.judul}</h2>
          <div className="redup kecil-teks">{tanggalPanjang(p.mulai, true)}{p.wajib_baca ? " · wajib dibaca" : ""}</div>
        </div>
      </div>
      <p style={{ fontSize: 17, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{p.isi}</p>
    </Lembar>
  );
}
