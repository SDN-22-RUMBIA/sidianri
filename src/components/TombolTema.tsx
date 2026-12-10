// Satu tombol untuk mengganti warna layar bergantian: terang → gelap → ikut sistem.
import { Monitor, Moon, Sun } from "lucide-react";
import { useTema } from "../lib/tema";
import { useToast } from "./ui";

const INFO = {
  terang: { Ikon: Sun, label: "Tampilan terang" },
  gelap: { Ikon: Moon, label: "Tampilan gelap" },
  sistem: { Ikon: Monitor, label: "Tampilan ikut sistem" },
} as const;

export function TombolTema({ kelas = "tombol-tema" }: { kelas?: string }) {
  const { tema, berikut } = useTema();
  const { kabar } = useToast();
  const { Ikon, label } = INFO[tema];
  const tekan = () => {
    const urut = ["terang", "gelap", "sistem"] as const;
    const baru = urut[(urut.indexOf(tema) + 1) % 3];
    berikut();
    kabar(INFO[baru].label, "info");
  };
  return (
    <button className={kelas} onClick={tekan} aria-label={`${label}. Tekan untuk mengganti`} title={`${label} · tekan untuk mengganti`}>
      <Ikon size={20} />
    </button>
  );
}
