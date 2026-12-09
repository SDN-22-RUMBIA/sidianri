// Pilih: sebut nama panggilan murid di deskripsi/catatan, atau cukup "Ananda".
import { useSebutNama } from "../lib/sebutNama";

export function PilihSebutNama({ contoh = "Rafa" }: { contoh?: string }) {
  const [sebut, setSebut] = useSebutNama();
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className="kecil-teks redup">Sebutan murid:</span>
      <div className="pilih-chip" role="radiogroup" aria-label="Sebutan murid dalam deskripsi">
        <button type="button" role="radio" aria-checked={sebut} className={"chip" + (sebut ? " terpilih" : "")} onClick={() => setSebut(true)}>Ananda {contoh}…</button>
        <button type="button" role="radio" aria-checked={!sebut} className={"chip" + (!sebut ? " terpilih" : "")} onClick={() => setSebut(false)}>Ananda… (tanpa nama)</button>
      </div>
    </div>
  );
}
