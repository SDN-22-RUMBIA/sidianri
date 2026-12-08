export function Logo({ ukuran = 34 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" rx="30" fill="#FFB52E" />
      <g stroke="#0E2A57" strokeWidth="6" strokeLinecap="round">
        <path d="M60 13v8" /><path d="M38 20l5 6.5" /><path d="M82 20l-5 6.5" /><path d="M24 36l7.5 3.5" /><path d="M96 36l-7.5 3.5" />
      </g>
      <path d="M60 28C68 37 74 44 74 52.5C74 60 67.5 65 60 65C52.5 65 46 60 46 52.5C46 47 49 42.5 53 39C54 43.5 56.5 46 60 46.5C58.5 40.5 58.5 34.5 60 28Z" fill="#0E2A57" />
      <path d="M18 70C30 70 46 72 58 80V100C46 92 30 90 18 90Z" fill="#0E2A57" />
      <path d="M102 70C90 70 74 72 62 80V100C74 92 90 90 102 90Z" fill="#1E4C8F" />
    </svg>
  );
}

export function Merek({ ukuran = 34 }: { ukuran?: number }) {
  return (
    <span className="merek">
      <Logo ukuran={ukuran} />
      <span>si<span className="dian">dian</span>ri</span>
    </span>
  );
}
