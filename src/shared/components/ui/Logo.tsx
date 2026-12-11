/**
 * Logo de ForgeSale: picota de minería fusionada con un rombo tallado como gema.
 * La cabeza de la picota sigue el borde superior derecho del rombo y el mango lo cruza en diagonal.
 */
const FACETAS = [
  { d: 'M24 4 L4 24 L16 24 Z', fill: '#f2a65a' },
  { d: 'M24 4 L16 24 L32 24 Z', fill: '#e07b2e' },
  { d: 'M24 4 L32 24 L44 24 Z', fill: '#c2551a' },
  { d: 'M4 24 L16 24 L24 44 Z', fill: '#b8693a' },
  { d: 'M16 24 L32 24 L24 44 Z', fill: '#9a4318' },
  { d: 'M32 24 L44 24 L24 44 Z', fill: '#7a3b1d' },
];

export function Logo({ className = 'logo', title = 'ForgeSale' }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" role="img" aria-label={title}>
      {FACETAS.map(f => (
        <path key={f.d} d={f.d} fill={f.fill} />
      ))}
      {/* Mango: separado de las facetas con un contorno del color de fondo */}
      <line x1="35" y1="13" x2="7" y2="41" stroke="var(--logo-sep, var(--bg, #f6f1ea))" strokeWidth="7" strokeLinecap="round" />
      <line x1="35" y1="13" x2="7" y2="41" stroke="var(--logo-ink, #3b2416)" strokeWidth="3.5" strokeLinecap="round" />
      {/* Cabeza de la picota: media luna con puntas sobre los vértices superior y derecho del rombo */}
      <path
        d="M21 3 Q45 3 45 27 Q41 13 21 3 Z"
        fill="var(--logo-ink, #3b2416)"
        stroke="var(--logo-sep, var(--bg, #f6f1ea))"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
